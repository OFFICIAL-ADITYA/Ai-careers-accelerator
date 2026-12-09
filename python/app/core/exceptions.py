"""Centralized internal service exceptions and FastAPI exception handlers."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.logging import get_logger, get_request_id

logger = get_logger("exceptions")


class ServiceError(Exception):
    """Base domain/infrastructure error returning standardized internal error JSON."""

    def __init__(
        self,
        *,
        status_code: int,
        code: str,
        message: str,
        details: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or []


class UnauthorizedServiceError(ServiceError):
    """Raised when `X-Internal-Token` is absent or invalid."""

    def __init__(self, message: str = "Unauthorized internal request") -> None:
        super().__init__(status_code=401, code="UNAUTHORIZED", message=message)


class ValidationServiceError(ServiceError):
    """Raised when input payload or uploaded document fails semantic validation."""

    def __init__(
        self,
        message: str = "Invalid request payload",
        *,
        code: str = "VALIDATION_ERROR",
        details: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(status_code=400, code=code, message=message, details=details)


class AiUnavailableError(ServiceError):
    """Raised when an upstream LLM provider fails, times out, or produces invalid output."""

    def __init__(
        self,
        message: str = "AI provider is temporarily unavailable",
        *,
        details: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(
            status_code=503,
            code="AI_PROVIDER_UNAVAILABLE",
            message=message,
            details=details,
        )


def _error_payload(
    *,
    code: str,
    message: str,
    details: list[dict[str, Any]] | None = None,
    request_id: str | None = None,
) -> dict[str, Any]:
    return {
        "success": False,
        "error": {
            "code": code,
            "message": message,
            "details": details or [],
        },
        "meta": {
            "requestId": request_id or get_request_id(),
            "timestamp": datetime.now(UTC).isoformat(),
        },
    }


def register_exception_handlers(app: FastAPI) -> None:
    """Attach consistent exception handlers for internal FastAPI endpoints."""

    @app.exception_handler(ServiceError)
    async def handle_service_error(request: Request, exc: ServiceError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None) or get_request_id()
        logger.warning(
            "Service error handled",
            extra={"code": exc.code, "statusCode": exc.status_code, "path": request.url.path},
        )
        headers = {"X-Request-Id": request_id} if request_id else {}
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(
                code=exc.code,
                message=exc.message,
                details=exc.details,
                request_id=request_id,
            ),
            headers=headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None) or get_request_id()
        details = [
            {
                "field": ".".join(str(part) for part in err.get("loc", []) if part != "body"),
                "message": err.get("msg", "Invalid value"),
            }
            for err in exc.errors()
        ]
        headers = {"X-Request-Id": request_id} if request_id else {}
        return JSONResponse(
            status_code=400,
            content=_error_payload(
                code="VALIDATION_ERROR",
                message="Invalid request payload",
                details=details,
                request_id=request_id,
            ),
            headers=headers,
        )

    @app.exception_handler(HTTPException)
    async def handle_http_exception(request: Request, exc: HTTPException) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None) or get_request_id()
        code = "UNAUTHORIZED" if exc.status_code == 401 else f"HTTP_{exc.status_code}"
        headers = {"X-Request-Id": request_id} if request_id else {}
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(
                code=code,
                message=str(exc.detail),
                request_id=request_id,
            ),
            headers=headers,
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, _exc: Exception) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None) or get_request_id()
        logger.exception(
            "Unhandled exception in Python AI service", extra={"path": request.url.path}
        )
        headers = {"X-Request-Id": request_id} if request_id else {}
        return JSONResponse(
            status_code=500,
            content=_error_payload(
                code="INTERNAL_SERVER_ERROR",
                message="Internal AI service error",
                request_id=request_id,
            ),
            headers=headers,
        )
