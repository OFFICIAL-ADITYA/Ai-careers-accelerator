"""Abstract DocumentParser interface, shared section/contact extractors, and parser schemas."""

from __future__ import annotations

import re
from abc import ABC, abstractmethod

from pydantic import BaseModel, Field

from app.core.exceptions import ValidationServiceError

PDF_MIME_TYPES = frozenset({"application/pdf"})
DOCX_MIME_TYPES = frozenset(
    {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/docx",
    }
)

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?\d[\d\s().-]{7,}\d)(?!\d)")
_LINKEDIN_RE = re.compile(r"linkedin\.com/in/|linkedin\.com/", re.IGNORECASE)
_GITHUB_RE = re.compile(r"github\.com/", re.IGNORECASE)
_BULLET_LINE_RE = re.compile(r"^\s*(?:[-*•●◦▪]|\d+\.)\s+\S+")

_SECTION_ALIASES: dict[str, tuple[str, ...]] = {
    "summary": (
        "summary",
        "professional summary",
        "career summary",
        "profile",
        "objective",
        "about me",
    ),
    "skills": (
        "skills",
        "technical skills",
        "core competencies",
        "technologies",
        "tech stack",
        "skills & tools",
    ),
    "experience": (
        "experience",
        "work experience",
        "professional experience",
        "employment",
        "employment history",
        "internships",
    ),
    "projects": (
        "projects",
        "key projects",
        "academic projects",
        "personal projects",
        "selected projects",
    ),
    "education": (
        "education",
        "academic background",
        "qualifications",
        "academic qualifications",
    ),
    "certifications": (
        "certifications",
        "certificates",
        "licenses",
        "awards",
        "achievements",
    ),
}

RECOMMENDED_SECTIONS = ("summary", "skills", "experience", "projects", "education")


class ParsedContactFlags(BaseModel):
    """Boolean presence flags for contact metadata (avoids leaking raw PII unnecessarily)."""

    hasEmail: bool = False
    hasPhone: bool = False
    hasLinkedin: bool = False
    hasGithub: bool = False


class LayoutMetrics(BaseModel):
    """Deterministic document structure and ATS parseability diagnostics."""

    pageCount: int = Field(default=1, ge=1)
    isMultiColumn: bool = False
    isImageOnly: bool = False
    textLength: int = Field(default=0, ge=0)
    wordCount: int = Field(default=0, ge=0)
    bulletCount: int = Field(default=0, ge=0)
    avgCharsPerPage: float = Field(default=0.0, ge=0.0)
    tableCount: int = Field(default=0, ge=0)
    readabilityWarnings: list[str] = Field(default_factory=list)


class ParsedSections(BaseModel):
    """Normalized resume section content and completeness metadata."""

    summary: str = ""
    skills: str = ""
    experience: str = ""
    projects: str = ""
    education: str = ""
    certifications: str = ""
    other: str = ""
    detectedHeaders: list[str] = Field(default_factory=list)
    missingRecommendedSections: list[str] = Field(default_factory=list)


class ParsedResume(BaseModel):
    """Output contract matching `/internal/v1/resume/parse`."""

    rawText: str
    mimeType: str
    sections: ParsedSections
    contactFlags: ParsedContactFlags
    layoutMetrics: LayoutMetrics


def detect_contact_flags(raw_text: str) -> ParsedContactFlags:
    """Detect presence of standard contact fields without persisting raw PII."""
    return ParsedContactFlags(
        hasEmail=bool(_EMAIL_RE.search(raw_text)),
        hasPhone=bool(_PHONE_RE.search(raw_text)),
        hasLinkedin=bool(_LINKEDIN_RE.search(raw_text)),
        hasGithub=bool(_GITHUB_RE.search(raw_text)),
    )


def count_bullets(raw_text: str) -> int:
    """Count bulleted or numbered list items across extracted resume lines."""
    return sum(1 for line in raw_text.splitlines() if _BULLET_LINE_RE.match(line))


def _match_section_header(line: str) -> str | None:
    cleaned = re.sub(r"[:|\-–—]+$", "", line).strip().lower()
    if not cleaned or len(cleaned) > 48 or len(cleaned.split()) > 5:
        return None
    for canonical_section, aliases in _SECTION_ALIASES.items():
        if cleaned in aliases:
            return canonical_section
    return None


def extract_sections(raw_text: str) -> ParsedSections:
    """Split raw resume text deterministically into canonical sections."""
    buckets: dict[str, list[str]] = {
        "summary": [],
        "skills": [],
        "experience": [],
        "projects": [],
        "education": [],
        "certifications": [],
        "other": [],
    }
    detected_headers: list[str] = []
    current_section = "other"

    for line in raw_text.splitlines():
        matched = _match_section_header(line)
        if matched is not None:
            current_section = matched
            if matched not in detected_headers:
                detected_headers.append(matched)
            continue
        buckets[current_section].append(line)

    assembled = {k: "\n".join(v).strip() for k, v in buckets.items()}
    missing = [sec for sec in RECOMMENDED_SECTIONS if not assembled[sec]]

    return ParsedSections(
        summary=assembled["summary"],
        skills=assembled["skills"],
        experience=assembled["experience"],
        projects=assembled["projects"],
        education=assembled["education"],
        certifications=assembled["certifications"],
        other=assembled["other"],
        detectedHeaders=detected_headers,
        missingRecommendedSections=missing,
    )


class DocumentParser(ABC):
    """Interface for deterministic resume document parsers."""

    @abstractmethod
    def parse(self, data: bytes) -> ParsedResume:
        """Parse raw document bytes into structured sections and layout diagnostics."""


def parse_resume_bytes(data: bytes, mime_type: str) -> ParsedResume:
    """Route resume bytes to the matching deterministic parser by validated MIME type."""
    normalized_mime = mime_type.strip().lower()
    if normalized_mime in PDF_MIME_TYPES:
        from app.services.parsers.pdf_parser import PdfDocumentParser

        return PdfDocumentParser().parse(data)
    if normalized_mime in DOCX_MIME_TYPES:
        from app.services.parsers.docx_parser import DocxDocumentParser

        return DocxDocumentParser().parse(data)

    raise ValidationServiceError(
        f"Unsupported resume MIME type: {mime_type}",
        code="INVALID_FILE_TYPE",
    )
