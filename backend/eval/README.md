# Retrieval evaluation

The document assistant can only answer well if search finds the right passage first.
This folder measures how well it does that, so choices about chunk size and search
method are backed by numbers rather than guesses.

## Setup

- **Dataset** ([dataset.json](dataset.json)): three career documents (a 6-page interview
  guide, a 2-page resume and a 4-page new-joiner handbook from the same fictional company),
  and 41 questions, each labelled with the document and page that answers it.
  - The questions are paraphrased on purpose ("Can I expense a monitor?" for a page about
    a home office allowance).
  - The handbook is a deliberate distractor: it shares the company name and much of the
    vocabulary with the guide.
- **Task:** rank every passage in the corpus for each question. A hit means a passage from
  the labelled page is ranked high.
- **Metrics:** Hit@1, Hit@3 and Hit@5 (the share of questions with a correct passage in the
  top 1, 3 or 5), and MRR (mean reciprocal rank of the first correct passage, cut off at 10).
- **Methods compared:**
  - **Keyword overlap:** the assistant's original fallback.
  - **BM25:** the standard keyword ranking function.
  - **Embeddings:** Gemini `gemini-embedding-001` (768 dimensions) with cosine similarity.
  - **Hybrid:** BM25 and embeddings combined with reciprocal rank fusion.
- **Chunk sizes compared:** 300, 500, 800 (the current setting) and 1200 characters, plus
  one passage per page.

Run it from `backend/`:

```bash
python -m eval.run_eval
```

Embeddings are cached in `eval/.embed_cache.json`, so reruns are free. The first run takes
a few minutes on the Gemini free tier (100 embeddings per minute); the script waits out the
limit automatically. Without a `GEMINI_API_KEY` only the keyword methods run.

## Results

| Method | Chunk size | Hit@1 | Hit@3 | Hit@5 | MRR |
|---|---|---:|---:|---:|---:|
| Embeddings | 300 | 88% | 98% | 98% | 0.927 |
| **Embeddings** | **800 (current)** | **88%** | **93%** | **95%** | **0.911** |
| Embeddings | whole page | 85% | 93% | 95% | 0.899 |
| Embeddings | 500 | 78% | 95% | 95% | 0.865 |
| Hybrid (BM25 + embeddings) | 800 | 73% | 90% | 95% | 0.836 |
| **BM25 (new fallback)** | **800** | **61%** | **83%** | **88%** | **0.734** |
| Keyword overlap (old fallback) | 800 | 56% | 80% | 88% | 0.699 |

The full grid, every method at every chunk size, is in `results.json` after a run.

## What it showed

1. **Embeddings matter.** At the current chunk size, embeddings rank the right page first
   for 88% of questions, against 56% for the old keyword fallback (MRR 0.91 vs 0.70). Most
   keyword failures are paraphrases: "homework" never matches "case study", and "vacation"
   never matches "paid leave".
2. **Hybrid search made things worse.** Fusing BM25 with embeddings is often recommended,
   but here it dropped Hit@1 from 88% to 73%. On a small corpus where the keyword ranker is
   much weaker, giving it an equal vote mostly adds noise. So production stays
   embeddings-only.
3. **Chunk size barely matters at this scale.** Pages are short, so 800-character chunks
   are almost whole pages. 300-character chunks scored slightly higher, but:
   - the gap is about two questions out of 41;
   - 500 scored lower than both, so there is no consistent trend;
   - smaller chunks need about 3 times as many embeddings, which matters on a
     100-per-minute free tier.

   The current 800/120 setting stays.
4. **BM25 replaced the old keyword fallback.** It's used when embeddings are unavailable (no
   key, or a rate limit hit during upload). The gain is modest (Hit@1 56% to 61%, MRR 0.70 to
   0.73), but BM25 is the standard, well-understood choice and costs nothing extra.
5. **The remaining miss is a vocabulary gap.** "Will they ask me about the homework again
   later?" should match the onsite page, which mentions "a walkthrough of your case study".
   Embeddings rank a handbook page about performance reviews higher instead.

## Limits

- The dataset is small and was written alongside the system, so absolute numbers are
  optimistic. Treat it as a regression test and a way to compare options, not as a
  benchmark.
- It measures retrieval only, not whether the final answer is correct or cites the right
  passage. A natural next step is to grade answers too: check that each cited passage
  supports its sentence, using a second model as a judge.
- Questions have one labelled page. A few could reasonably be answered from two pages,
  which slightly understates every method.
