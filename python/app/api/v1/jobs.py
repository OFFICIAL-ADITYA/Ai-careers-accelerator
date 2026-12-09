"""Internal FastAPI route for personalized hybrid job matching."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.core.security import verify_internal_token
from app.schemas.jobs import JobMatchRequest, JobMatchResponse
from app.services.matching.job_matcher import match_jobs
from app.services.nlp.embeddings import EmbeddingEngine
from app.services.nlp.skill_extractor import SkillExtractor

router = APIRouter(prefix="/jobs", tags=["jobs"], dependencies=[Depends(verify_internal_token)])


@router.post("/match", response_model=JobMatchResponse)
async def match_jobs_endpoint(payload: JobMatchRequest, request: Request) -> JobMatchResponse:
    """Rank active candidate jobs using skill overlap and MiniLM semantic similarity."""
    skill_extractor = getattr(request.app.state, "skill_extractor", None) or SkillExtractor()
    embedding_engine = getattr(request.app.state, "embedding_engine", None) or EmbeddingEngine()
    return match_jobs(
        payload,
        skill_extractor=skill_extractor,
        embedding_engine=embedding_engine,
    )
