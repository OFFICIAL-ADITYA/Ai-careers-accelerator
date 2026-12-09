"""Tests for `/internal/v1/skills/gap-analysis` prioritization engine (TASK-026)."""

from __future__ import annotations

import httpx
import pytest

from app.core.config import Settings
from app.main import create_app

VALID_TOKEN = "a_secure_test_internal_token_with_more_than_32_chars"


@pytest.mark.anyio
async def test_skill_gap_prioritizes_mandatory_before_optional_and_handles_empty(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify mandatory missing skills rank ahead of optional and empty users get 0%."""
    monkeypatch.setenv("SKIP_MODEL_PRELOAD", "true")
    settings = Settings(
        _env_file=None,
        ENVIRONMENT="test",
        PYTHON_SERVICE_TOKEN=VALID_TOKEN,
    )
    app = create_app(settings_override=settings)

    role_reqs = [
        {
            "skillId": "s1",
            "canonicalName": "Node.js",
            "slug": "nodejs",
            "importance": "mandatory",
            "targetLevel": 4,
            "weight": 1.2,
        },
        {
            "skillId": "s2",
            "canonicalName": "Docker",
            "slug": "docker",
            "importance": "mandatory",
            "targetLevel": 3,
            "weight": 1.0,
        },
        {
            "skillId": "s3",
            "canonicalName": "Redis",
            "slug": "redis",
            "importance": "optional",
            "targetLevel": 3,
            "weight": 0.6,
        },
    ]

    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            # Unauthorized call rejected cleanly
            unauth = await client.post(
                "/internal/v1/skills/gap-analysis",
                json={"roleTitle": "Backend Developer", "roleRequirements": role_reqs},
            )
            assert unauth.status_code == 401

            headers = {"X-Internal-Token": VALID_TOKEN}

            # Empty user skills -> 0.0% compatibility cleanly
            empty_res = await client.post(
                "/internal/v1/skills/gap-analysis",
                json={
                    "roleTitle": "Backend Developer",
                    "userSkills": [],
                    "roleRequirements": role_reqs,
                },
                headers=headers,
            )
            assert empty_res.status_code == 200
            empty_data = empty_res.json()
            assert empty_data["compatibilityPercent"] == 0.0
            assert len(empty_data["missingMandatory"]) == 2
            assert len(empty_data["missingOptional"]) == 1
            assert (
                empty_data["missingMandatory"][-1]["priorityRank"]
                < empty_data["missingOptional"][0]["priorityRank"]
            )

            # Verified Node.js -> partial match, Docker mandatory ahead of Redis optional
            partial_res = await client.post(
                "/internal/v1/skills/gap-analysis",
                json={
                    "roleTitle": "Backend Developer",
                    "userSkills": [
                        {
                            "skillId": "s1",
                            "canonicalName": "Node.js",
                            "slug": "nodejs",
                            "provenance": "assessment_verified",
                            "proficiencyLevel": 4,
                        }
                    ],
                    "roleRequirements": role_reqs,
                },
                headers=headers,
            )
            assert partial_res.status_code == 200
            partial = partial_res.json()
            assert 40.0 <= partial["compatibilityPercent"] <= 60.0
            assert [m["slug"] for m in partial["missingMandatory"]] == ["docker"]
            assert [m["slug"] for m in partial["missingOptional"]] == ["redis"]
            assert len(partial["recommendedProjects"]) >= 1
