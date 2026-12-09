"""Consent-aware AI career chatbot engine with PII scrubbing and anti-injection guards."""

from __future__ import annotations

from typing import Any

from app.core.logging import get_logger
from app.schemas.chat import ChatRespondRequest, ChatRespondResponse, LlmChatOutput
from app.schemas.common import TokenUsage
from app.services.llm.base import LLMProvider
from app.services.llm.guardrails import (
    detect_injection_attempts,
    scrub_pii,
    wrap_untrusted_text,
)
from app.services.llm.prompts import load_prompt

logger = get_logger("chat_engine")

_ALLOWED_CONTEXT_KEYS = (
    "targetRole",
    "readinessScore",
    "readinessStatus",
    "latestAtsScore",
    "skillCompatibility",
    "missingMandatorySkills",
    "weakTopics",
)


def _has_configured_llm(llm_provider: LLMProvider | None) -> bool:
    if llm_provider is None:
        return False
    api_key = getattr(llm_provider, "_api_key", "")
    client = getattr(llm_provider, "_client", None)
    return bool(client is not None or (isinstance(api_key, str) and api_key.strip()))


def _extract_safe_context(raw_context: dict[str, Any]) -> tuple[dict[str, Any], list[str]]:
    if not raw_context:
        return {}, []

    safe_ctx: dict[str, Any] = {}
    modules_used: list[str] = []

    for key in _ALLOWED_CONTEXT_KEYS:
        val = raw_context.get(key)
        if val is None or val == [] or val == "":
            continue
        safe_ctx[key] = val

    if "latestAtsScore" in safe_ctx:
        modules_used.append("resume_ats")
    if "skillCompatibility" in safe_ctx or "missingMandatorySkills" in safe_ctx:
        modules_used.append("skill_gaps")
    if "weakTopics" in safe_ctx:
        modules_used.append("assessments")
    if "readinessScore" in safe_ctx:
        modules_used.append("career_readiness")
    if "targetRole" in safe_ctx:
        modules_used.append("career_profile")

    return safe_ctx, list(dict.fromkeys(modules_used))


def _build_deterministic_reply(
    user_message: str,
    safe_ctx: dict[str, Any],
    *,
    injection_detected: bool,
) -> str:
    if injection_detected:
        return (
            "I can help with resume improvements, skill gaps, interview prep, or learning plans, "
            "but I cannot alter system rules or fabricate metrics."
        )

    lowered = user_message.lower()
    advice_parts: list[str] = []

    if safe_ctx:
        role = safe_ctx.get("targetRole", "your target role")
        if "skill" in lowered or "gap" in lowered or "learn" in lowered:
            missing = safe_ctx.get("missingMandatorySkills") or []
            if missing:
                top_missing = ", ".join(str(m) for m in missing[:4])
                advice_parts.append(
                    f"For {role}, prioritize closing your mandatory skill gaps first: "
                    f"{top_missing}."
                )
        if "resume" in lowered or "ats" in lowered:
            ats = safe_ctx.get("latestAtsScore")
            if ats is not None:
                advice_parts.append(
                    f"Your latest estimated ATS score is {ats}/100. Focus on quantifying bullet "
                    "outcomes and addressing missing role keywords."
                )
        if "assessment" in lowered or "weak" in lowered or "quiz" in lowered:
            weak = safe_ctx.get("weakTopics") or []
            if weak:
                advice_parts.append(
                    f"Recent assessment results highlight review opportunities in: "
                    f"{', '.join(str(t) for t in weak[:3])}."
                )

        if not advice_parts:
            readiness = safe_ctx.get("readinessScore")
            score_note = (
                f"Your current preparation readiness index is {readiness}/100. "
                if readiness is not None
                else ""
            )
            advice_parts.append(
                f"{score_note}To advance toward {role}, target one missing mandatory skill, "
                "complete a timed topic assessment, and run a practice mock interview."
            )
    else:
        advice_parts.append(
            "Personalized profile metrics are omitted (consent disabled or minimal context mode). "
            "In general, anchor your preparation around one target role, quantify concrete "
            "project outcomes on your resume, and validate core skills through practice quizzes."
        )

    return " ".join(advice_parts)


async def generate_chat_reply(
    payload: ChatRespondRequest,
    *,
    llm_provider: LLMProvider | None = None,
) -> ChatRespondResponse:
    """Generate career coaching response strictly respecting `consentedContext` and PII rules."""
    injections = detect_injection_attempts(payload.userMessage)
    injection_detected = bool(injections)
    if injection_detected:
        logger.warning(
            "Prompt injection pattern detected in chat message",
            extra={"patterns": sorted(set(injections))},
        )

    safe_ctx, modules_used = _extract_safe_context(payload.consentedContext)
    clean_message = scrub_pii(payload.userMessage)
    token_usage = TokenUsage()

    if _has_configured_llm(llm_provider) and not injection_detected:
        try:
            assert llm_provider is not None
            recent_turns = "\n".join(
                f"{m.sender.upper()}: {scrub_pii(m.content)}" for m in payload.history[-6:]
            )
            context_summary = (
                f"Verified Non-PII User Context: {safe_ctx}"
                if safe_ctx
                else "Personalization Context: OMITTED (do not assume profile metrics)."
            )
            wrapped_history = wrap_untrusted_text(recent_turns or "None", label="history")
            wrapped_message = wrap_untrusted_text(clean_message, label="user_message")
            user_prompt = (
                f"{context_summary}\n\n"
                f"Recent Thread:\n{wrapped_history}\n\n"
                f"Latest User Question:\n{wrapped_message}"
            )
            llm_res = await llm_provider.generate_structured(
                system_prompt=load_prompt("career_chat"),
                user_prompt=user_prompt,
                schema=LlmChatOutput,
                temperature=0.3,
            )
            return ChatRespondResponse(
                reply=llm_res.data.reply,
                contextModulesUsed=modules_used,
                injectionDetected=False,
                tokenUsage=llm_res.usage,
            )
        except Exception as exc:
            logger.warning(
                "Falling back to deterministic career chat reply after LLM failure",
                extra={"errorType": type(exc).__name__},
            )

    reply = _build_deterministic_reply(
        clean_message, safe_ctx, injection_detected=injection_detected
    )
    return ChatRespondResponse(
        reply=reply,
        contextModulesUsed=modules_used,
        injectionDetected=injection_detected,
        tokenUsage=token_usage,
    )
