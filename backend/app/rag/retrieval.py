"""Page-aware indexing and search for resumes, job descriptions and documents.

Every source is split into passages tagged with their page number and stored in
the ``doc_chunks`` table. Search then works in one of three ways:

1. Supabase pgvector, when SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are set.
2. Local cosine similarity over embeddings stored in ``doc_chunks`` (dev setups).
3. Keyword overlap, when no embeddings are available (no Gemini key, quota hit).

The result is always a list of ``Passage`` objects that carry enough
information to show a citation: which file, which page, and the text.
"""
import asyncio
import json
import math
import re
import uuid
from collections import Counter
from dataclasses import dataclass

from langchain_text_splitters import RecursiveCharacterTextSplitter
from loguru import logger
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models import DocChunk

settings = get_settings()

_splitter = RecursiveCharacterTextSplitter(
    chunk_size=max(settings.chunk_size, 800),
    chunk_overlap=max(settings.chunk_overlap, 120),
    separators=["\n\n", "\n", ". ", " ", ""],
)

_STOPWORDS = frozenset(
    "the a an and or for with from this that will your our their have has been are was were "
    "is am be do does did not can may what which who whom how when where why about into over "
    "under between through during before after above below there here than then them they "
    "you i me my we us it its of in on at to as by if so".split()
)


@dataclass
class Source:
    """Something the assistant can read: a resume, a job description or a document."""

    key: str  # "resume:1", "jd:2", "doc:3"
    title: str
    kind: str  # "resume" | "jd" | "doc"
    raw_text: str = ""


@dataclass
class Passage:
    source: Source
    page: int | None
    content: str
    score: float = 0.0

    def citation(self) -> dict:
        return {
            "title": self.source.title,
            "kind": self.source.kind,
            "page": self.page,
            "snippet": _snippet(self.content),
        }


# --------------------------------------------------------------------------- embeddings


def _embed(texts: list[str], task_type: str) -> list[list[float]] | None:
    """Embed texts with Gemini. Returns None if embeddings aren't available."""
    if not settings.gemini_api_key or not texts:
        return None
    import google.generativeai as genai

    genai.configure(api_key=settings.gemini_api_key)
    vectors: list[list[float]] = []
    try:
        for i in range(0, len(texts), 64):  # stay well under the API batch limit
            result = genai.embed_content(
                model=settings.embedding_model,
                content=texts[i : i + 64],
                task_type=task_type,
                output_dimensionality=settings.embedding_dimensions,
            )
            vectors.extend(result["embedding"])
        return vectors
    except Exception as exc:
        logger.warning(f"Embedding failed, falling back to keyword search: {exc}")
        return None


async def embed_documents(texts: list[str]) -> list[list[float]] | None:
    return await asyncio.to_thread(_embed, texts, "retrieval_document")


async def embed_query(text: str) -> list[float] | None:
    vectors = await asyncio.to_thread(_embed, [text], "retrieval_query")
    return vectors[0] if vectors else None


# --------------------------------------------------------------------------- indexing


def split_pages(pages: list[str], paged: bool = True) -> list[tuple[int | None, str]]:
    """Split page texts into passages, keeping the page number of each."""
    out: list[tuple[int | None, str]] = []
    for number, text in enumerate(pages, start=1):
        if not text or not text.strip():
            continue
        for chunk in _splitter.split_text(text):
            if chunk.strip():
                out.append((number if paged else None, chunk.strip()))
    return out


async def index_source(
    db: AsyncSession,
    user_id: int,
    key: str,
    pages: list[str],
    paged: bool = True,
) -> int:
    """(Re)index one source. Returns the number of passages stored."""
    await db.execute(delete(DocChunk).where(DocChunk.user_id == user_id, DocChunk.source_key == key))

    passages = split_pages(pages, paged=paged)
    if not passages:
        return 0

    vectors = await embed_documents([text for _, text in passages])
    use_supabase = bool(vectors) and settings.supabase_configured

    if use_supabase:
        from app.rag.vectorstore import vectorstore_manager

        kind, source_id = key.split(":", 1)
        try:
            await asyncio.to_thread(
                vectorstore_manager.replace_vectors,
                user_id,
                kind,
                int(source_id),
                passages,
                vectors,
            )
        except Exception as exc:
            logger.warning(f"Supabase indexing failed for {key}, storing vectors locally: {exc}")
            use_supabase = False

    for i, (page, text) in enumerate(passages):
        embedding = None
        if vectors and not use_supabase:
            embedding = json.dumps([round(v, 6) for v in vectors[i]])
        db.add(
            DocChunk(
                user_id=user_id,
                source_key=key,
                page=page,
                chunk_index=i,
                content=text,
                embedding_json=embedding,
            )
        )
    await db.flush()
    logger.info(f"Indexed {key}: {len(passages)} passages ({'supabase' if use_supabase else 'local'})")
    return len(passages)


async def delete_source(db: AsyncSession, user_id: int, key: str) -> None:
    await db.execute(delete(DocChunk).where(DocChunk.user_id == user_id, DocChunk.source_key == key))
    if settings.supabase_configured:
        from app.rag.vectorstore import vectorstore_manager

        kind, source_id = key.split(":", 1)
        await asyncio.to_thread(
            vectorstore_manager.delete_vectors, user_id, kind, int(source_id)
        )


# --------------------------------------------------------------------------- search


def _tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9][a-z0-9+#.\-]*", text.lower()) if len(t) > 2 and t not in _STOPWORDS]


def bm25_scores(query: str, passages: list[str], k1: float = 1.5, b: float = 0.75) -> list[float]:
    """Okapi BM25 over a small candidate set (the keyword fallback when embeddings are unavailable)."""
    docs = [Counter(_tokens(p)) for p in passages]
    n = len(docs)
    if not n:
        return []
    avg_len = sum(sum(d.values()) for d in docs) / n or 1
    df = Counter(t for d in docs for t in d)
    scores = []
    for d in docs:
        length = sum(d.values())
        score = 0.0
        for t in set(_tokens(query)):
            if t in d:
                idf = math.log(1 + (n - df[t] + 0.5) / (df[t] + 0.5))
                score += idf * d[t] * (k1 + 1) / (d[t] + k1 * (1 - b + b * length / avg_len))
        scores.append(score)
    return scores


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def _snippet(text: str, limit: int = 240) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    return text if len(text) <= limit else text[: limit - 1].rsplit(" ", 1)[0] + "…"


async def search(
    db: AsyncSession,
    user_id: int,
    sources: list[Source],
    query: str,
    per_source: int = 4,
    limit: int = 10,
) -> list[Passage]:
    """Find the passages most relevant to ``query`` across the given sources."""
    if not sources:
        return []

    by_key = {s.key: s for s in sources}
    query_vec = await embed_query(query)
    found: dict[str, list[Passage]] = {key: [] for key in by_key}

    # 1. Supabase pgvector
    if query_vec and settings.supabase_configured:
        from app.rag.vectorstore import vectorstore_manager

        for key, source in by_key.items():
            kind, source_id = key.split(":", 1)
            try:
                hits = await asyncio.to_thread(
                    vectorstore_manager.search_by_vector, query_vec, user_id, kind, int(source_id), per_source
                )
                found[key] = [Passage(source, page, text, score) for page, text, score in hits]
            except Exception as exc:
                logger.warning(f"Supabase search failed for {key}: {exc}")

    # 2./3. Local chunks: cosine if we have embeddings, keyword overlap otherwise
    missing = [key for key, hits in found.items() if not hits]
    if missing:
        rows = (
            await db.execute(
                select(DocChunk).where(DocChunk.user_id == user_id, DocChunk.source_key.in_(missing))
            )
        ).scalars().all()
        grouped: dict[str, list[DocChunk]] = {}
        for row in rows:
            grouped.setdefault(row.source_key, []).append(row)

        for key in missing:
            source = by_key[key]
            chunks = grouped.get(key)
            if chunks:
                candidates = [(c.page, c.content, c.embedding_json) for c in chunks]
            else:
                # Sources uploaded before indexing existed: split on the fly.
                candidates = [(p, t, None) for p, t in split_pages([source.raw_text], paged=False)]

            have_vectors = bool(query_vec) and all(emb for _, _, emb in candidates)
            if have_vectors:
                scores = [_cosine(query_vec, json.loads(emb)) for _, _, emb in candidates]
            else:
                # BM25 beat plain keyword overlap in eval/ (see eval/README.md).
                scores = bm25_scores(query, [text for _, text, _ in candidates])
            scored = [Passage(source, page, text, score) for (page, text, _), score in zip(candidates, scores)]
            scored.sort(key=lambda p: p.score, reverse=True)
            found[key] = scored[:per_source]

    # Interleave sources so one long document can't crowd out the others.
    ranked: list[Passage] = []
    for i in range(per_source):
        for key in by_key:
            if i < len(found[key]):
                ranked.append(found[key][i])
    return ranked[:limit]


def new_vector_ids(n: int) -> list[str]:
    return [str(uuid.uuid4()) for _ in range(n)]
