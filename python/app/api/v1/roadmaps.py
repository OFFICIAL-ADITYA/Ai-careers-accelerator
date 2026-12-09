"""Internal FastAPI route for personalized 30/60/90-day roadmap generation."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.core.security import verify_internal_token
from app.schemas.roadmaps import RoadmapGenerateRequest, RoadmapGenerateResponse
from app.services.roadmap_engine import generate_learning_roadmap

router = APIRouter(
    prefix="/roadmaps", tags=["roadmaps"], dependencies=[Depends(verify_internal_token)]
)


@router.post("/generate", response_model=RoadmapGenerateResponse)
async def generate_roadmap_endpoint(
    payload: RoadmapGenerateRequest, request: Request
) -> RoadmapGenerateResponse:
    """Generate weekly milestones and daily learning tasks with curated URL guardrails."""
    llm_provider = getattr(request.app.state, "llm_provider", None)
    return await generate_learning_roadmap(payload, llm_provider=llm_provider)
