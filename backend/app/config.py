import re
from functools import lru_cache
from pathlib import Path

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SECRET = "dev-secret-change-in-production"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "AI Resume Analyzer"
    app_env: str = "development"
    secret_key: str = DEFAULT_SECRET
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440

    # SQLite for local dev; a Postgres URL (e.g. Supabase) in production.
    database_url: str = f"sqlite+aiosqlite:///{(BASE_DIR / 'resume_analyzer.db').as_posix()}"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash-lite"
    embedding_model: str = "models/gemini-embedding-001"
    embedding_dimensions: int = 768  # must match vector(768) in docs/supabase_setup.sql

    chunk_size: int = 500
    chunk_overlap: int = 50

    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    # Uploads are parsed in memory and never written to disk.
    max_upload_mb: int = 5

    # Simple per-IP rate limits (requests per minute)
    rate_limit_auth_per_min: int = 10
    rate_limit_ai_per_min: int = 20

    # Supabase vector store (pgvector)
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_table_name: str = "documents"
    supabase_query_name: str = "match_documents"

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, v: str) -> str:
        if not v or not isinstance(v, str):
            return v
        url = v.strip()
        # Hosted Postgres providers hand out postgres:// or postgresql:// URLs;
        # SQLAlchemy's async engine needs the asyncpg driver spelled out.
        if url.startswith("postgres://"):
            url = "postgresql+asyncpg://" + url[len("postgres://"):]
        elif url.startswith("postgresql://"):
            url = "postgresql+asyncpg://" + url[len("postgresql://"):]
        # Relative SQLite paths resolve against the backend folder, not the cwd.
        m = re.match(r"^sqlite\+aiosqlite:///\./(.+)$", url)
        if m:
            url = f"sqlite+aiosqlite:///{(BASE_DIR / m.group(1)).as_posix()}"
        return url

    @field_validator("supabase_url", mode="before")
    @classmethod
    def normalize_supabase_url(cls, v: str) -> str:
        if not v or not isinstance(v, str):
            return ""
        url = v.strip().rstrip("/")
        # Fix common typo: https:https://project.supabase.co
        url = re.sub(r"^(https?:)+", "https://", url, count=1)
        if url.startswith("https://https://"):
            url = url.replace("https://https://", "https://", 1)
        if url.startswith("http://http://"):
            url = url.replace("http://http://", "http://", 1)
        if url and not url.startswith(("http://", "https://")):
            url = f"https://{url}"
        return url

    @model_validator(mode="after")
    def check_production_secrets(self) -> "Settings":
        if self.is_production and (self.secret_key == DEFAULT_SECRET or len(self.secret_key) < 32):
            raise ValueError(
                "SECRET_KEY must be set to a random string of at least 32 characters in production. "
                'Generate one with: python -c "import secrets; print(secrets.token_hex(32))"'
            )
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def cors_origin_list(self) -> list[str]:
        raw = self.cors_origins.replace(";", ",")
        return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]

    @property
    def base_path(self) -> Path:
        return BASE_DIR

    @property
    def supabase_configured(self) -> bool:
        return bool(
            self.supabase_url
            and self.supabase_url.startswith("https://")
            and "supabase.co" in self.supabase_url
            and self.supabase_service_role_key
            and not self.supabase_service_role_key.startswith("sb_publishable_")
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
