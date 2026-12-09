"""Tests for FastAPI foundation, X-Internal-Token security, logging & health endpoint (TASK-019)."""

from __future__ import annotations

import json
import logging

import httpx
import pytest

from app.core.config import Settings
from app.core.logging import JsonFormatter, redact_sensitive_fields
from app.main import create_app

VALID_TOKEN = "a_secure_test_internal_token_with_more_than_32_chars"


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        _env_file=None,
        ENVIRONMENT="test",
        PYTHON_SERVICE_TOKEN=VALID_TOKEN,
        AI_PROVIDER="gemini",
        GEMINI_API_KEY="test_key_placeholder",
    )


@pytest.mark.anyio
async def test_health_and_internal_token_guard(
    monkeypatch: pytest.MonkeyPatch, test_settings: Settings
) -> None:
    """Verify `/internal/v1/health` is public and protected endpoints require `X-Internal-Token`."""
    monkeypatch.setenv("SKIP_MODEL_PRELOAD", "true")
    app = create_app(settings_override=test_settings)

    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            health_res = await client.get(
                "/internal/v1/health",
                headers={"X-Request-Id": "req-phase5-health"},
            )
            assert health_res.status_code == 200
            assert health_res.headers["X-Request-Id"] == "req-phase5-health"
            health_data = health_res.json()
            assert health_data["service"] == "careerpilot-python-ai"
            assert "modelsLoaded" in health_data
            assert set(health_data["modelsLoaded"].keys()) >= {"spacy", "minilm"}

            unauth_res = await client.get("/internal/v1/status")
            assert unauth_res.status_code == 401
            assert unauth_res.json()["error"]["code"] == "UNAUTHORIZED"

            bad_token_res = await client.get(
                "/internal/v1/status",
                headers={"X-Internal-Token": "wrong-token"},
            )
            assert bad_token_res.status_code == 401

            ok_res = await client.get(
                "/internal/v1/status",
                headers={"X-Internal-Token": VALID_TOKEN},
            )
            assert ok_res.status_code == 200
            assert ok_res.json()["service"] == "careerpilot-python-ai"


def test_structured_logger_redacts_secrets_and_pii() -> None:
    """Verify logger JSON formatter and field sanitizer strip secrets and PII."""
    cleaned = redact_sensitive_fields(
        {
            "authorization": "Bearer abc",
            "x-internal-token": "secret-token",
            "password": "myPassword123!",
            "note": "Contact user at aarav.sharma@example.com or +1 555-019-2834",
            "safeMetric": 42,
        }
    )
    assert cleaned["authorization"] == "[REDACTED]"
    assert cleaned["x-internal-token"] == "[REDACTED]"
    assert cleaned["password"] == "[REDACTED]"
    assert "aarav.sharma@example.com" not in cleaned["note"]
    assert "555-019-2834" not in cleaned["note"]
    assert cleaned["safeMetric"] == 42

    formatter = JsonFormatter()
    record = logging.LogRecord(
        name="careerpilot.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="Processing request for user jane.doe@example.com",
        args=(),
        exc_info=None,
    )
    formatted = json.loads(formatter.format(record))
    assert formatted["service"] == "careerpilot-python-ai"
    assert "jane.doe@example.com" not in formatted["message"]


@pytest.mark.anyio
async def test_lifespan_preloads_spacy_and_minilm_models(
    monkeypatch: pytest.MonkeyPatch, test_settings: Settings
) -> None:
    """Verify full startup lifespan loads en_core_web_sm and all-MiniLM-L6-v2 cleanly."""
    monkeypatch.delenv("SKIP_MODEL_PRELOAD", raising=False)
    app = create_app(settings_override=test_settings)

    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            health_res = await client.get("/internal/v1/health")
            assert health_res.status_code == 200
            payload = health_res.json()
            assert payload["status"] == "ok"
            assert payload["modelsLoaded"]["spacy"] is True
            assert payload["modelsLoaded"]["minilm"] is True
