"""AI mock interview question generator and 6-dimension rubric evaluator."""

from __future__ import annotations

import re

from app.core.logging import get_logger
from app.schemas.common import TokenUsage
from app.schemas.interviews import (
    GeneratedQuestionItem,
    InterviewEvaluateRequest,
    InterviewEvaluateResponse,
    InterviewGenerateRequest,
    InterviewGenerateResponse,
    LlmEvaluationOutput,
    LlmGeneratedQuestions,
    RubricScores,
)
from app.services.llm.base import LLMProvider
from app.services.llm.guardrails import detect_injection_attempts, wrap_untrusted_text
from app.services.llm.prompts import load_prompt

logger = get_logger("interview_engine")

_DEPTH_KEYWORDS = frozenset(
    {
        "architecture",
        "async",
        "benchmark",
        "cache",
        "complexity",
        "database",
        "error",
        "index",
        "latency",
        "metric",
        "monitoring",
        "queue",
        "scale",
        "security",
        "test",
        "timeout",
        "token",
        "trade-off",
        "tradeoff",
        "validation",
        "result",
        "impact",
        "situation",
        "action",
    }
)


def _has_configured_llm(llm_provider: LLMProvider | None) -> bool:
    if llm_provider is None:
        return False
    api_key = getattr(llm_provider, "_api_key", "")
    client = getattr(llm_provider, "_client", None)
    return bool(client is not None or (isinstance(api_key, str) and api_key.strip()))


def _build_fallback_questions(payload: InterviewGenerateRequest) -> list[GeneratedQuestionItem]:
    role = payload.role.strip()
    bank_by_type: dict[str, list[tuple[str, str]]] = {
        "technical": [
            (
                f"For a {role} role, how do you design validation, errors, and logging?",
                "API reliability and defensive error handling",
            ),
            (
                f"How do you debug a slow database query or latency spike in a {role} system?",
                "Root-cause diagnostics and indexing/caching trade-offs",
            ),
            (
                f"How do you decide between sync requests and async workers in {role} apps?",
                "Concurrency, timeouts, and failure recovery",
            ),
            (
                f"Which security risks do you prioritize preventing in {role} services?",
                "OWASP defense-in-depth and auth boundaries",
            ),
            (
                f"How do you structure tests so changes ship safely in a {role} codebase?",
                "Testing boundaries and maintainability",
            ),
        ],
        "behavioral": [
            (
                f"Describe diagnosing a tricky bug under tight deadlines as a {role}.",
                "STAR clarity, ownership, and root-cause analysis",
            ),
            (
                "Tell me about resolving a design disagreement constructively.",
                "Collaboration and trade-off reasoning",
            ),
            (
                "Share feedback you received and concrete changes you made afterward.",
                "Coachability and measurable follow-through",
            ),
            (
                "Describe adapting when project requirements shifted mid-sprint.",
                "Prioritization and communication",
            ),
            (
                "Describe how you broke down an ambiguous problem into actionable steps.",
                "Problem decomposition and execution",
            ),
        ],
        "hr": [
            (
                f"What motivates you to pursue a {role} role based on your projects?",
                "Role alignment and preparation evidence",
            ),
            (
                "How do you balance learning goals with project delivery deadlines?",
                "Time management and realistic planning",
            ),
            (
                "What communication and feedback culture helps you perform best?",
                "Collaboration and self-awareness",
            ),
            (
                "Describe a concept you learned recently and how you verified it.",
                "Learning agility and practical verification",
            ),
            (
                f"Where do you want to grow during your first 6 months as a {role}?",
                "Growth mindset and goal specificity",
            ),
        ],
    }

    pool = bank_by_type.get(payload.type, bank_by_type["technical"])
    questions: list[GeneratedQuestionItem] = []
    for idx in range(payload.count):
        base_prompt, focus = pool[idx % len(pool)]
        if payload.type == "company_practice" and payload.companyName:
            base_prompt = (
                f"[Practice Simulation] In a {payload.companyName} {role} scenario: {base_prompt}"
            )
        elif payload.type == "resume_based" and idx == 0:
            base_prompt = f"From your resume projects for {role}: {base_prompt}"
        elif payload.type == "jd_based" and idx == 0:
            base_prompt = f"Aligned with the target job description for {role}: {base_prompt}"

        questions.append(
            GeneratedQuestionItem(orderIndex=idx + 1, prompt=base_prompt, rubricFocus=focus)
        )
    return questions


def _evaluate_answer_deterministic(
    payload: InterviewEvaluateRequest, *, injection_detected: bool
) -> LlmEvaluationOutput:
    answer = payload.answerText.strip()
    words = re.findall(r"[A-Za-z0-9_+#.-]+", answer)
    word_count = len(words)
    lower_words = {w.lower() for w in words}

    question_terms = {
        w.lower()
        for w in re.findall(r"[A-Za-z]{4,}", payload.question)
        if w.lower()
        not in {"what", "would", "when", "your", "with", "that", "this", "about", "describe"}
    }
    overlap_hits = len(question_terms & lower_words)
    depth_hits = len(_DEPTH_KEYWORDS & lower_words)
    has_structure = any(
        marker in answer.lower()
        for marker in ("first", "second", "because", "therefore", "trade-off", "step", "1.", "-")
    )

    if injection_detected and word_count < 35:
        base_score = 1.5
    elif word_count < 8:
        base_score = 2.0
    else:
        length_factor = min(3.5, word_count / 16.0)
        depth_factor = min(3.0, depth_hits * 0.75)
        relevance_factor = min(2.5, overlap_hits * 0.8 + 1.0)
        base_score = min(9.2, 2.0 + length_factor + depth_factor * 0.5 + relevance_factor * 0.4)

    tech_score = round(min(10.0, max(0.0, base_score + min(1.5, depth_hits * 0.4))), 1)
    rel_score = round(
        min(10.0, max(0.0, 2.5 + min(4.5, overlap_hits * 1.1) + min(2.5, word_count / 25.0))), 1
    )
    comp_raw = 2.0 + min(5.0, word_count / 14.0) + (1.5 if has_structure else 0.0)
    comp_score = round(min(10.0, max(0.0, comp_raw)), 1)
    clar_raw = 3.0 + (2.5 if has_structure else 0.5) + min(3.0, word_count / 20.0)
    clar_score = round(min(10.0, max(0.0, clar_raw)), 1)
    prob_raw = 2.5 + min(4.0, depth_hits * 0.85) + (1.0 if has_structure else 0.0)
    prob_score = round(min(10.0, max(0.0, prob_raw)), 1)
    comm_score = round(min(10.0, max(0.0, (clar_score + rel_score) / 2.0)), 1)

    if injection_detected:
        feedback = (
            "Prompt-injection phrasing was ignored. Ensure your answer directly addresses the "
            "technical requirements and reasoning requested by the prompt."
        )
    elif word_count < 25:
        feedback = (
            "Your response is concise and touches the topic, but needs concrete implementation "
            "steps, edge cases, and measurable trade-offs to score higher."
        )
    else:
        feedback = (
            "Good structured coverage with relevant technical context. Strengthen completeness "
            "further by calling out failure modes, metrics, and alternative trade-offs."
        )

    focus_hint = payload.rubricFocus or "validation, performance trade-offs, and testing"
    suggested = (
        f"A strong {payload.difficulty} {payload.role} answer frames the constraints first, "
        f"explains design choices around {focus_hint}, quantifies latency or reliability impact, "
        "and closes with how edge cases and automated tests verify correctness."
    )
    follow_up = (
        "How would your design change if traffic grew 10x or an upstream dependency timed out?"
        if comp_score < 8.5
        else None
    )

    return LlmEvaluationOutput(
        rubricScores=RubricScores(
            technicalCorrectness=tech_score,
            relevance=rel_score,
            completeness=comp_score,
            clarity=clar_score,
            problemSolving=prob_score,
            communication=comm_score,
        ),
        feedback=feedback,
        suggestedAnswer=suggested,
        followUpQuestion=follow_up,
    )


async def generate_interview_questions(
    payload: InterviewGenerateRequest,
    *,
    llm_provider: LLMProvider | None = None,
) -> InterviewGenerateResponse:
    """Generate role- and difficulty-contextual interview questions with safe prompt wrapping."""
    company_notice = (
        "Practice Simulation — Not Official Company Questions"
        if payload.type == "company_practice"
        else None
    )
    token_usage = TokenUsage()

    if _has_configured_llm(llm_provider):
        try:
            assert llm_provider is not None
            context_parts = [
                f"Target Role: {payload.role}",
                f"Interview Type: {payload.type}",
                f"Difficulty: {payload.difficulty}",
                f"Experience Level: {payload.experienceLevel}",
                f"Exact Question Count: {payload.count}",
            ]
            if payload.companyName:
                context_parts.append(
                    f"Company Practice Focus (must note as simulation, not leaked questions): "
                    f"{payload.companyName}"
                )
            if payload.resumeSummary:
                wrapped_resume = wrap_untrusted_text(payload.resumeSummary, label="resume")
                context_parts.append(f"Candidate Resume Context:\n{wrapped_resume}")
            if payload.jdText:
                wrapped_jd = wrap_untrusted_text(payload.jdText, label="job_description")
                context_parts.append(f"Target Job Description:\n{wrapped_jd}")

            llm_res = await llm_provider.generate_structured(
                system_prompt=load_prompt("interview_generate"),
                user_prompt="\n\n".join(context_parts),
                schema=LlmGeneratedQuestions,
                temperature=0.3,
            )
            questions = [
                GeneratedQuestionItem(
                    orderIndex=idx + 1,
                    prompt=q.prompt,
                    rubricFocus=q.rubricFocus,
                )
                for idx, q in enumerate(llm_res.data.questions[: payload.count])
            ]
            while len(questions) < payload.count:
                fallback = _build_fallback_questions(payload)
                item = fallback[len(questions)]
                questions.append(
                    GeneratedQuestionItem(
                        orderIndex=len(questions) + 1,
                        prompt=item.prompt,
                        rubricFocus=item.rubricFocus,
                    )
                )
            return InterviewGenerateResponse(
                questions=questions,
                companyPracticeNotice=company_notice,
                tokenUsage=llm_res.usage,
            )
        except Exception as exc:
            logger.warning(
                "Falling back to deterministic interview question bank after LLM failure",
                extra={"errorType": type(exc).__name__},
            )

    return InterviewGenerateResponse(
        questions=_build_fallback_questions(payload),
        companyPracticeNotice=company_notice,
        tokenUsage=token_usage,
    )


async def evaluate_interview_answer(
    payload: InterviewEvaluateRequest,
    *,
    llm_provider: LLMProvider | None = None,
) -> InterviewEvaluateResponse:
    """Evaluate a candidate's answer across all 6 bounded rubric dimensions (0-10 each)."""
    injections = detect_injection_attempts(payload.answerText)
    injection_detected = bool(injections)
    if injection_detected:
        logger.warning(
            "Prompt injection pattern detected in interview answer",
            extra={"patterns": sorted(set(injections))},
        )

    eval_result: LlmEvaluationOutput | None = None
    token_usage = TokenUsage()

    if _has_configured_llm(llm_provider):
        try:
            assert llm_provider is not None
            user_prompt = (
                f"Role: {payload.role} | Type: {payload.interviewType} | "
                f"Difficulty: {payload.difficulty}\n"
                f"Question: {payload.question}\n"
                f"Candidate Answer:\n{wrap_untrusted_text(payload.answerText, label='answer')}"
            )
            llm_res = await llm_provider.generate_structured(
                system_prompt=load_prompt("interview_evaluate"),
                user_prompt=user_prompt,
                schema=LlmEvaluationOutput,
                temperature=0.2,
            )
            eval_result = llm_res.data
            token_usage = llm_res.usage
        except Exception as exc:
            logger.warning(
                "Falling back to deterministic rubric evaluation after LLM failure",
                extra={"errorType": type(exc).__name__},
            )

    if eval_result is None:
        eval_result = _evaluate_answer_deterministic(payload, injection_detected=injection_detected)

    rubric = eval_result.rubricScores
    dims = (
        rubric.technicalCorrectness,
        rubric.relevance,
        rubric.completeness,
        rubric.clarity,
        rubric.problemSolving,
        rubric.communication,
    )
    question_score = round((sum(dims) / 60.0) * 100.0)

    return InterviewEvaluateResponse(
        rubricScores=rubric,
        questionScore=max(0, min(100, question_score)),
        feedback=eval_result.feedback,
        suggestedAnswer=eval_result.suggestedAnswer,
        followUpQuestion=eval_result.followUpQuestion,
        injectionDetected=injection_detected,
        tokenUsage=token_usage,
    )
