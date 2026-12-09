"""Deterministic skill gap prioritization and capstone project recommendation engine."""

from __future__ import annotations

from app.schemas.skills import (
    MatchedSkillItem,
    MissingSkillGapItem,
    RecommendedProject,
    RoleRequirementInput,
    SkillGapRequest,
    SkillGapResponse,
    UserSkillInput,
)

_PROVENANCE_CONFIDENCE = {
    "assessment_verified": 1.0,
    "resume_extracted": 0.9,
    "self_reported": 0.85,
}


def _learning_resources_for_skill(canonical_name: str, importance: str) -> list[dict[str, str]]:
    focus = (
        "Core fundamentals & hands-on exercises"
        if importance == "mandatory"
        else "Applied patterns"
    )
    return [
        {
            "label": f"{canonical_name} Official Documentation & Quickstart",
            "searchQuery": f"{canonical_name} official documentation tutorial",
            "focus": focus,
        },
        {
            "label": f"{canonical_name} Practical Project Guide",
            "searchQuery": f"{canonical_name} hands on project best practices",
            "focus": "Applied implementation",
        },
    ]


def _build_capstone_projects(
    role_title: str,
    missing_mandatory: list[MissingSkillGapItem],
    missing_optional: list[MissingSkillGapItem],
) -> list[RecommendedProject]:
    prioritized = [item.canonicalName for item in missing_mandatory] + [
        item.canonicalName for item in missing_optional
    ]
    if not prioritized:
        return [
            RecommendedProject(
                title=f"Production {role_title} Portfolio Case Study",
                description=(
                    f"Document architecture trade-offs, test coverage, and benchmarks "
                    f"for a real-world {role_title} project."
                ),
                targetSkills=[],
            )
        ]

    projects: list[RecommendedProject] = []
    primary_batch = prioritized[:3]
    primary_list = ", ".join(primary_batch)
    projects.append(
        RecommendedProject(
            title=f"{role_title} Core Stack Implementation",
            description=(
                f"Build an end-to-end service or application centered around {primary_list} "
                "with automated tests and clear technical README documentation."
            ),
            targetSkills=primary_batch,
        )
    )

    if len(prioritized) > 2:
        secondary_batch = prioritized[2:5]
        secondary_list = ", ".join(secondary_batch)
        projects.append(
            RecommendedProject(
                title=f"Reliability & Deployment Extension for {role_title}",
                description=(
                    f"Extend your portfolio project to integrate {secondary_list}, focusing on "
                    "validation, observability, and repeatable deployment scripts."
                ),
                targetSkills=secondary_batch,
            )
        )

    return projects


def compute_skill_gap_analysis(payload: SkillGapRequest) -> SkillGapResponse:
    """Deterministically rank mandatory vs optional skill gaps and compute compatibility %."""
    requirements: list[RoleRequirementInput] = payload.roleRequirements
    if not requirements:
        return SkillGapResponse(
            compatibilityPercent=0.0,
            matchedSkills=[],
            missingMandatory=[],
            missingOptional=[],
            recommendedProjects=[],
        )

    user_by_slug: dict[str, UserSkillInput] = {u.slug.lower(): u for u in payload.userSkills}
    user_by_id: dict[str, UserSkillInput] = {u.skillId: u for u in payload.userSkills}

    matched: list[MatchedSkillItem] = []
    raw_mandatory_gaps: list[tuple[float, int, str, RoleRequirementInput, int]] = []
    raw_optional_gaps: list[tuple[float, int, str, RoleRequirementInput, int]] = []

    total_weighted_target = 0.0
    achieved_weighted = 0.0

    for req in requirements:
        importance_multiplier = 1.0 if req.importance == "mandatory" else 0.55
        effective_weight = req.weight * importance_multiplier
        total_weighted_target += effective_weight

        user_skill = user_by_id.get(req.skillId) or user_by_slug.get(req.slug.lower())
        if user_skill is None:
            gap_depth = req.targetLevel
            entry = (-req.weight, -gap_depth, req.slug, req, 0)
            if req.importance == "mandatory":
                raw_mandatory_gaps.append(entry)
            else:
                raw_optional_gaps.append(entry)
            continue

        confidence = _PROVENANCE_CONFIDENCE.get(user_skill.provenance, 0.85)
        level_ratio = min(1.0, (user_skill.proficiencyLevel / req.targetLevel) * confidence)
        achieved_weighted += effective_weight * level_ratio

        status = "met" if user_skill.proficiencyLevel >= req.targetLevel else "underdeveloped"
        matched.append(
            MatchedSkillItem(
                skillId=req.skillId,
                canonicalName=req.canonicalName,
                slug=req.slug,
                provenance=user_skill.provenance,
                userLevel=user_skill.proficiencyLevel,
                targetLevel=req.targetLevel,
                importance=req.importance,
                status=status,
            )
        )

        if user_skill.proficiencyLevel < req.targetLevel:
            gap_depth = req.targetLevel - user_skill.proficiencyLevel
            entry = (-req.weight, -gap_depth, req.slug, req, user_skill.proficiencyLevel)
            if req.importance == "mandatory":
                raw_mandatory_gaps.append(entry)
            else:
                raw_optional_gaps.append(entry)

    compatibility_percent = (
        round(min(100.0, max(0.0, (achieved_weighted / total_weighted_target) * 100.0)), 1)
        if payload.userSkills and total_weighted_target > 0
        else 0.0
    )

    raw_mandatory_gaps.sort(key=lambda item: (item[0], item[1], item[2]))
    raw_optional_gaps.sort(key=lambda item: (item[0], item[1], item[2]))

    missing_mandatory = [
        MissingSkillGapItem(
            skillId=req.skillId,
            canonicalName=req.canonicalName,
            slug=req.slug,
            importance="mandatory",
            priorityRank=idx + 1,
            userLevel=user_lvl,
            targetLevel=req.targetLevel,
            weight=req.weight,
            recommendedResources=_learning_resources_for_skill(req.canonicalName, "mandatory"),
        )
        for idx, (_, _, _, req, user_lvl) in enumerate(raw_mandatory_gaps)
    ]

    optional_offset = len(missing_mandatory)
    missing_optional = [
        MissingSkillGapItem(
            skillId=req.skillId,
            canonicalName=req.canonicalName,
            slug=req.slug,
            importance="optional",
            priorityRank=optional_offset + idx + 1,
            userLevel=user_lvl,
            targetLevel=req.targetLevel,
            weight=req.weight,
            recommendedResources=_learning_resources_for_skill(req.canonicalName, "optional"),
        )
        for idx, (_, _, _, req, user_lvl) in enumerate(raw_optional_gaps)
    ]

    projects = _build_capstone_projects(payload.roleTitle, missing_mandatory, missing_optional)

    return SkillGapResponse(
        compatibilityPercent=compatibility_percent,
        matchedSkills=matched,
        missingMandatory=missing_mandatory,
        missingOptional=missing_optional,
        recommendedProjects=projects,
    )
