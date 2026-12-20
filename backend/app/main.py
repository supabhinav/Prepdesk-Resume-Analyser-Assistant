from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from loguru import logger

from app.api import analyze, auth, chat, dashboard, documents, generate, jd, resume
from app.config import get_settings
from app.database import Base, engine
from app.middleware.logging_middleware import LoggingMiddleware
from app.rate_limit import rate_limit

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    if settings.is_postgres:
        # Supabase exposes the public schema through its REST API using the public
        # anon key. Row-level security with no policies blocks that path; this app
        # connects as the table owner, so it is unaffected. ALTER TABLE needs an
        # exclusive lock, so only touch tables that still need it, give up quickly
        # if another instance holds a lock, and never fail startup over it.
        from sqlalchemy import text

        try:
            async with engine.begin() as conn:
                await conn.execute(text("SET LOCAL lock_timeout = '3s'"))
                rows = await conn.execute(
                    text(
                        "SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
                        "WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity"
                    )
                )
                ours = {t.name for t in Base.metadata.sorted_tables}
                for (name,) in rows:
                    if name in ours:
                        await conn.execute(text(f'ALTER TABLE "{name}" ENABLE ROW LEVEL SECURITY'))
        except Exception as exc:
            logger.warning(f"Row-level security check skipped: {exc}")
    logger.info("Database initialized")
    yield
    await engine.dispose()


app = FastAPI(
    title=settings.app_name,
    description="Prepdesk API: resume analysis and a cited document assistant",
    version="1.1.0",
    lifespan=lifespan,
    # Hide interactive docs in production
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
)

app.add_middleware(LoggingMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response

api_prefix = "/api"
app.include_router(auth.router, prefix=api_prefix)
ai_limit = [Depends(rate_limit("ai"))]
app.include_router(resume.router, prefix=api_prefix)
app.include_router(jd.router, prefix=api_prefix)
app.include_router(documents.router, prefix=api_prefix)
app.include_router(analyze.router, prefix=api_prefix, dependencies=ai_limit)
app.include_router(chat.router, prefix=api_prefix, dependencies=ai_limit)
app.include_router(generate.router, prefix=api_prefix, dependencies=ai_limit)
app.include_router(dashboard.router, prefix=api_prefix)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled error: {exc}")
    detail = str(exc) if settings.app_env == "development" else "Internal server error"
    return JSONResponse(status_code=500, content={"detail": detail})


@app.get("/")
async def root():
    return {"message": "Prepdesk API", "health": "/health"}


@app.get("/health")
async def health():
    gemini_model = None
    if settings.gemini_api_key:
        try:
            from app.services.gemini_service import gemini_service

            gemini_model = gemini_service.model_name
        except Exception:
            gemini_model = "unavailable"
    return {
        "status": "healthy",
        "gemini_configured": bool(settings.gemini_api_key),
        "gemini_model": gemini_model,
        "supabase_configured": settings.supabase_configured,
        "database": "postgres" if settings.is_postgres else "sqlite",
        "embeddings": "gemini-api",
    }
