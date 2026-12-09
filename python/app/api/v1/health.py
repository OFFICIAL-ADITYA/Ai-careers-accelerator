"""Internal service health and authenticated diagnostic endpoints."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Request

from app.core.config import Settings, get_settings
from app.core.security import verify_internal_token
from app.schemas.common import HealthResponse, ModelsLoadedStatus

router = APIRouter(tags=["health"])


def _get_models_status(request: Request) -> ModelsLoadedStatus:
    settings = getattr(request.app.state, "settings", None)
    cfg = settings if isinstance(settings, Settings) else get_settings()
    spacy_loaded = getattr(request.app.state, "spacy_nlp", None) is not None
    embedding_engine = getattr(request.app.state, "embedding_engine", None)
    minilm_loaded = bool(embedding_engine and getattr(embedding_engine, "is_loaded", False))
    return ModelsLoadedStatus(
        spacy=spacy_loaded,
        minilm=minilm_loaded,
        spacyModel="en_core_web_sm",
        embeddingModel=cfg.AI_EMBEDDING_MODEL,
    )


@router.get("/health", response_model=HealthResponse)
async def internal_health(request: Request) -> HealthResponse:
    """Liveness and model readiness endpoint for Node.js `/api/v1/health` aggregation."""
    models = _get_models_status(request)
    overall_status = "ok" if (models.spacy and models.minilm) else "degraded"
    return HealthResponse(
        status=overall_status,
        modelsLoaded=models,
        timestamp=datetime.now(UTC).isoformat(),
    )


@router.get(
    "/status",
    response_model=HealthResponse,
    dependencies=[Depends(verify_internal_token)],
)
async def internal_protected_status(request: Request) -> HealthResponse:
    """Authenticated internal diagnostics endpoint requiring `X-Internal-Token`."""
    models = _get_models_status(request)
    overall_status = "ok" if (models.spacy and models.minilm) else "degraded"
    return HealthResponse(
        status=overall_status,
        modelsLoaded=models,
        timestamp=datetime.now(UTC).isoformat(),
    )
