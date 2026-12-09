"""Internal FastAPI routes for deterministic MCQ evaluation and validated draft generation."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.core.security import verify_internal_token
from app.schemas.assessments import (
    AssessmentEvaluateRequest,
    AssessmentEvaluateResponse,
    AssessmentGenerateRequest,
    AssessmentGenerateResponse,
)
from app.services.assessment_engine import evaluate_assessment, generate_assessment_drafts

router = APIRouter(
    prefix="/assessments", tags=["assessments"], dependencies=[Depends(verify_internal_token)]
)


@router.post("/generate", response_model=AssessmentGenerateResponse)
async def generate_assessment_endpoint(
    payload: AssessmentGenerateRequest, request: Request
) -> AssessmentGenerateResponse:
    """Draft validated MCQ questions for admin review."""
    llm_provider = getattr(request.app.state, "llm_provider", None)
    return await generate_assessment_drafts(payload, llm_provider=llm_provider)


@router.post("/evaluate", response_model=AssessmentEvaluateResponse)
async def evaluate_assessment_endpoint(
    payload: AssessmentEvaluateRequest,
) -> AssessmentEvaluateResponse:
    """Deterministically grade MCQ answers and flag topics below 60% accuracy."""
    return evaluate_assessment(payload)
