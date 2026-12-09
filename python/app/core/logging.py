"""Structured JSON logging with X-Request-Id correlation and PII/secret redaction."""

from __future__ import annotations

import contextvars
import json
import logging
import re
from datetime import UTC, datetime
from typing import Any

_REQUEST_ID_CTX: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "request_id", default=None
)

_SENSITIVE_KEYS = frozenset(
    {
        "password",
        "passwordhash",
        "authorization",
        "cookie",
        "xinternaltoken",
        "pythonservicetoken",
        "geminiapikey",
        "openaiapikey",
        "apikey",
        "token",
        "secret",
        "rawtext",
        "filebase64",
        "email",
        "phone",
        "address",
    }
)

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?\d[\d\s().-]{7,}\d)(?!\d)")


def set_request_id(request_id: str | None) -> contextvars.Token[str | None]:
    """Store request ID in the active async context."""
    return _REQUEST_ID_CTX.set(request_id)


def reset_request_id(token: contextvars.Token[str | None]) -> None:
    """Restore previous request ID context token."""
    _REQUEST_ID_CTX.reset(token)


def get_request_id() -> str | None:
    """Return active request ID or None."""
    return _REQUEST_ID_CTX.get()


def redact_text(value: str) -> str:
    """Scrub inline email addresses and phone numbers from unstructured strings."""
    cleaned = _EMAIL_RE.sub("[REDACTED_EMAIL]", value)
    return _PHONE_RE.sub("[REDACTED_PHONE]", cleaned)


def redact_sensitive_fields(payload: Any) -> Any:
    """Recursively redact sensitive keys and PII patterns from structured log extras."""
    if isinstance(payload, dict):
        sanitized: dict[str, Any] = {}
        for key, val in payload.items():
            normalized = re.sub(r"[-_]", "", str(key).lower())
            if normalized in _SENSITIVE_KEYS:
                sanitized[key] = "[REDACTED]"
            else:
                sanitized[key] = redact_sensitive_fields(val)
        return sanitized
    if isinstance(payload, list):
        return [redact_sensitive_fields(item) for item in payload]
    if isinstance(payload, str):
        return redact_text(payload)
    return payload


class JsonFormatter(logging.Formatter):
    """Formats log records as single-line JSON with requestId and PII redaction."""

    _RESERVED_ATTRS = frozenset(logging.LogRecord("", 0, "", 0, "", (), None).__dict__.keys()) | {
        "message",
        "asctime",
    }

    def format(self, record: logging.LogRecord) -> str:
        log_entry: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname.lower(),
            "service": "careerpilot-python-ai",
            "logger": record.name,
            "requestId": get_request_id(),
            "message": redact_text(record.getMessage()),
        }

        extras = {
            k: v
            for k, v in record.__dict__.items()
            if k not in self._RESERVED_ATTRS and v is not None
        }
        if extras:
            log_entry["context"] = redact_sensitive_fields(extras)

        if record.exc_info:
            log_entry["exception"] = self.formatException(record.exc_info)

        return json.dumps(log_entry, default=str)


def configure_logging(level: str = "info") -> logging.Logger:
    """Configure root and service loggers to emit structured redacted JSON."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())

    service_logger = logging.getLogger("careerpilot")
    service_logger.handlers.clear()
    service_logger.addHandler(handler)
    service_logger.setLevel(numeric_level)
    service_logger.propagate = False
    return service_logger


def get_logger(name: str = "careerpilot") -> logging.Logger:
    """Return a child logger under the careerpilot structured JSON logger."""
    root = logging.getLogger("careerpilot")
    if not root.handlers:
        configure_logging("info")
    return logging.getLogger(f"careerpilot.{name}") if name != "careerpilot" else root
