"""Tests for Python fail-fast environment configuration (TASK-003)."""

import os
import subprocess
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.core.config import Settings

VALID_TOKEN = "a_secure_test_internal_token_with_more_than_32_chars"


def test_settings_accepts_valid_development_env() -> None:
    """Verify valid development configuration initializes cleanly."""
    settings = Settings(
        _env_file=None,
        ENVIRONMENT="development",
        PYTHON_SERVICE_TOKEN=VALID_TOKEN,
    )
    assert settings.PYTHON_SERVICE_PORT == 8000
    assert settings.AI_PROVIDER == "gemini"
    assert settings.PYTHON_SERVICE_TOKEN.get_secret_value() == VALID_TOKEN


def test_settings_rejects_missing_or_short_internal_token() -> None:
    """Verify missing or short PYTHON_SERVICE_TOKEN triggers ValidationError."""
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ENVIRONMENT="development")

    with pytest.raises(ValidationError):
        Settings(_env_file=None, ENVIRONMENT="development", PYTHON_SERVICE_TOKEN="short_token")


def test_settings_rejects_placeholder_and_missing_ai_key_in_production() -> None:
    """Verify production rejects placeholder internal token and missing LLM key."""
    with pytest.raises(ValidationError, match="placeholder"):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            PYTHON_SERVICE_TOKEN="dev_only_replace_with_min_32_char_internal_token",
            GEMINI_API_KEY="real_key_value",
        )

    with pytest.raises(ValidationError, match="GEMINI_API_KEY"):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            AI_PROVIDER="gemini",
            PYTHON_SERVICE_TOKEN=VALID_TOKEN,
        )


def test_python_subprocess_crashes_on_missing_token(tmp_path: Path) -> None:
    """Verify real subprocess startup fails fast with non-zero exit when token is absent."""
    env = os.environ.copy()
    env.pop("PYTHON_SERVICE_TOKEN", None)
    env["ENVIRONMENT"] = "test"
    env["PYTHONPATH"] = str(Path(__file__).resolve().parents[1])
    result = subprocess.run(
        [sys.executable, "-c", "from app.core.config import load_settings; load_settings()"],
        cwd=str(tmp_path),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode != 0
    assert "PYTHON_SERVICE_TOKEN" in result.stderr
