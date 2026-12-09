"""Pydantic v2 contracts for `/internal/v1/interviews/generate` and `/evaluate`."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import TokenUsage

InterviewType = Literal[
    "technical",
    "hr",
    "behavioral",
    "resume_based",
    "jd_based",
    "company_practice",
]
InterviewDifficulty = Literal["easy", "medium", "hard"]


class InterviewGenerateRequest(BaseModel):
    """Input payload for generating structured mock interview questions."""

    role: str = Field(..., min_length=2, max_length=120)
    type: InterviewType = "technical"
    difficulty: InterviewDifficulty = "medium"
    experienceLevel: str = "fresher"
    count: int = Field(default=5, ge=3, le=15)
    resumeSummary: str | None = Field(default=None, max_length=4000)
    jdText: str | None = Field(default=None, max_length=8000)
    companyName: str | None = Field(default=None, max_length=100)


class GeneratedQuestionItem(BaseModel):
    """Single generated interview prompt with evaluation focus."""

    orderIndex: int = Field(..., ge=1)
    prompt: str = Field(..., min_length=10)
    rubricFocus: str = Field(..., min_length=3)


class LlmGeneratedQuestions(BaseModel):
    """Structured JSON wrapper expected from LLM generation."""

    questions: list[GeneratedQuestionItem] = Field(..., min_length=1)


class InterviewGenerateResponse(BaseModel):
    """Output contract matching `/internal/v1/interviews/generate`."""

    questions: list[GeneratedQuestionItem]
    companyPracticeNotice: str | None = None
    tokenUsage: TokenUsage = Field(default_factory=TokenUsage)


class InterviewEvaluateRequest(BaseModel):
    """Input payload for evaluating a user's answer against the 6-dimension rubric."""

    question: str = Field(..., min_length=5, max_length=2000)
    answerText: str = Field(..., min_length=1, max_length=8000)
    role: str = Field(..., min_length=2, max_length=120)
    difficulty: InterviewDifficulty = "medium"
    interviewType: str = "technical"
    rubricFocus: str | None = None


class RubricScores(BaseModel):
    """Strict 0-10 bounds across all 6 evaluation dimensions."""

    technicalCorrectness: float = Field(..., ge=0.0, le=10.0)
    relevance: float = Field(..., ge=0.0, le=10.0)
    completeness: float = Field(..., ge=0.0, le=10.0)
    clarity: float = Field(..., ge=0.0, le=10.0)
    problemSolving: float = Field(..., ge=0.0, le=10.0)
    communication: float = Field(..., ge=0.0, le=10.0)


class LlmEvaluationOutput(BaseModel):
    """Structured JSON output schema validated after LLM rubric grading."""

    rubricScores: RubricScores
    feedback: str = Field(..., min_length=10)
    suggestedAnswer: str = Field(..., min_length=10)
    followUpQuestion: str | None = None


class InterviewEvaluateResponse(BaseModel):
    """Output contract matching `/internal/v1/interviews/evaluate`."""

    rubricScores: RubricScores
    questionScore: int = Field(..., ge=0, le=100)
    feedback: str
    suggestedAnswer: str
    followUpQuestion: str | None = None
    injectionDetected: bool = False
    tokenUsage: TokenUsage = Field(default_factory=TokenUsage)
