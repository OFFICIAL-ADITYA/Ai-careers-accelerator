"""Fail-fast environment configuration loader for Python AI microservice."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_PLACEHOLDER_MARKERS = ("replace_with_", "changeme", "dev_only_")


class Settings(BaseSettings):
    """Validated runtime settings for the stateless FastAPI AI/ML service."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    ENVIRONMENT: Literal["development", "test", "staging", "production"] = "development"
    PYTHON_SERVICE_PORT: int = Field(default=8000, ge=1, le=65535)
    PYTHON_SERVICE_TOKEN: SecretStr = Field(..., min_length=32)

    AI_PROVIDER: Literal["gemini", "openai"] = "gemini"
    GEMINI_API_KEY: SecretStr | None = None
    OPENAI_API_KEY: SecretStr | None = None
    AI_MODEL: str = Field(default="gemini-3.5-flash-lite", min_length=1)
    AI_EMBEDDING_MODEL: str = Field(default="all-MiniLM-L6-v2", min_length=1)
    AI_REQUEST_TIMEOUT_SECONDS: int = Field(default=18, ge=1, le=45)
    AI_MAX_RETRIES: int = Field(default=1, ge=0, le=2)

    LOG_LEVEL: Literal["debug", "info", "warning", "error", "critical"] = "info"
    SENTRY_DSN: str = ""

    @model_validator(mode="after")
    def validate_security_and_provider_keys(self) -> "Settings":
        """Enforce non-placeholder tokens and required provider keys in staging/prod."""
        token_value = self.PYTHON_SERVICE_TOKEN.get_secret_value().strip()
        if len(token_value) < 32:
            raise ValueError("PYTHON_SERVICE_TOKEN must be at least 32 characters long")

        if self.ENVIRONMENT in ("staging", "production"):
            lower_token = token_value.lower()
            if any(marker in lower_token for marker in _PLACEHOLDER_MARKERS):
                raise ValueError(
                    f"PYTHON_SERVICE_TOKEN cannot use placeholder values in {self.ENVIRONMENT}"
                )

            if self.AI_PROVIDER == "gemini":
                key = self.GEMINI_API_KEY.get_secret_value().strip() if self.GEMINI_API_KEY else ""
                if not key:
                    raise ValueError(
                        f"GEMINI_API_KEY is required when AI_PROVIDER=gemini in {self.ENVIRONMENT}"
                    )
            elif self.AI_PROVIDER == "openai":
                key = self.OPENAI_API_KEY.get_secret_value().strip() if self.OPENAI_API_KEY else ""
                if not key:
                    raise ValueError(
                        f"OPENAI_API_KEY is required when AI_PROVIDER=openai in {self.ENVIRONMENT}"
                    )

        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached validated Settings instance (fails fast on invalid env)."""
    return Settings()


def load_settings() -> Settings:
    """Uncached settings loader intended for explicit startup validation checks."""
    return Settings()
