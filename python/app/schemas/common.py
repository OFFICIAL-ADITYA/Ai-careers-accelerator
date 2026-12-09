"""Shared Pydantic v2 schemas for internal Python service contracts."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class TokenUsage(BaseModel):
    """LLM token metering metadata returned to Node.js for `ai_usage_logs` persistence."""

    provider: Literal["gemini", "openai", "none"] = "none"
    model: str = "deterministic"
    prompt_tokens: int = Field(default=0, ge=0)
    completion_tokens: int = Field(default=0, ge=0)
    total_tokens: int = Field(default=0, ge=0)
    latency_ms: int = Field(default=0, ge=0)


class ModelsLoadedStatus(BaseModel):
    """Readiness state for preloaded local NLP and embedding models."""

    spacy: bool = False
    minilm: bool = False
    spacyModel: str = "en_core_web_sm"
    embeddingModel: str = "all-MiniLM-L6-v2"


class HealthResponse(BaseModel):
    """Contract for `GET /internal/v1/health` consumed by Express API Gateway."""

    status: Literal["ok", "degraded"]
    service: str = "careerpilot-python-ai"
    version: str = "0.1.0"
    modelsLoaded: ModelsLoadedStatus
    timestamp: str
