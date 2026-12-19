import asyncio
import re

from fastapi import APIRouter, Depends, HTTPException
from loguru import logger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models import ChatMessage, ChatSession, User
from app.models.schemas import ChatQuery, ChatResponse, Citation
from app.rag import retrieval
from app.rag.chains import rag_chain_service
from app.services.resume_service import document_service, jd_service, resume_service

router = APIRouter(prefix="/chat", tags=["Assistant"])

_CITE_RE = re.compile(r"\[(\d{1,2})\]")


async def _history(db: AsyncSession, session_id: int, limit: int = 6) -> str:
    rows = (
        await db.execute(
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.id.desc())
            .limit(limit)
        )
    ).scalars().all()
    return "\n".join(f"{m.role}: {m.content[:800]}" for m in reversed(rows))


@router.post("/query", response_model=ChatResponse)
async def chat_query(
    data: ChatQuery,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Collect the sources the user picked; each lookup is scoped to this user.
    core: list[retrieval.Source] = []  # short: resume and JD are read in full
    extra: list[retrieval.Source] = []  # longer documents: top passages only

    resume = None
    if data.resume_id:
        resume = await resume_service.get_user_resume(db, current_user.id, data.resume_id)
        if not resume:
            raise HTTPException(status_code=404, detail="Resume not found")
        core.append(retrieval.Source(f"resume:{resume.id}", resume.filename, "resume", resume.raw_text or ""))

    jd = None
    if data.jd_id:
        jd = await jd_service.get_user_jd(db, current_user.id, data.jd_id)
        if not jd:
            raise HTTPException(status_code=404, detail="Job description not found")
        core.append(retrieval.Source(f"jd:{jd.id}", jd.title, "jd", jd.raw_text or ""))

    for doc_id in dict.fromkeys(data.document_ids):
        doc = await document_service.get(db, current_user.id, doc_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        extra.append(retrieval.Source(f"doc:{doc.id}", doc.title, "doc", doc.raw_text or ""))

    if not core and not extra:
        raise HTTPException(status_code=400, detail="Pick at least one document for the assistant to read")

    if data.session_id:
        owned = await db.execute(
            select(ChatSession.id).where(
                ChatSession.id == data.session_id, ChatSession.user_id == current_user.id
            )
        )
        if owned.scalar_one_or_none() is None:
            raise HTTPException(status_code=404, detail="Chat session not found")
        session_id = data.session_id
    else:
        session = ChatSession(
            user_id=current_user.id,
            resume_id=resume.id if resume else None,
            jd_id=jd.id if jd else None,
        )
        db.add(session)
        await db.flush()
        session_id = session.id

    passages = await retrieval.search(db, current_user.id, core, data.question, per_source=8, limit=16)
    passages += await retrieval.search(db, current_user.id, extra, data.question, per_source=4, limit=10)

    context = "\n\n".join(
        f"[{i}] {p.source.title}" + (f", page {p.page}" if p.page else "") + f"\n{p.content}"
        for i, p in enumerate(passages, start=1)
    )
    history = await _history(db, session_id)

    try:
        answer = await asyncio.to_thread(rag_chain_service.answer, data.question, context, history)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception(f"Assistant failed: {exc}")
        raise HTTPException(status_code=502, detail="The assistant couldn't answer right now. Try again in a moment.") from exc

    # Keep only the passages the answer cites, renumbered 1, 2, 3 in order of first use.
    order: dict[int, int] = {}
    for m in _CITE_RE.findall(answer):
        n = int(m)
        if 1 <= n <= len(passages) and n not in order:
            order[n] = len(order) + 1
    answer = _CITE_RE.sub(lambda m: f"[{order[int(m.group(1))]}]" if int(m.group(1)) in order else "", answer)
    cited = [Citation(n=new_n, **passages[old_n - 1].citation()) for old_n, new_n in order.items()]

    db.add(ChatMessage(session_id=session_id, role="user", content=data.question))
    db.add(ChatMessage(session_id=session_id, role="assistant", content=answer))

    return ChatResponse(answer=answer, session_id=session_id, citations=cited)
