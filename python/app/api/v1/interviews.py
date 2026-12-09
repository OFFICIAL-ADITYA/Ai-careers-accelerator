"""Internal FastAPI routes for AI mock interview generation and rubric evaluation."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.core.security import verify_internal_token
from app.schemas.interviews import (
    InterviewEvaluateRequest,
    InterviewEvaluateResponse,
    InterviewGenerateRequest,
    InterviewGenerateResponse,
)
from app.services.interview_engine import evaluate_interview_answer, generate_interview_questions

router = APIRouter(
    prefix="/interviews", tags=["interviews"], dependencies=[Depends(verify_internal_token)]
)


@router.post("/generate", response_model=InterviewGenerateResponse)
async def generate_interview_endpoint(
    payload: InterviewGenerateRequest, request: Request
) -> InterviewGenerateResponse:
    """Generate role-contextual practice interview questions."""
    llm_provider = getattr(request.app.state, "llm_provider", None)
    return await generate_interview_questions(payload, llm_provider=llm_provider)


@router.post("/evaluate", response_model=InterviewEvaluateResponse)
async def evaluate_interview_endpoint(
    payload: InterviewEvaluateRequest, request: Request
) -> InterviewEvaluateResponse:
    """Evaluate a candidate answer across the 6 structured rubric dimensions."""
    llm_provider = getattr(request.app.state, "llm_provider", None)
    return await evaluate_interview_answer(payload, llm_provider=llm_provider)
