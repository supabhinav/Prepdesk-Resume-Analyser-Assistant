import json
from pathlib import Path

from fastapi import UploadFile
from loguru import logger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models import JobDescription, Resume
from app.models.user import User
from app.rag.vectorstore import vectorstore_manager
from app.services.parser_service import resume_parser

settings = get_settings()


async def read_pdf_upload(file: UploadFile) -> bytes:
    """Read an uploaded PDF into memory, enforcing type and size limits.

    Files are never written to disk: only the extracted text is stored.
    """
    ext = Path(file.filename or "").suffix.lower()
    if ext != ".pdf":
        raise ValueError("Only PDF files are supported")
    content = await file.read(settings.max_upload_bytes + 1)
    if len(content) > settings.max_upload_bytes:
        raise ValueError(f"File is too large. Maximum size is {settings.max_upload_mb} MB")
    if not content.startswith(b"%PDF"):
        raise ValueError("This file doesn't look like a valid PDF")
    return content


def _extract_text(content: bytes) -> str:
    try:
        return resume_parser.extract_text_from_pdf(content)
    except Exception as exc:
        raise ValueError("This file doesn't look like a valid PDF") from exc


class ResumeService:
    async def create_resume(self, db: AsyncSession, user: User, file: UploadFile) -> Resume:
        content = await read_pdf_upload(file)
        raw_text = _extract_text(content)
        if not raw_text:
            raise ValueError("Could not extract any text from this PDF. Is it a scanned image?")

        parsed = resume_parser.parse_resume(raw_text)
        resume = Resume(
            user_id=user.id,
            filename=Path(file.filename or "resume.pdf").name,
            file_path="",  # the original file is not kept
            raw_text=raw_text,
            parsed_json=resume_parser.to_json(parsed),
            vector_index_path=None,
        )
        db.add(resume)
        await db.flush()
        await db.refresh(resume)

        if settings.supabase_configured:
            try:
                resume.vector_index_path = vectorstore_manager.index_document(
                    raw_text,
                    user_id=user.id,
                    doc_type="resume",
                    doc_id=resume.id,
                )
            except Exception as exc:
                logger.warning(f"Supabase indexing skipped for resume: {exc}")

        return resume

    async def get_user_resume(self, db: AsyncSession, user_id: int, resume_id: int) -> Resume | None:
        result = await db.execute(
            select(Resume).where(Resume.id == resume_id, Resume.user_id == user_id)
        )
        return result.scalar_one_or_none()

    def parsed_dict(self, resume: Resume) -> dict:
        try:
            return json.loads(resume.parsed_json or "{}")
        except json.JSONDecodeError:
            return {}


class JobDescriptionService:
    async def _index_jd(self, user: User, jd: JobDescription, text: str) -> None:
        if not settings.supabase_configured:
            return
        try:
            jd.vector_index_path = vectorstore_manager.index_document(
                text,
                user_id=user.id,
                doc_type="jd",
                doc_id=jd.id,
            )
        except Exception as exc:
            logger.warning(f"Supabase indexing skipped for JD: {exc}")

    async def create_from_text(
        self, db: AsyncSession, user: User, title: str, text: str
    ) -> JobDescription:
        jd = JobDescription(
            user_id=user.id,
            title=title,
            source_type="text",
            raw_text=text,
            vector_index_path=None,
        )
        db.add(jd)
        await db.flush()
        await db.refresh(jd)
        await self._index_jd(user, jd, text)
        return jd

    async def create_from_pdf(
        self, db: AsyncSession, user: User, file: UploadFile, title: str
    ) -> JobDescription:
        content = await read_pdf_upload(file)
        text = _extract_text(content)
        if not text:
            raise ValueError("Could not extract any text from this PDF.")

        jd = JobDescription(
            user_id=user.id,
            title=title or (file.filename or "Job Description"),
            source_type="pdf",
            filename=file.filename,
            file_path=None,
            raw_text=text,
            vector_index_path=None,
        )
        db.add(jd)
        await db.flush()
        await db.refresh(jd)
        await self._index_jd(user, jd, text)
        return jd

    async def get_user_jd(self, db: AsyncSession, user_id: int, jd_id: int) -> JobDescription | None:
        result = await db.execute(
            select(JobDescription).where(
                JobDescription.id == jd_id, JobDescription.user_id == user_id
            )
        )
        return result.scalar_one_or_none()


resume_service = ResumeService()
jd_service = JobDescriptionService()
