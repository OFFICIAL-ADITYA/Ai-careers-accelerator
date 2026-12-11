"""Provider-independent LLM abstraction with timeouts, retries, and Pydantic validation."""

from __future__ import annotations

import asyncio
import json
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Generic, TypeVar

from pydantic import BaseModel, ValidationError

from app.core.config import Settings
from app.core.exceptions import AiUnavailableError
from app.core.logging import get_logger
from app.schemas.common import TokenUsage
from app.services.llm.guardrails import UNTRUSTED_DATA_POLICY, extract_json_payload

T = TypeVar("T", bound=BaseModel)

logger = get_logger("llm")


@dataclass(frozen=True)
class LLMResult(Generic[T]):
    """Validated structured response together with token metering metadata."""

    data: T
    usage: TokenUsage


class LLMProvider(ABC):
    """Abstract base class for Gemini and OpenAI providers with shared retry & validation logic."""

    provider_name: str = "none"

    def __init__(
        self,
        *,
        model: str,
        timeout_seconds: int = 18,
        max_retries: int = 1,
    ) -> None:
        self.model = model
        self.timeout_seconds = timeout_seconds
        self.max_retries = max_retries

    @abstractmethod
    async def _complete_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        schema: type[T],
        temperature: float,
    ) -> tuple[str, int, int]:
        """Execute one provider call and return `(raw_json_text, prompt_tokens, out_tokens)`."""

    async def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        schema: type[T],
        temperature: float = 0.2,
    ) -> LLMResult[T]:
        """Generate structured JSON validated by `schema` with timeout and repair retries."""
        effective_system_prompt = f"{system_prompt.strip()}\n\n{UNTRUSTED_DATA_POLICY}"
        total_prompt_tokens = 0
        total_completion_tokens = 0
        started = time.perf_counter()
        total_budget_seconds = float(self.timeout_seconds * (self.max_retries + 1) + 2.0)
        deadline = started + total_budget_seconds
        last_error: Exception | None = None
        prompt_to_send = user_prompt

        for attempt in range(self.max_retries + 1):
            remaining_seconds = deadline - time.perf_counter()
            if remaining_seconds <= 0.5:
                last_error = last_error or TimeoutError(
                    "Total Python AI execution budget exhausted"
                )
                break
            attempt_timeout = min(float(self.timeout_seconds), remaining_seconds)
            try:
                raw_text, p_tokens, c_tokens = await asyncio.wait_for(
                    self._complete_json(
                        system_prompt=effective_system_prompt,
                        user_prompt=prompt_to_send,
                        schema=schema,
                        temperature=temperature,
                    ),
                    timeout=attempt_timeout,
                )
                total_prompt_tokens += max(0, p_tokens)
                total_completion_tokens += max(0, c_tokens)

                payload = extract_json_payload(raw_text)
                validated = schema.model_validate(payload)
                latency_ms = int((time.perf_counter() - started) * 1000)

                return LLMResult(
                    data=validated,
                    usage=TokenUsage(
                        provider=self.provider_name,  # type: ignore[arg-type]
                        model=self.model,
                        prompt_tokens=total_prompt_tokens,
                        completion_tokens=total_completion_tokens,
                        total_tokens=total_prompt_tokens + total_completion_tokens,
                        latency_ms=latency_ms,
                    ),
                )
            except (json.JSONDecodeError, ValidationError, ValueError) as parse_err:
                last_error = parse_err
                logger.warning(
                    "LLM returned malformed or schema-invalid JSON; retrying with schema hint",
                    extra={"provider": self.provider_name, "attempt": attempt + 1},
                )
                if attempt < self.max_retries:
                    prompt_to_send = (
                        f"{user_prompt}\n\n"
                        "PREVIOUS OUTPUT WAS INVALID JSON FOR REQUIRED SCHEMA. "
                        "Return ONLY valid JSON conforming strictly to this JSON Schema:\n"
                        f"{json.dumps(schema.model_json_schema())}"
                    )
            except TimeoutError as timeout_err:
                last_error = timeout_err
                logger.warning(
                    "LLM request timed out",
                    extra={"provider": self.provider_name, "attempt": attempt + 1},
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(min(2.0, 0.25 * (2**attempt)))
            except Exception as provider_err:
                last_error = provider_err
                status_code = getattr(provider_err, "code", None) or getattr(
                    provider_err, "status_code", None
                )
                is_non_retryable = status_code in (400, 401, 403, 404)
                logger.warning(
                    "LLM provider failure"
                    if is_non_retryable
                    else "LLM provider transient failure",
                    extra={
                        "provider": self.provider_name,
                        "attempt": attempt + 1,
                        "errorType": type(provider_err).__name__,
                        "statusCode": status_code,
                    },
                )
                if is_non_retryable:
                    break
                if attempt < self.max_retries:
                    await asyncio.sleep(min(2.0, 0.25 * (2**attempt)))

        err_type = type(last_error).__name__
        raise AiUnavailableError(
            f"LLM request failed after {self.max_retries + 1} attempts ({err_type})"
        )


def create_llm_provider(settings: Settings) -> LLMProvider:
    """Instantiate configured Gemini or OpenAI provider from validated Settings."""
    from app.services.llm.gemini_provider import GeminiProvider
    from app.services.llm.openai_provider import OpenAIProvider

    if settings.AI_PROVIDER == "openai":
        api_key = settings.OPENAI_API_KEY.get_secret_value() if settings.OPENAI_API_KEY else ""
        return OpenAIProvider(
            api_key=api_key,
            model=settings.AI_MODEL,
            timeout_seconds=settings.AI_REQUEST_TIMEOUT_SECONDS,
            max_retries=settings.AI_MAX_RETRIES,
        )

    api_key = settings.GEMINI_API_KEY.get_secret_value() if settings.GEMINI_API_KEY else ""
    return GeminiProvider(
        api_key=api_key,
        model=settings.AI_MODEL,
        timeout_seconds=settings.AI_REQUEST_TIMEOUT_SECONDS,
        max_retries=settings.AI_MAX_RETRIES,
    )
