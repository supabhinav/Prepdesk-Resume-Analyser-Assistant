"""Supabase pgvector access (production vector search).

Vectors live in the ``documents`` table created by docs/supabase_setup.sql,
tagged with metadata {user_id, doc_type, doc_id, page}. Search goes through the
``match_documents`` SQL function, filtered to one user's source.
"""
import uuid
from typing import TYPE_CHECKING

from loguru import logger

from app.config import get_settings

if TYPE_CHECKING:
    from supabase import Client

settings = get_settings()


class VectorStoreManager:
    def __init__(self) -> None:
        self._client: "Client | None" = None

    def _get_client(self) -> "Client":
        if self._client is None:
            if not settings.supabase_configured:
                raise ValueError("Supabase is not configured")
            from supabase import create_client

            self._client = create_client(settings.supabase_url, settings.supabase_service_role_key)
        return self._client

    def delete_vectors(self, user_id: int, doc_type: str, doc_id: int) -> None:
        try:
            (
                self._get_client()
                .table(settings.supabase_table_name)
                .delete()
                .contains("metadata", {"user_id": user_id, "doc_type": doc_type, "doc_id": doc_id})
                .execute()
            )
        except Exception as exc:
            logger.warning(f"Vector delete skipped for {doc_type}:{doc_id}: {exc}")

    def replace_vectors(
        self,
        user_id: int,
        doc_type: str,
        doc_id: int,
        passages: list[tuple[int | None, str]],
        vectors: list[list[float]],
    ) -> None:
        self.delete_vectors(user_id, doc_type, doc_id)
        rows = [
            {
                "id": str(uuid.uuid4()),
                "content": text,
                "metadata": {"user_id": user_id, "doc_type": doc_type, "doc_id": doc_id, "page": page},
                "embedding": vector,
            }
            for (page, text), vector in zip(passages, vectors)
        ]
        table = self._get_client().table(settings.supabase_table_name)
        for i in range(0, len(rows), 100):
            table.insert(rows[i : i + 100]).execute()

    def search_by_vector(
        self, query_vec: list[float], user_id: int, doc_type: str, doc_id: int, k: int
    ) -> list[tuple[int | None, str, float]]:
        result = (
            self._get_client()
            .rpc(
                settings.supabase_query_name,
                {
                    "query_embedding": query_vec,
                    "filter": {"user_id": user_id, "doc_type": doc_type, "doc_id": doc_id},
                },
            )
            .limit(k)
            .execute()
        )
        return [
            ((row.get("metadata") or {}).get("page"), row["content"], float(row.get("similarity") or 0))
            for row in (result.data or [])
        ]


vectorstore_manager = VectorStoreManager()
