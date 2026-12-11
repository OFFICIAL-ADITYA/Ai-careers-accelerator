"""Google Gemini implementation of `LLMProvider` using `google-genai` structured JSON mode."""

from __future__ import annotations

from typing import Any, TypeVar

from pydantic import BaseModel

from app.core.exceptions import AiUnavailableError
from app.services.llm.base import LLMProvider

T = TypeVar("T", bound=BaseModel)


class GeminiProvider(LLMProvider):
    """Gemini API adapter with structured JSON schema output and token metering."""

    provider_name = "gemini"

    def __init__(
        self,
        *,
        api_key: str,
        model: str = "gemini-3.5-flash-lite",
        timeout_seconds: int = 18,
        max_retries: int = 1,
        client: Any = None,
    ) -> None:
        super().__init__(model=model, timeout_seconds=timeout_seconds, max_retries=max_retries)
        self._api_key = api_key
        self._client = client

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        if not self._api_key.strip():
            raise AiUnavailableError("GEMINI_API_KEY is not configured")
        from google import genai

        self._client = genai.Client(api_key=self._api_key)
        return self._client

    async def _complete_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        schema: type[T],
        temperature: float,
    ) -> tuple[str, int, int]:
        from google.genai import types

        client = self._get_client()
        config = types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=temperature,
            response_mime_type="application/json",
            response_schema=schema,
        )
        response = await client.aio.models.generate_content(
            model=self.model,
            contents=user_prompt,
            config=config,
        )
        raw_text = response.text or ""
        usage_meta = getattr(response, "usage_metadata", None)
        prompt_tokens = int(getattr(usage_meta, "prompt_token_count", 0) or 0)
        completion_tokens = int(getattr(usage_meta, "candidates_token_count", 0) or 0)
        return raw_text, prompt_tokens, completion_tokens
