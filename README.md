# Prepdesk

[![CI](https://github.com/supabhinav/Prepdesk-Resume-Analyser-Assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/supabhinav/Prepdesk-Resume-Analyser-Assistant/actions/workflows/ci.yml)

Resume checks and interview prep, grounded in your own documents.

Upload your resume and a job description to get an ATS-style score across six categories, the skills the job asks
for that your resume doesn't mention, and a match report with concrete fixes. Add your own prep material, such as a
company's interview guide, notes or transcripts, and ask questions across all of it: every answer cites the file and
page it came from.

**Live:** [prepdesk-pink.vercel.app](https://prepdesk-pink.vercel.app). The API runs on Render's free tier, so the first request after a quiet spell can take up to a minute while it wakes up.

![Dashboard](frontend/public/screenshots/dashboard.jpg)

## Features

- **ATS score.** Six categories (skills, keywords, experience, education, formatting, project relevance) with the specific skills the job asks for that your resume doesn't mention.
- **Job match report.** Which requirements you cover and which you don't, with concrete fixes.
- **Document assistant.** Ask questions across your resume, the job post and your own prep material (company interview guides, notes, transcripts). Every claim is cited with the file and page it came from.
- **Retrieval that works anywhere.** Documents are split into page-tagged passages and embedded with Gemini. Search uses Supabase pgvector in production, local cosine similarity in development, and falls back to keyword scoring if embeddings are unavailable.
- **Measured retrieval.** A labelled evaluation set compares search methods and chunk sizes. Embeddings rank the right page first 88% of the time vs 56% for keyword search, and the evaluation decided what ships. See [backend/eval](backend/eval/README.md).
- **Interview questions.** Behavioural, technical, resume and project questions tailored to the role.
- **Dashboard.** Score history across every check you run.
- **Private by default.** PDFs are parsed in memory and never stored; only the extracted text is kept.

| Document assistant with page citations | ATS analysis |
|---|---|
| ![Document assistant](frontend/public/screenshots/assistant.jpg) | ![ATS analysis](frontend/public/screenshots/ats.jpg) |

## Tech stack

**Frontend:** React 18, Vite, Tailwind CSS, React Router, Chart.js
**Backend:** FastAPI, SQLAlchemy (async), Pydantic, PyMuPDF
**AI:** Google Gemini (generation + embeddings), LangChain, Supabase pgvector
**Infra:** Vercel, Render, Supabase Postgres, Docker, GitHub Actions

## Run it locally

Requirements: Python 3.11+, Node 20+, a [Gemini API key](https://aistudio.google.com/app/apikey) (optional: ATS scoring works without one).

```bash
# API
cd backend
python -m venv .venv
.venv/Scripts/activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # add GEMINI_API_KEY and a SECRET_KEY
uvicorn app.main:app --reload   # http://localhost:8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Locally the API uses SQLite. The resume assistant also needs Supabase (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`; see [docs/supabase_setup.sql](docs/supabase_setup.sql)).

Or run everything with Docker: `docker compose up --build`.

## Deploy

Frontend on Vercel, API on Render, database on Supabase, all on free tiers.
Step-by-step guide: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## Project structure

```
backend/
  app/
    api/         route handlers
    services/    parsing, ATS engine, Gemini client
    rag/         embeddings, vector store, prompts
    models/      database models and schemas
  requirements.txt
frontend/
  src/
    pages/       landing, auth and app pages
    components/  layout and UI building blocks
    services/    API client
docs/            deployment guide, architecture, Supabase SQL
render.yaml      Render blueprint
```

More detail in [docs/architecture.md](docs/architecture.md).

## Author

Built by **Abhinav Jha** · [GitHub @supabhinav](https://github.com/supabhinav)
