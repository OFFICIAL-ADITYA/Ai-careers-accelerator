"""Deterministic assessment grader and structural validator for AI-drafted MCQs."""

from __future__ import annotations

from collections import defaultdict

from pydantic import BaseModel

from app.core.logging import get_logger
from app.schemas.assessments import (
    AssessmentEvaluateRequest,
    AssessmentEvaluateResponse,
    AssessmentGenerateRequest,
    AssessmentGenerateResponse,
    DraftQuestionInput,
    DraftValidationFlag,
    GradedAnswerItem,
    ValidatedAssessmentQuestion,
    WeakTopicItem,
)
from app.schemas.common import TokenUsage
from app.services.llm.base import LLMProvider
from app.services.llm.guardrails import wrap_untrusted_text
from app.services.llm.prompts import load_prompt

logger = get_logger("assessment_engine")


def validate_draft_questions(
    drafts: list[DraftQuestionInput],
) -> tuple[list[ValidatedAssessmentQuestion], list[DraftValidationFlag]]:
    """Verify structural integrity (4 distinct non-empty options, valid key, explanation)."""
    valid: list[ValidatedAssessmentQuestion] = []
    flags: list[DraftValidationFlag] = []

    for idx, item in enumerate(drafts):
        prompt_clean = item.prompt.strip()
        explanation_clean = item.explanation.strip()
        topic_clean = item.topic.strip()
        options_clean = [
            opt.strip() for opt in item.options if isinstance(opt, str) and opt.strip()
        ]

        if len(prompt_clean) < 10:
            flags.append(DraftValidationFlag(index=idx, reason="Prompt is too short or empty"))
            continue
        if not topic_clean:
            flags.append(DraftValidationFlag(index=idx, reason="Topic is required"))
            continue
        if len(options_clean) != 4:
            flags.append(
                DraftValidationFlag(index=idx, reason="Exactly 4 non-empty options are required")
            )
            continue
        normalized_opts = {opt.lower() for opt in options_clean}
        if len(normalized_opts) != 4:
            flags.append(DraftValidationFlag(index=idx, reason="Duplicate answer options detected"))
            continue
        if item.correctOptionIndex < 0 or item.correctOptionIndex > 3:
            flags.append(
                DraftValidationFlag(index=idx, reason="correctOptionIndex must be between 0 and 3")
            )
            continue
        if len(explanation_clean) < 10:
            flags.append(
                DraftValidationFlag(index=idx, reason="Explanation must be at least 10 characters")
            )
            continue

        valid.append(
            ValidatedAssessmentQuestion(
                prompt=prompt_clean,
                topic=topic_clean,
                difficultyTier=item.difficultyTier,
                options=options_clean,
                correctOptionIndex=item.correctOptionIndex,
                explanation=explanation_clean,
            )
        )

    return valid, flags


class _LlmDraftBatch(BaseModel):
    draftQuestions: list[DraftQuestionInput] = []


def _has_configured_llm(llm_provider: LLMProvider | None) -> bool:
    if llm_provider is None:
        return False
    api_key = getattr(llm_provider, "_api_key", "")
    client = getattr(llm_provider, "_client", None)
    return bool(client is not None or (isinstance(api_key, str) and api_key.strip()))


async def generate_assessment_drafts(
    payload: AssessmentGenerateRequest,
    *,
    llm_provider: LLMProvider | None = None,
) -> AssessmentGenerateResponse:
    """Draft MCQ candidates and run strict structural validation prior to admin publishing."""
    token_usage = TokenUsage()
    raw_drafts: list[DraftQuestionInput] = []

    if _has_configured_llm(llm_provider):
        try:
            assert llm_provider is not None
            prompt = (
                f"Generate {payload.count} multiple-choice questions.\n"
                f"Topic: {wrap_untrusted_text(payload.topic, label='topic')}\n"
                f"Difficulty tier: {payload.difficulty}\n"
                "Requirements: 4 distinct non-empty options, single correctOptionIndex (0-3), "
                "and concise explanation."
            )
            llm_res = await llm_provider.generate_structured(
                system_prompt=load_prompt("resume_suggestions").replace(
                    "resume improvement coach", "technical assessment question author"
                ),
                user_prompt=prompt,
                schema=_LlmDraftBatch,
                temperature=0.2,
            )
            raw_drafts = llm_res.data.draftQuestions
            token_usage = llm_res.usage
        except Exception as exc:
            logger.warning(
                "Falling back to deterministic assessment draft templates after LLM failure",
                extra={"errorType": type(exc).__name__},
            )

    if not raw_drafts:
        for idx in range(payload.count):
            raw_drafts.append(
                DraftQuestionInput(
                    prompt=(
                        f"[{payload.difficulty.title()}] Which practice best validates reliability "
                        f"for {payload.topic} (Scenario #{idx + 1})?"
                    ),
                    topic=payload.topic,
                    difficultyTier=payload.difficulty,
                    options=[
                        f"Skip automated verification and deploy {payload.topic} directly",
                        f"Add deterministic unit/integration checks for {payload.topic}",
                        "Store secrets and validation keys directly in client-side bundles",
                        "Disable structured logging and error boundaries in production",
                    ],
                    correctOptionIndex=1,
                    explanation=(
                        f"Deterministic validation and automated tests prevent regressions "
                        f"in {payload.topic}."
                    ),
                )
            )

    valid, flags = validate_draft_questions(raw_drafts)
    return AssessmentGenerateResponse(
        draftQuestions=valid[: payload.count],
        rejectedCount=len(flags),
        validationFlags=flags,
        tokenUsage=token_usage,
    )


def evaluate_assessment(payload: AssessmentEvaluateRequest) -> AssessmentEvaluateResponse:
    """Grade MCQ submissions 100% deterministically against server answer keys."""
    answers_by_qid = {ans.questionId: ans.selectedOptionIndex for ans in payload.userAnswers}

    graded: list[GradedAnswerItem] = []
    topic_totals: dict[str, int] = defaultdict(int)
    topic_correct: dict[str, int] = defaultdict(int)

    correct_count = 0
    for q in payload.questionsWithKeys:
        selected = answers_by_qid.get(q.questionId)
        is_correct = selected is not None and selected == q.correctOptionIndex
        if is_correct:
            correct_count += 1
        topic_totals[q.topic] += 1
        if is_correct:
            topic_correct[q.topic] += 1

        graded.append(
            GradedAnswerItem(
                questionId=q.questionId,
                topic=q.topic,
                selectedOptionIndex=selected,
                correctOptionIndex=q.correctOptionIndex,
                isCorrect=is_correct,
                explanation=q.explanation,
            )
        )

    total_questions = len(payload.questionsWithKeys)
    score_percent = (
        round((correct_count / total_questions) * 100.0, 1) if total_questions > 0 else 0.0
    )

    weak_topics: list[WeakTopicItem] = []
    for topic_name, count in topic_totals.items():
        c_count = topic_correct[topic_name]
        accuracy = round((c_count / count) * 100.0, 1)
        if accuracy < 60.0:
            weak_topics.append(
                WeakTopicItem(
                    topic=topic_name,
                    accuracyPercent=accuracy,
                    correctCount=c_count,
                    totalQuestions=count,
                )
            )

    weak_topics.sort(key=lambda item: (item.accuracyPercent, item.topic))
    return AssessmentEvaluateResponse(
        scorePercent=score_percent,
        correctCount=correct_count,
        totalQuestions=total_questions,
        gradedAnswers=graded,
        weakTopics=weak_topics,
    )
