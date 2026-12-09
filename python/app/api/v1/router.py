"""Top-level `/internal/v1` API router."""

from fastapi import APIRouter

from app.api.v1.assessments import router as assessments_router
from app.api.v1.chat import router as chat_router
from app.api.v1.health import router as health_router
from app.api.v1.interviews import router as interviews_router
from app.api.v1.jobs import router as jobs_router
from app.api.v1.resume import router as resume_router
from app.api.v1.roadmaps import router as roadmaps_router
from app.api.v1.skills import router as skills_router

internal_v1_router = APIRouter(prefix="/internal/v1")
internal_v1_router.include_router(health_router)
internal_v1_router.include_router(resume_router)
internal_v1_router.include_router(skills_router)
internal_v1_router.include_router(jobs_router)
internal_v1_router.include_router(interviews_router)
internal_v1_router.include_router(assessments_router)
internal_v1_router.include_router(roadmaps_router)
internal_v1_router.include_router(chat_router)
