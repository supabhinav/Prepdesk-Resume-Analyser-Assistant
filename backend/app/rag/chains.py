from typing import Any

from loguru import logger

from app.config import get_settings
from app.rag.prompts import (
    INTERVIEW_TEMPLATE,
    MATCH_TEMPLATE,
    RAG_QA_TEMPLATE,
    SUGGESTIONS_TEMPLATE,
)
from app.services.gemini_service import gemini_service

settings = get_settings()


class RAGChainService:
    def answer(self, question: str, context: str, history: str) -> str:
        prompt = RAG_QA_TEMPLATE.format(
            context=context or "(no passages found)",
            history=history or "None",
            question=question,
        )
        return gemini_service.generate(prompt)

    def analyze_ats(self, resume_text: str, jd_text: str = "") -> dict[str, Any]:
        from app.services.ats_engine import compute_ats_metrics

        return compute_ats_metrics(resume_text, jd_text)

    def analyze_match(self, resume_text: str, jd_text: str) -> dict[str, Any]:
        prompt = MATCH_TEMPLATE.format(resume=resume_text[:6000], jd=jd_text[:4000])
        return gemini_service.generate_json(prompt)

    def generate_interview_questions(
        self, resume_text: str, jd_text: str = "", count: int = 5
    ) -> dict[str, Any]:
        prompt = INTERVIEW_TEMPLATE.format(
            resume=resume_text[:6000], jd=jd_text[:4000] or "General role", count=count
        )
        return gemini_service.generate_json(prompt)

    def get_suggestions(self, resume_text: str, jd_text: str = "") -> dict[str, Any]:
        prompt = SUGGESTIONS_TEMPLATE.format(resume=resume_text[:6000], jd=jd_text[:4000] or "N/A")
        return gemini_service.generate_json(prompt)


rag_chain_service = RAGChainService()
