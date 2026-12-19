# Architecture

```mermaid
flowchart LR
    UI[React + Vite<br/>Vercel] -->|HTTPS, JWT| API[FastAPI<br/>Render]
    API --> DB[(Postgres<br/>Supabase)]
    API --> VEC[(pgvector<br/>Supabase)]
    API --> GEM[Google Gemini<br/>LLM + embeddings]
```

## Request flow

1. **Upload.** PDF is read into memory (max 5 MB), text extracted with PyMuPDF, then parsed into
   name / skills / experience / education. Only the text is stored. The text is chunked, embedded with
   Gemini and stored in pgvector for retrieval.
2. **ATS score.** `services/ats_engine.py` scores six categories deterministically (skills, keywords,
   experience, education, formatting, project relevance). If a Gemini key is set, the strengths,
   weaknesses and recommendations are rewritten by the model; the numbers always come from the engine.
3. **Match report / interview questions.** Prompted Gemini calls with the resume and job description.
4. **Assistant.** Retrieval-augmented: the question is embedded, the closest resume/JD chunks are fetched
   from pgvector, and Gemini answers using only that context. Chat history is stored per session.

## Backend layout

```
backend/app/
  api/          route handlers (auth, resume, jd, analyze, chat, generate, dashboard)
  services/     parsing, ATS engine, Gemini client, matching
  rag/          embeddings, vector store, prompt templates, chains
  models/       SQLAlchemy models + Pydantic schemas
  rate_limit.py per-IP sliding-window limiter
  config.py     settings from environment variables
```

## Security notes

- Passwords hashed with bcrypt; sessions are signed JWTs (HS256).
- `SECRET_KEY` must be 32+ characters in production or the API won't start.
- Row-level security is enabled on all tables so Supabase's public REST API can't read them.
- Per-IP rate limits on auth and AI endpoints; CORS restricted to configured origins.
