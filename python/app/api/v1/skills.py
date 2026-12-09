"""Internal FastAPI routes for skill gap computation."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.security import verify_internal_token
from app.schemas.skills import SkillGapRequest, SkillGapResponse
from app.services.nlp.gap_analyzer import compute_skill_gap_analysis

router = APIRouter(prefix="/skills", tags=["skills"], dependencies=[Depends(verify_internal_token)])


@router.post("/gap-analysis", response_model=SkillGapResponse)
async def skill_gap_analysis_endpoint(payload: SkillGapRequest) -> SkillGapResponse:
    """Compute mandatory vs optional prioritized skill gaps and recommended capstones."""
    return compute_skill_gap_analysis(payload)
