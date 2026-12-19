from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models import User, UserDocument
from app.services.resume_service import DOC_TYPES, document_service

router = APIRouter(prefix="/documents", tags=["Documents"])


def _serialize(doc: UserDocument) -> dict:
    return {
        "id": doc.id,
        "title": doc.title,
        "doc_type": doc.doc_type,
        "type_label": DOC_TYPES.get(doc.doc_type, "Other"),
        "filename": doc.filename,
        "page_count": doc.page_count,
        "chars": len(doc.raw_text or ""),
        "created_at": doc.created_at,
    }


@router.get("/types")
async def document_types():
    return [{"value": k, "label": v} for k, v in DOC_TYPES.items()]


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(""),
    doc_type: str = Form("other"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        doc = await document_service.create(db, current_user, file, title, doc_type)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return _serialize(doc)


@router.get("/list")
async def list_documents(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return [_serialize(d) for d in await document_service.list_for_user(db, current_user.id)]


@router.delete("/{doc_id}", status_code=204)
async def delete_document(
    doc_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    doc = await document_service.get(db, current_user.id, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    await document_service.delete(db, current_user.id, doc)
