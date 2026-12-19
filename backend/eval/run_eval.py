"""Retrieval evaluation for the document assistant.

Measures how often search puts the passage that answers a question near the top,
comparing search methods and chunk sizes on a labelled dataset
(eval/dataset.json: documents split by page, questions tagged with the page
that answers them).

Run from the backend folder (needs GEMINI_API_KEY in backend/.env for the
embedding-based methods; embeddings are cached in eval/.embed_cache.json):

    python -m eval.run_eval

Metrics, computed over a single ranking of every passage in the corpus:
    Hit@k  share of questions where a passage from the right page is in the top k
    MRR    mean of 1 / rank of the first passage from the right page (0 if not in top 10)
"""
import hashlib
import json
import math
import sys
import time
from collections import Counter
from pathlib import Path

from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.config import get_settings
from app.rag.retrieval import _cosine, _tokens, bm25_scores

HERE = Path(__file__).parent
CACHE_PATH = HERE / ".embed_cache.json"
settings = get_settings()

CHUNK_CONFIGS = [  # (label, chunk_size, overlap); None = one passage per page
    ("300", 300, 45),
    ("500", 500, 75),
    ("800 (current)", 800, 120),
    ("1200", 1200, 180),
    ("whole page", None, 0),
]
TOP_K = 10


# --------------------------------------------------------------------------- embeddings with a disk cache


class EmbeddingCache:
    def __init__(self) -> None:
        self.data: dict[str, list[float]] = json.loads(CACHE_PATH.read_text()) if CACHE_PATH.exists() else {}
        self.dirty = False

    def _key(self, text: str, task: str) -> str:
        raw = f"{settings.embedding_model}|{settings.embedding_dimensions}|{task}|{text}"
        return hashlib.sha1(raw.encode()).hexdigest()

    def embed(self, texts: list[str], task: str) -> list[list[float]]:
        missing = [t for t in dict.fromkeys(texts) if self._key(t, task) not in self.data]
        if missing:
            import google.generativeai as genai

            genai.configure(api_key=settings.gemini_api_key)
            for i in range(0, len(missing), 50):
                batch = missing[i : i + 50]
                for attempt in range(5):
                    try:
                        result = genai.embed_content(
                            model=settings.embedding_model,
                            content=batch,
                            task_type=task,
                            output_dimensionality=settings.embedding_dimensions,
                        )
                        break
                    except Exception as exc:  # free tier: 100 embeddings per minute
                        if "429" not in str(exc) or attempt == 4:
                            raise
                        print("  rate limited, waiting 60s...", flush=True)
                        time.sleep(60)
                for text, vec in zip(batch, result["embedding"]):
                    self.data[self._key(text, task)] = [round(v, 6) for v in vec]
                self.dirty = True
                self.save()
            self.dirty = True
        return [self.data[self._key(t, task)] for t in texts]

    def save(self) -> None:
        if self.dirty:
            CACHE_PATH.write_text(json.dumps(self.data))


# --------------------------------------------------------------------------- scorers


def keyword_overlap_scores(query: str, passages: list[str]) -> list[float]:
    """The assistant's original fallback, kept here as a baseline."""
    terms = Counter(_tokens(query))
    out = []
    for p in passages:
        counts = Counter(_tokens(p))
        out.append(sum(math.log1p(counts[t]) for t in terms if t in counts) / math.sqrt(len(counts) + 1))
    return out


def ranks_from_scores(scores: list[float]) -> list[int]:
    return sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)


def rrf(*rankings: list[int], k: int = 60) -> list[int]:
    """Reciprocal rank fusion: combine several rankings without tuning score scales."""
    fused: Counter = Counter()
    for ranking in rankings:
        for pos, idx in enumerate(ranking):
            fused[idx] += 1 / (k + pos + 1)
    return [idx for idx, _ in fused.most_common()]


# --------------------------------------------------------------------------- evaluation


def build_passages(dataset: dict, chunk_size: int | None, overlap: int) -> list[dict]:
    splitter = (
        RecursiveCharacterTextSplitter(
            chunk_size=chunk_size, chunk_overlap=overlap, separators=["\n\n", "\n", ". ", " ", ""]
        )
        if chunk_size
        else None
    )
    out = []
    for doc in dataset["documents"]:
        for page_no, text in enumerate(doc["pages"], start=1):
            chunks = splitter.split_text(text) if splitter else [text]
            for chunk in chunks:
                # Same header the assistant sees, so titles can help retrieval.
                out.append({"doc": doc["id"], "page": page_no, "text": f"{doc['title']}\n{chunk.strip()}"})
    return out


def metrics(ranked_lists: list[list[int]], passages: list[dict], questions: list[dict]) -> dict:
    hits = {1: 0, 3: 0, 5: 0}
    rr_total = 0.0
    misses = []
    for ranking, q in zip(ranked_lists, questions):
        rank = next(
            (pos + 1 for pos, idx in enumerate(ranking[:TOP_K])
             if passages[idx]["doc"] == q["doc"] and passages[idx]["page"] == q["page"]),
            None,
        )
        for k in hits:
            hits[k] += bool(rank and rank <= k)
        rr_total += 1 / rank if rank else 0.0
        if not rank or rank > 3:
            top = passages[ranking[0]]
            misses.append((q, rank, f"{top['doc']} p.{top['page']}"))
    n = len(questions)
    return {
        "hit@1": hits[1] / n,
        "hit@3": hits[3] / n,
        "hit@5": hits[5] / n,
        "mrr": rr_total / n,
        "misses": misses,
    }


def main() -> int:
    dataset = json.loads((HERE / "dataset.json").read_text(encoding="utf-8"))
    questions = dataset["questions"]
    use_dense = bool(settings.gemini_api_key)
    cache = EmbeddingCache() if use_dense else None
    if not use_dense:
        print("GEMINI_API_KEY not set: running keyword methods only.\n")

    q_vecs = cache.embed([q["q"] for q in questions], "retrieval_query") if use_dense else None
    results = []

    for label, size, overlap in CHUNK_CONFIGS:
        passages = build_passages(dataset, size, overlap)
        texts = [p["text"] for p in passages]
        p_vecs = cache.embed(texts, "retrieval_document") if use_dense else None

        runs: dict[str, list[list[int]]] = {"keyword overlap (old fallback)": [], "BM25 (fallback)": []}
        if use_dense:
            runs.update({"embeddings": [], "hybrid: BM25 + embeddings": []})

        for qi, q in enumerate(questions):
            kw = ranks_from_scores(keyword_overlap_scores(q["q"], texts))
            bm = ranks_from_scores(bm25_scores(q["q"], texts))
            runs["keyword overlap (old fallback)"].append(kw)
            runs["BM25 (fallback)"].append(bm)
            if use_dense:
                dense = ranks_from_scores([_cosine(q_vecs[qi], v) for v in p_vecs])
                runs["embeddings"].append(dense)
                runs["hybrid: BM25 + embeddings"].append(rrf(bm, dense))

        for method, ranked in runs.items():
            m = metrics(ranked, passages, questions)
            results.append({"chunks": label, "n_passages": len(passages), "method": method, **m})

    if cache:
        cache.save()

    # ---- report
    rows = sorted(results, key=lambda r: (r["mrr"], r["hit@3"]), reverse=True)
    header = "| Method | Chunk size | Passages | Hit@1 | Hit@3 | Hit@5 | MRR |\n|---|---|---:|---:|---:|---:|---:|"
    lines = [
        f"| {r['method']} | {r['chunks']} | {r['n_passages']} | {r['hit@1']:.0%} | {r['hit@3']:.0%} | {r['hit@5']:.0%} | {r['mrr']:.3f} |"
        for r in rows
    ]
    table = header + "\n" + "\n".join(lines)
    print(table)

    best = rows[0]
    print(f"\nBest: {best['method']} with {best['chunks']} chunks. Questions it ranks outside the top 3:")
    for q, rank, top in best["misses"]:
        print(f"  - {q['q']}  (answer: {q['doc']} p.{q['page']}, rank {rank or '>10'}, top hit {top})")

    out = HERE / "results.json"
    out.write_text(json.dumps(
        [{k: v for k, v in r.items() if k != "misses"} | {"misses": [m[0]["q"] for m in r["misses"]]} for r in rows],
        indent=2,
    ))
    print(f"\nFull results written to {out.relative_to(HERE.parent)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
