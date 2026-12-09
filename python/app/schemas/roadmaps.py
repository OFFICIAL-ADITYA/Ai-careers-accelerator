"""Pydantic v2 contracts for `/internal/v1/roadmaps/generate`."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import TokenUsage

RoadmapDuration = Literal[30, 60, 90]
TaskType = Literal["study", "practice", "project", "assessment"]


class RoadmapGenerateRequest(BaseModel):
    """Input payload sent by Node.js to generate a personalized 30/60/90-day roadmap."""

    targetRole: str = Field(..., min_length=2, max_length=120)
    durationDays: RoadmapDuration = 30
    weeklyHours: int = Field(default=10, ge=1, le=80)
    gaps: list[str] = Field(default_factory=list)
    weakTopics: list[str] = Field(default_factory=list)


class RoadmapResource(BaseModel):
    """Safe learning reference constrained to approved docs URLs or search-query labels."""

    title: str
    provider: str = "Search Topic"
    searchQueryOrVerifiedUrl: str


class RoadmapMilestone(BaseModel):
    """Weekly curriculum milestone with focus skills, project brief, and safe resources."""

    weekNumber: int = Field(..., ge=1)
    title: str
    focusSkills: list[str] = Field(default_factory=list)
    projectBrief: str
    resources: list[RoadmapResource] = Field(default_factory=list)


class RoadmapDailyTask(BaseModel):
    """Single actionable day-level roadmap task tracked in `roadmap_progress`."""

    weekNumber: int = Field(..., ge=1)
    dayNumber: int = Field(..., ge=1)
    taskTitle: str
    taskType: TaskType = "study"


class LlmRoadmapDraft(BaseModel):
    """Structured LLM payload validated before resource URL sanitization."""

    milestones: list[RoadmapMilestone] = Field(default_factory=list)
    dailyTasks: list[RoadmapDailyTask] = Field(default_factory=list)


class RoadmapGenerateResponse(BaseModel):
    """Output contract matching `/internal/v1/roadmaps/generate`."""

    durationDays: RoadmapDuration
    milestones: list[RoadmapMilestone]
    dailyTasks: list[RoadmapDailyTask]
    tokenUsage: TokenUsage = Field(default_factory=TokenUsage)
