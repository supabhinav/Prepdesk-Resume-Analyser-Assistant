import json
from pathlib import Path

from fastapi import UploadFile
from loguru import logger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models import JobDescription, Resume, UserDocument
from app.models.user import User
from app.rag import retrieval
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


def _extract_pages(content: bytes) -> list[str]:
    try:
        return resume_parser.extract_pages(content)
    except Exception as exc:
        raise ValueError("This file doesn't look like a valid PDF") from exc


async def _index(db: AsyncSession, user_id: int, key: str, pages: list[str], paged: bool) -> str | None:
    """Index a source for search; failures are logged, never fatal to the upload."""
    try:
        await retrieval.index_source(db, user_id, key, pages, paged=paged)
        return key
    except Exception as exc:
        logger.warning(f"Indexing skipped for {key}: {exc}")
        return None


class ResumeService:
    async def create_resume(self, db: AsyncSession, user: User, file: UploadFile) -> Resume:
        content = await read_pdf_upload(file)
        pages = _extract_pages(content)
        raw_text = "\n\n".join(p for p in pages if p).strip()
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

        resume.vector_index_path = await _index(db, user.id, f"resume:{resume.id}", pages, paged=True)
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
    async def _index_jd(
        self, db: AsyncSession, user: User, jd: JobDescription, pages: list[str], paged: bool
    ) -> None:
        jd.vector_index_path = await _index(db, user.id, f"jd:{jd.id}", pages, paged=paged)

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
        await self._index_jd(db, user, jd, [text], paged=False)
        return jd

    async def create_from_pdf(
        self, db: AsyncSession, user: User, file: UploadFile, title: str
    ) -> JobDescription:
        content = await read_pdf_upload(file)
        pages = _extract_pages(content)
        text = "\n\n".join(p for p in pages if p).strip()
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
        await self._index_jd(db, user, jd, pages, paged=True)
        return jd

    async def get_user_jd(self, db: AsyncSession, user_id: int, jd_id: int) -> JobDescription | None:
        result = await db.execute(
            select(JobDescription).where(
                JobDescription.id == jd_id, JobDescription.user_id == user_id
            )
        )
        return result.scalar_one_or_none()


DOC_TYPES = {
    "prep": "Interview prep",
    "company": "Company info",
    "transcript": "Transcript",
    "certificate": "Certificate",
    "notes": "Notes",
    "other": "Other",
}


class DocumentService:
    async def create(
        self, db: AsyncSession, user: User, file: UploadFile, title: str, doc_type: str
    ) -> UserDocument:
        if doc_type not in DOC_TYPES:
            doc_type = "other"
        content = await read_pdf_upload(file)
        pages = _extract_pages(content)
        text = "\n\n".join(p for p in pages if p).strip()
        if not text:
            raise ValueError("Could not extract any text from this PDF. Is it a scanned image?")

        filename = Path(file.filename or "document.pdf").name
        doc = UserDocument(
            user_id=user.id,
            title=(title or Path(filename).stem).strip()[:255],
            doc_type=doc_type,
            filename=filename,
            page_count=len(pages),
            raw_text=text,
        )
        db.add(doc)
        await db.flush()
        await db.refresh(doc)
        doc.vector_index_path = await _index(db, user.id, f"doc:{doc.id}", pages, paged=True)
        return doc

    async def list_for_user(self, db: AsyncSession, user_id: int) -> list[UserDocument]:
        result = await db.execute(
            select(UserDocument)
            .where(UserDocument.user_id == user_id)
            .order_by(UserDocument.created_at.desc())
        )
        return list(result.scalars().all())

    async def get(self, db: AsyncSession, user_id: int, doc_id: int) -> UserDocument | None:
        result = await db.execute(
            select(UserDocument).where(UserDocument.id == doc_id, UserDocument.user_id == user_id)
        )
        return result.scalar_one_or_none()

    async def delete(self, db: AsyncSession, user_id: int, doc: UserDocument) -> None:
        await retrieval.delete_source(db, user_id, f"doc:{doc.id}")
        await db.delete(doc)


resume_service = ResumeService()
jd_service = JobDescriptionService()
document_service = DocumentService()
