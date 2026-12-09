"""Pydantic v2 contracts for `/internal/v1/resume/parse` and `/internal/v1/resume/analyze`."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.common import TokenUsage
from app.services.nlp.skill_extractor import SkillMatch
from app.services.parsers.base import ParsedResume


class ResumeParseRequest(BaseModel):
    """Input payload sent by Node.js containing base64 resume bytes."""

    fileBase64: str = Field(..., min_length=4)
    mimeType: str = Field(..., min_length=3)


class CanonicalSkillInput(BaseModel):
    """Optional canonical skill record synchronized from MongoDB."""

    canonicalName: str
    slug: str
    aliases: list[str] = Field(default_factory=list)
    category: str = "other"


class ResumeAnalyzeRequest(BaseModel):
    """Input payload for deterministic ATS scoring + guarded bullet suggestions."""

    parsedResume: ParsedResume
    jobDescription: str | None = Field(default=None, max_length=15000)
    targetRoleTitle: str | None = None
    targetRoleSkills: list[str] = Field(default_factory=list)
    canonicalSkills: list[CanonicalSkillInput] = Field(default_factory=list)
    enableLlmSuggestions: bool = True


class DimensionScore(BaseModel):
    """Weighted scoring pillar on a 0-100 scale."""

    score: int = Field(..., ge=0, le=100)
    weight: float = Field(..., ge=0.0, le=1.0)


class ScoreBreakdown(BaseModel):
    """Exact 30 / 25 / 20 / 15 / 10 ATS scoring weights."""

    keywordRelevance: DimensionScore
    skillsCompatibility: DimensionScore
    formattingParseability: DimensionScore
    experienceRelevance: DimensionScore
    sectionCompleteness: DimensionScore


class FormattingIssue(BaseModel):
    """Parseability or formatting diagnostic emitted deterministically."""

    severity: Literal["high", "medium", "low"]
    code: str
    message: str


class BulletSuggestion(BaseModel):
    """Actionable rewrite suggestion for a weak or unquantified bullet point."""

    originalSnippet: str
    issue: str
    improvedSuggestion: str


class LlmBulletSuggestionList(BaseModel):
    """Structured schema expected from LLM bullet coaching calls."""

    suggestions: list[BulletSuggestion] = Field(default_factory=list)


class ResumeAnalyzeResponse(BaseModel):
    """Output contract matching `/internal/v1/resume/analyze`."""

    analysisMode: Literal["general_quality", "job_specific"]
    disclaimer: str = (
        "Estimated ATS compatibility score for preparation only; employer systems vary."
    )
    estimatedAtsScore: int = Field(..., ge=0, le=100)
    scoreBreakdown: ScoreBreakdown
    extractedSkills: list[SkillMatch] = Field(default_factory=list)
    matchedKeywords: list[str] = Field(default_factory=list)
    missingKeywords: list[str] = Field(default_factory=list)
    formattingIssues: list[FormattingIssue] = Field(default_factory=list)
    bulletSuggestions: list[BulletSuggestion] = Field(default_factory=list)
    injectionDetected: bool = False
    tokenUsage: TokenUsage = Field(default_factory=TokenUsage)
    extraMeta: dict[str, Any] = Field(default_factory=dict)
