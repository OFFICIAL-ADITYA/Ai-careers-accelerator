"""Personalized 30/60/90-day learning roadmap generator with curated URL guardrails."""

from __future__ import annotations

from urllib.parse import urlparse

from app.core.logging import get_logger
from app.schemas.common import TokenUsage
from app.schemas.roadmaps import (
    LlmRoadmapDraft,
    RoadmapDailyTask,
    RoadmapGenerateRequest,
    RoadmapGenerateResponse,
    RoadmapMilestone,
    RoadmapResource,
)
from app.services.llm.base import LLMProvider
from app.services.llm.guardrails import wrap_untrusted_text
from app.services.llm.prompts import load_prompt

logger = get_logger("roadmap_engine")

_WEEK_COUNTS = {30: 4, 60: 8, 90: 13}
_ALLOWED_RESOURCE_HOSTS = frozenset(
    {
        "developer.mozilla.org",
        "react.dev",
        "nodejs.org",
        "expressjs.com",
        "fastapi.tiangolo.com",
        "docs.python.org",
        "mongodb.com",
        "www.mongodb.com",
        "docs.docker.com",
        "git-scm.com",
        "spacy.io",
        "scikit-learn.org",
        "www.typescriptlang.org",
    }
)


def sanitize_resource_reference(raw_ref: str, fallback_topic: str) -> tuple[str, str]:
    """Allow only curated official doc hosts; convert unverified URLs into search queries."""
    cleaned = (raw_ref or "").strip()
    if cleaned.lower().startswith(("http://", "https://")):
        parsed = urlparse(cleaned)
        host = (parsed.hostname or "").lower()
        if host in _ALLOWED_RESOURCE_HOSTS:
            return host, cleaned
        return "Search Query", f"Search: {fallback_topic} official documentation"
    if not cleaned:
        return "Search Query", f"Search: {fallback_topic} hands-on guide"
    return "Search Query", cleaned if cleaned.startswith("Search:") else f"Search: {cleaned}"


def _has_configured_llm(llm_provider: LLMProvider | None) -> bool:
    if llm_provider is None:
        return False
    api_key = getattr(llm_provider, "_api_key", "")
    client = getattr(llm_provider, "_client", None)
    return bool(client is not None or (isinstance(api_key, str) and api_key.strip()))


def _build_deterministic_roadmap(payload: RoadmapGenerateRequest) -> LlmRoadmapDraft:
    total_weeks = _WEEK_COUNTS[payload.durationDays]
    focus_pool = list(dict.fromkeys([*payload.gaps, *payload.weakTopics])) or [
        f"{payload.targetRole} Core Fundamentals",
        "API Design & Validation",
        "Automated Testing & Debugging",
        "Deployment & Portfolio Readiness",
    ]
    tasks_per_week = 6 if payload.weeklyHours >= 12 else 5

    milestones: list[RoadmapMilestone] = []
    daily_tasks: list[RoadmapDailyTask] = []
    current_day = 1

    for w_idx in range(1, total_weeks + 1):
        primary_skill = focus_pool[(w_idx - 1) % len(focus_pool)]
        secondary_skill = focus_pool[w_idx % len(focus_pool)]
        week_skills = list(dict.fromkeys([primary_skill, secondary_skill]))

        _, query_a = sanitize_resource_reference("", primary_skill)
        _, query_b = sanitize_resource_reference("", f"{primary_skill} project tutorial")

        milestones.append(
            RoadmapMilestone(
                weekNumber=w_idx,
                title=f"Week {w_idx}: {primary_skill} Foundations & Practice",
                focusSkills=week_skills,
                projectBrief=(
                    f"Implement a scoped mini-module demonstrating {primary_skill} "
                    "with unit tests and documented architecture notes."
                ),
                resources=[
                    RoadmapResource(
                        title=f"{primary_skill} Reference Study",
                        provider="Search Query",
                        searchQueryOrVerifiedUrl=query_a,
                    ),
                    RoadmapResource(
                        title=f"{primary_skill} Practical Walkthrough",
                        provider="Search Query",
                        searchQueryOrVerifiedUrl=query_b,
                    ),
                ],
            )
        )

        task_templates = [
            (f"Study core concepts and docs for {primary_skill}", "study"),
            (f"Complete guided coding drills on {primary_skill}", "practice"),
            (f"Review weak areas and edge cases in {secondary_skill}", "study"),
            (f"Build & test mini-feature integrating {primary_skill}", "project"),
            (f"Take a checkpoint quiz covering {primary_skill}", "assessment"),
            (f"Refactor and write README notes for Week {w_idx} build", "project"),
        ]

        for t_idx in range(tasks_per_week):
            if current_day > payload.durationDays:
                break
            title, t_type = task_templates[t_idx % len(task_templates)]
            daily_tasks.append(
                RoadmapDailyTask(
                    weekNumber=w_idx,
                    dayNumber=current_day,
                    taskTitle=title,
                    taskType=t_type,  # type: ignore[arg-type]
                )
            )
            current_day += 1

    return LlmRoadmapDraft(milestones=milestones, dailyTasks=daily_tasks)


async def generate_learning_roadmap(
    payload: RoadmapGenerateRequest,
    *,
    llm_provider: LLMProvider | None = None,
) -> RoadmapGenerateResponse:
    """Generate a personalized 30/60/90-day roadmap with strict non-fabricated URL policy."""
    draft: LlmRoadmapDraft | None = None
    token_usage = TokenUsage()

    if _has_configured_llm(llm_provider):
        try:
            assert llm_provider is not None
            total_weeks = _WEEK_COUNTS[payload.durationDays]
            wrapped_gaps = wrap_untrusted_text(", ".join(payload.gaps) or "None", label="gaps")
            wrapped_weak = wrap_untrusted_text(
                ", ".join(payload.weakTopics) or "None", label="weak_topics"
            )
            user_prompt = (
                f"Target Role: {payload.targetRole}\n"
                f"Duration Days: {payload.durationDays} ({total_weeks} weeks)\n"
                f"Weekly Hours Budget: {payload.weeklyHours}\n"
                f"Skill Gaps:\n{wrapped_gaps}\n"
                f"Weak Topics:\n{wrapped_weak}"
            )
            llm_res = await llm_provider.generate_structured(
                system_prompt=load_prompt("roadmap_generate"),
                user_prompt=user_prompt,
                schema=LlmRoadmapDraft,
                temperature=0.2,
            )
            draft = llm_res.data
            token_usage = llm_res.usage
        except Exception as exc:
            logger.warning(
                "Falling back to deterministic roadmap plan after LLM failure",
                extra={"errorType": type(exc).__name__},
            )

    if draft is None or not draft.milestones or not draft.dailyTasks:
        draft = _build_deterministic_roadmap(payload)

    # Enforce curated URL/search-query policy on every returned milestone resource
    sanitized_milestones: list[RoadmapMilestone] = []
    for m in draft.milestones:
        focus = m.focusSkills[0] if m.focusSkills else payload.targetRole
        clean_resources = []
        for res in m.resources:
            provider, clean_ref = sanitize_resource_reference(res.searchQueryOrVerifiedUrl, focus)
            clean_resources.append(
                RoadmapResource(
                    title=res.title,
                    provider=provider,
                    searchQueryOrVerifiedUrl=clean_ref,
                )
            )
        sanitized_milestones.append(
            RoadmapMilestone(
                weekNumber=m.weekNumber,
                title=m.title,
                focusSkills=m.focusSkills,
                projectBrief=m.projectBrief,
                resources=clean_resources,
            )
        )

    bounded_tasks = [t for t in draft.dailyTasks if 1 <= t.dayNumber <= payload.durationDays]
    return RoadmapGenerateResponse(
        durationDays=payload.durationDays,
        milestones=sanitized_milestones,
        dailyTasks=bounded_tasks,
        tokenUsage=token_usage,
    )
