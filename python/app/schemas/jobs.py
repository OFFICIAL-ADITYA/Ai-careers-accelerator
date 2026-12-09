"""Pydantic v2 contracts for `/internal/v1/jobs/match`."""

from __future__ import annotations

from pydantic import BaseModel, Field


class CandidateJobInput(BaseModel):
    """Compact active job summary sent by Node.js for ranking."""

    jobId: str
    title: str
    description: str = ""
    requiredSkills: list[str] = Field(default_factory=list)
    targetRoles: list[str] = Field(default_factory=list)
    experienceLevel: str = "fresher"


class JobMatchRequest(BaseModel):
    """Input payload for hybrid content + semantic job matching."""

    userProfileSummary: str = ""
    userSkills: list[str] = Field(default_factory=list)
    targetRoleTitle: str | None = None
    experienceLevel: str = "fresher"
    candidateJobs: list[CandidateJobInput] = Field(default_factory=list)


class JobMatchResultItem(BaseModel):
    """Ranked job compatibility breakdown."""

    jobId: str
    compatibilityScore: int = Field(..., ge=0, le=100)
    matchedSkills: list[str] = Field(default_factory=list)
    missingSkills: list[str] = Field(default_factory=list)
    skillOverlapPercent: float = Field(default=0.0, ge=0.0, le=100.0)
    semanticSimilarity: float = Field(default=0.0, ge=0.0, le=1.0)


class JobMatchResponse(BaseModel):
    """Output contract matching `/internal/v1/jobs/match`."""

    matches: list[JobMatchResultItem] = Field(default_factory=list)
