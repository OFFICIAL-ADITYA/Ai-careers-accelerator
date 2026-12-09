"""Constant-time service-to-service authentication guard (`X-Internal-Token`)."""

from __future__ import annotations

import hmac

from fastapi import Header, Request

from app.core.config import Settings, get_settings
from app.core.exceptions import UnauthorizedServiceError


def _resolve_settings(request: Request) -> Settings:
    settings = getattr(request.app.state, "settings", None)
    return settings if isinstance(settings, Settings) else get_settings()


async def verify_internal_token(
    request: Request,
    x_internal_token: str | None = Header(default=None, alias="X-Internal-Token"),
) -> str:
    """Validate `X-Internal-Token` using constant-time comparison."""
    if not x_internal_token:
        raise UnauthorizedServiceError("Missing X-Internal-Token header")

    expected_token = _resolve_settings(request).PYTHON_SERVICE_TOKEN.get_secret_value()
    if not hmac.compare_digest(x_internal_token.encode("utf-8"), expected_token.encode("utf-8")):
        raise UnauthorizedServiceError("Invalid X-Internal-Token header")

    return x_internal_token
