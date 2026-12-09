"""Pydantic v2 contracts for `/internal/v1/skills/gap-analysis`."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class UserSkillInput(BaseModel):
    """Normalized user skill entry passed by Node.js."""

    skillId: str
    canonicalName: str
    slug: str
    provenance: Literal["self_reported", "resume_extracted", "assessment_verified"]
    proficiencyLevel: int = Field(default=2, ge=1, le=5)


class RoleRequirementInput(BaseModel):
    """Target role skill blueprint item passed by Node.js."""

    skillId: str
    canonicalName: str
    slug: str
    importance: Literal["mandatory", "optional"] = "mandatory"
    targetLevel: int = Field(default=3, ge=1, le=5)
    weight: float = Field(default=1.0, gt=0.0, le=5.0)


class SkillGapRequest(BaseModel):
    """Input payload for `/internal/v1/skills/gap-analysis`."""

    roleTitle: str = Field(..., min_length=2)
    roleCategory: str = "software_engineering"
    userSkills: list[UserSkillInput] = Field(default_factory=list)
    roleRequirements: list[RoleRequirementInput] = Field(default_factory=list)


class MatchedSkillItem(BaseModel):
    """Skill present in user profile compared against role target."""

    skillId: str
    canonicalName: str
    slug: str
    provenance: Literal["self_reported", "resume_extracted", "assessment_verified"]
    userLevel: int
    targetLevel: int
    importance: Literal["mandatory", "optional"]
    status: Literal["met", "underdeveloped"]


class MissingSkillGapItem(BaseModel):
    """Prioritized missing/underdeveloped skill item."""

    skillId: str
    canonicalName: str
    slug: str
    importance: Literal["mandatory", "optional"]
    priorityRank: int = Field(..., ge=1)
    userLevel: int = Field(default=0, ge=0, le=5)
    targetLevel: int = Field(..., ge=1, le=5)
    weight: float
    recommendedResources: list[dict[str, str]] = Field(default_factory=list)


class RecommendedProject(BaseModel):
    """Tailored portfolio capstone suggestion addressing prioritized skill gaps."""

    title: str
    description: str
    targetSkills: list[str] = Field(default_factory=list)


class SkillGapResponse(BaseModel):
    """Output contract matching `/internal/v1/skills/gap-analysis`."""

    compatibilityPercent: float = Field(..., ge=0.0, le=100.0)
    matchedSkills: list[MatchedSkillItem] = Field(default_factory=list)
    missingMandatory: list[MissingSkillGapItem] = Field(default_factory=list)
    missingOptional: list[MissingSkillGapItem] = Field(default_factory=list)
    recommendedProjects: list[RecommendedProject] = Field(default_factory=list)
