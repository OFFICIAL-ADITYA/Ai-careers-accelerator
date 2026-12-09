"""Pydantic v2 contracts for `/internal/v1/chat/respond`."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.common import TokenUsage


class ChatHistoryItem(BaseModel):
    """Recent message turn passed by Node.js."""

    sender: Literal["user", "assistant"]
    content: str = Field(..., max_length=4000)


class ChatRespondRequest(BaseModel):
    """Input payload for consented AI career assistant chat."""

    userMessage: str = Field(..., min_length=1, max_length=4000)
    history: list[ChatHistoryItem] = Field(default_factory=list)
    consentedContext: dict[str, Any] = Field(default_factory=dict)


class LlmChatOutput(BaseModel):
    """Structured reply schema returned by LLM chat calls."""

    reply: str = Field(..., min_length=5)


class ChatRespondResponse(BaseModel):
    """Output contract matching `/internal/v1/chat/respond`."""

    reply: str
    contextModulesUsed: list[str] = Field(default_factory=list)
    injectionDetected: bool = False
    tokenUsage: TokenUsage = Field(default_factory=TokenUsage)
