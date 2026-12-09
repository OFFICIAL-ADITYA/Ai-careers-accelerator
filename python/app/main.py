"""FastAPI application factory, lifespan model preloading, and request tracing middleware."""

from __future__ import annotations

import os
import time
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response

from app.api.v1.router import internal_v1_router
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, get_logger, reset_request_id, set_request_id
from app.services.llm.base import create_llm_provider
from app.services.nlp.embeddings import EmbeddingEngine
from app.services.nlp.skill_extractor import SkillExtractor

SERVICE_METADATA = {
    "name": "careerpilot-python-ai",
    "version": "0.1.0",
    "phase": "Phase 5 Foundation",
}


def get_service_metadata() -> dict[str, str]:
    """Return service metadata dictionary."""
    return dict(SERVICE_METADATA)


def _preload_models(app: FastAPI, settings: Settings) -> None:
    logger = get_logger("lifespan")

    spacy_nlp = None
    embedding_engine = EmbeddingEngine(model_name=settings.AI_EMBEDDING_MODEL)

    skip_preload = os.getenv("SKIP_MODEL_PRELOAD", "").strip().lower() == "true"
    if not skip_preload:
        try:
            import spacy

            spacy_nlp = spacy.load("en_core_web_sm")
        except Exception as exc:
            logger.warning(
                "Could not preload spaCy model en_core_web_sm; falling back to blank tokenizer",
                extra={"errorType": type(exc).__name__},
            )

        try:
            embedding_engine.load()
        except Exception as exc:
            logger.warning(
                "Could not preload embedding model",
                extra={"model": settings.AI_EMBEDDING_MODEL, "errorType": type(exc).__name__},
            )

    app.state.spacy_nlp = spacy_nlp
    app.state.embedding_engine = embedding_engine
    app.state.skill_extractor = SkillExtractor(nlp=spacy_nlp)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Initialize settings, logging, LLM provider, and preloaded NLP/embedding models."""
    settings = getattr(app.state, "settings", None)
    if not isinstance(settings, Settings):
        settings = get_settings()
        app.state.settings = settings

    configure_logging(settings.LOG_LEVEL)
    logger = get_logger("lifespan")

    if not getattr(app.state, "models_preloaded_by_override", False):
        _preload_models(app, settings)

    if getattr(app.state, "llm_provider", None) is None:
        app.state.llm_provider = create_llm_provider(settings)

    logger.info(
        "Python AI service startup completed",
        extra={
            "spacyLoaded": app.state.spacy_nlp is not None,
            "minilmLoaded": app.state.embedding_engine.is_loaded,
            "aiProvider": settings.AI_PROVIDER,
        },
    )
    yield
    logger.info("Python AI service shutting down cleanly")


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Create and configure the stateless FastAPI AI microservice instance."""
    docs_url = "/internal/v1/docs"
    openapi_url = "/internal/v1/openapi.json"
    if settings_override and settings_override.ENVIRONMENT == "production":
        docs_url = None
        openapi_url = None

    application = FastAPI(
        title="CareerPilot AI — Internal Python ML Service",
        version="0.1.0",
        docs_url=docs_url,
        openapi_url=openapi_url,
        lifespan=lifespan,
    )

    if settings_override is not None:
        application.state.settings = settings_override

    register_exception_handlers(application)

    @application.middleware("http")
    async def attach_request_id_and_log(request: Request, call_next) -> Response:
        req_id = request.headers.get("X-Request-Id") or str(uuid.uuid4())
        request.state.request_id = req_id
        ctx_token = set_request_id(req_id)
        started = time.perf_counter()
        logger = get_logger("http")
        try:
            response = await call_next(request)
            duration_ms = int((time.perf_counter() - started) * 1000)
            response.headers["X-Request-Id"] = req_id
            logger.info(
                "Internal HTTP request completed",
                extra={
                    "method": request.method,
                    "path": request.url.path,
                    "statusCode": response.status_code,
                    "durationMs": duration_ms,
                },
            )
            return response
        finally:
            reset_request_id(ctx_token)

    application.include_router(internal_v1_router)
    return application


def _default_app() -> FastAPI:
    try:
        cfg = get_settings()
    except Exception:
        # Allow importing module cleanly in isolated tests; lifespan validates startup settings.
        cfg = None
    return create_app(settings_override=cfg)


app = _default_app()
