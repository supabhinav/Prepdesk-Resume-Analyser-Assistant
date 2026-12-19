# Deploying

The app is two pieces:

| Piece | Where | Cost |
|---|---|---|
| Frontend (React + Vite) | Vercel | Free |
| API (FastAPI) | Render | Free (sleeps after 15 min idle) |
| Database, vectors | Supabase (Postgres + pgvector) | Free |
| LLM + embeddings | Google Gemini API | Free tier, then pay as you go |

Do the steps in order: Supabase → Render → Vercel → back to Render for CORS.

---

## 1. Supabase

1. Create a project at <https://supabase.com/dashboard>. Save the database password you choose.
2. **SQL Editor → New query**, paste the contents of [`supabase_setup.sql`](./supabase_setup.sql) and run it.
   This creates the vector table used by the resume assistant.
3. Collect three values:
   - **Connect → Transaction pooler → URI.** This is `DATABASE_URL`. Replace `[YOUR-PASSWORD]` with your DB password.
     It looks like `postgresql://postgres.abcd:PASSWORD@aws-0-xx.pooler.supabase.com:6543/postgres`.
   - **Project Settings → API → Project URL.** This is `SUPABASE_URL`.
   - **Project Settings → API → `service_role` secret.** This is `SUPABASE_SERVICE_ROLE_KEY`. Keep it secret; it goes on the server only.

The API creates its own tables (users, resumes, …) on first start and turns on row-level security for them,
so they can't be read through Supabase's public REST API.

## 2. Gemini API key

Create one at <https://aistudio.google.com/app/apikey>.

## 3. API on Render

1. Push this repo to your GitHub account.
2. <https://dashboard.render.com> → **New → Blueprint** → pick the repo. Render reads [`render.yaml`](../render.yaml).
3. Fill in the variables it asks for:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | Supabase pooler URI from step 1 |
   | `GEMINI_API_KEY` | from step 2 |
   | `SUPABASE_URL` | from step 1 |
   | `SUPABASE_SERVICE_ROLE_KEY` | from step 1 |
   | `CORS_ORIGINS` | leave as `http://localhost:5173` for now; you'll update it in step 5 |

   `SECRET_KEY` is generated for you. The API refuses to start in production without a strong one.
4. Deploy, then open `https://<your-service>.onrender.com/health`. You should see
   `"status": "healthy"`, `"gemini_configured": true` and `"database": "postgres"`.

## 4. Frontend on Vercel

1. <https://vercel.com/new> → import the repo.
2. **Root Directory:** `frontend`. Vercel detects Vite automatically.
3. **Environment variable:** `VITE_API_URL` = `https://<your-service>.onrender.com/api`
4. Deploy. Note the URL, e.g. `https://resume-analyzer.vercel.app`.

## 5. Connect them

Back in Render → your service → **Environment**, set
`CORS_ORIGINS` to your Vercel URL (no trailing slash). Add your custom domain too if you have one, separated by a comma.
Save; Render redeploys automatically.

Open the Vercel URL, create an account, upload a resume. Done.

---

## Custom domain (optional)

- Vercel → Project → **Settings → Domains** → add `yourdomain.com` and follow the DNS instructions.
- Add `https://yourdomain.com` to `CORS_ORIGINS` on Render.

## Things to know

- **Cold starts.** Render's free tier sleeps after 15 minutes without traffic; the first request then takes 30–60 s.
  The frontend shows a "waking up" message instead of failing silently. A paid instance ($7/mo) removes this.
- **Rate limits.** Login/register are limited to 10 requests/min per IP and AI endpoints to 20/min
  (`RATE_LIMIT_AUTH_PER_MIN`, `RATE_LIMIT_AI_PER_MIN`). The limiter is in-memory, which is fine on one instance.
- **Uploads.** PDFs are parsed in memory and never written to disk; only the extracted text is stored (max 5 MB, `MAX_UPLOAD_MB`).
- **API docs** (`/docs`) are hidden when `APP_ENV=production`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Browser console shows a CORS error | `CORS_ORIGINS` on Render must exactly match the site URL (scheme, no trailing slash). |
| "We couldn't reach the server" | Check `VITE_API_URL` ends in `/api`, then redeploy Vercel (Vite bakes env vars in at build time). |
| Render log: `SECRET_KEY must be set…` | Set `SECRET_KEY` to 32+ random characters. |
| Render log: `prepared statement … already exists` | Use the **transaction pooler** URI (port 6543); the app already disables statement caching for it. |
| Assistant says it has no context | `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` missing, or `supabase_setup.sql` wasn't run. Re-upload the resume after fixing. |

## Running with Docker instead

```bash
cp backend/.env.example backend/.env   # then fill in GEMINI_API_KEY and SECRET_KEY
docker compose up --build
```

Frontend: <http://localhost:5173> · API: <http://localhost:8000>
