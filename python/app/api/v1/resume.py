"""Internal FastAPI routes for resume parsing and deterministic ATS analysis."""

from __future__ import annotations

import base64
import binascii

from fastapi import APIRouter, Depends, Request

from app.core.exceptions import ValidationServiceError
from app.core.security import verify_internal_token
from app.schemas.resume import (
    ResumeAnalyzeRequest,
    ResumeAnalyzeResponse,
    ResumeParseRequest,
)
from app.services.nlp.embeddings import EmbeddingEngine
from app.services.nlp.skill_extractor import SkillExtractor
from app.services.parsers.base import ParsedResume, parse_resume_bytes
from app.services.scoring.ats_scorer import analyze_resume

router = APIRouter(prefix="/resume", tags=["resume"], dependencies=[Depends(verify_internal_token)])

MAX_DECODED_BYTES = 5 * 1024 * 1024


@router.post("/parse", response_model=ParsedResume)
async def parse_resume_endpoint(payload: ResumeParseRequest) -> ParsedResume:
    """Parse base64 PDF or DOCX resume bytes into sections, flags, and layout metrics."""
    try:
        raw_bytes = base64.b64decode(payload.fileBase64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValidationServiceError("Invalid base64 resume payload") from exc

    if len(raw_bytes) > MAX_DECODED_BYTES:
        raise ValidationServiceError("Decoded resume file exceeds 5 MB limit")

    return parse_resume_bytes(raw_bytes, payload.mimeType)


@router.post("/analyze", response_model=ResumeAnalyzeResponse)
async def analyze_resume_endpoint(
    payload: ResumeAnalyzeRequest, request: Request
) -> ResumeAnalyzeResponse:
    """Compute weighted deterministic ATS score breakdown and guarded bullet suggestions."""
    skill_extractor = getattr(request.app.state, "skill_extractor", None) or SkillExtractor()
    embedding_engine = getattr(request.app.state, "embedding_engine", None) or EmbeddingEngine()
    llm_provider = getattr(request.app.state, "llm_provider", None)

    return await analyze_resume(
        payload,
        skill_extractor=skill_extractor,
        embedding_engine=embedding_engine,
        llm_provider=llm_provider,
    )
