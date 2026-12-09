"""Pydantic v2 contracts for `/internal/v1/assessments/generate` and `/evaluate`."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import TokenUsage

DifficultyTier = Literal["beginner", "intermediate", "advanced"]


class AssessmentGenerateRequest(BaseModel):
    """Input payload for generating candidate MCQ drafts for admin review."""

    topic: str = Field(..., min_length=2, max_length=120)
    difficulty: DifficultyTier = "intermediate"
    count: int = Field(default=5, ge=1, le=20)


class DraftQuestionInput(BaseModel):
    """Unvalidated question draft payload for structural verification."""

    prompt: str = ""
    topic: str = ""
    difficultyTier: DifficultyTier = "intermediate"
    options: list[str] = Field(default_factory=list)
    correctOptionIndex: int = -1
    explanation: str = ""


class ValidatedAssessmentQuestion(BaseModel):
    """Structurally verified MCQ item ready for admin review."""

    prompt: str = Field(..., min_length=10)
    topic: str = Field(..., min_length=2)
    difficultyTier: DifficultyTier
    options: list[str] = Field(..., min_length=4, max_length=4)
    correctOptionIndex: int = Field(..., ge=0, le=3)
    explanation: str = Field(..., min_length=10)


class DraftValidationFlag(BaseModel):
    """Diagnostic describing why an AI-drafted question was rejected."""

    index: int
    reason: str


class AssessmentGenerateResponse(BaseModel):
    """Output contract matching `/internal/v1/assessments/generate`."""

    draftQuestions: list[ValidatedAssessmentQuestion] = Field(default_factory=list)
    rejectedCount: int = 0
    validationFlags: list[DraftValidationFlag] = Field(default_factory=list)
    tokenUsage: TokenUsage = Field(default_factory=TokenUsage)


class QuestionWithKeyInput(BaseModel):
    """Authoritative answer-key record provided solely by Node.js server storage."""

    questionId: str
    topic: str
    correctOptionIndex: int = Field(..., ge=0, le=3)
    explanation: str = ""


class UserAnswerInput(BaseModel):
    """Submitted user option index for a served question."""

    questionId: str
    selectedOptionIndex: int | None = Field(default=None, ge=0, le=3)


class AssessmentEvaluateRequest(BaseModel):
    """Input payload for 100% deterministic MCQ grading."""

    questionsWithKeys: list[QuestionWithKeyInput] = Field(..., min_length=1)
    userAnswers: list[UserAnswerInput] = Field(default_factory=list)


class GradedAnswerItem(BaseModel):
    """Per-question grading result returned post-submit."""

    questionId: str
    topic: str
    selectedOptionIndex: int | None
    correctOptionIndex: int
    isCorrect: bool
    explanation: str


class WeakTopicItem(BaseModel):
    """Topic scoring below 60% accuracy flagged for targeted roadmap focus."""

    topic: str
    accuracyPercent: float = Field(..., ge=0.0, le=100.0)
    correctCount: int = 0
    totalQuestions: int = 0


class AssessmentEvaluateResponse(BaseModel):
    """Output contract matching `/internal/v1/assessments/evaluate`."""

    scorePercent: float = Field(..., ge=0.0, le=100.0)
    correctCount: int = 0
    totalQuestions: int = 0
    gradedAnswers: list[GradedAnswerItem] = Field(default_factory=list)
    weakTopics: list[WeakTopicItem] = Field(default_factory=list)
