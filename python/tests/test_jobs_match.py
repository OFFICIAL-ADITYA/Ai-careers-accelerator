"""Tests for `/internal/v1/jobs/match` hybrid skill + semantic matcher (TASK-029)."""

from __future__ import annotations

import httpx
import pytest

from app.core.config import Settings
from app.main import create_app

VALID_TOKEN = "a_secure_test_internal_token_with_more_than_32_chars"


@pytest.mark.anyio
async def test_jobs_match_ranks_backend_role_ahead_of_unrelated_roles(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify normalized skill overlap + semantic matching ranks Backend Intern above Marketing."""
    monkeypatch.setenv("SKIP_MODEL_PRELOAD", "true")
    settings = Settings(_env_file=None, ENVIRONMENT="test", PYTHON_SERVICE_TOKEN=VALID_TOKEN)
    app = create_app(settings_override=settings)

    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            unauth = await client.post(
                "/internal/v1/jobs/match",
                json={"userSkills": ["Node.js"], "candidateJobs": []},
            )
            assert unauth.status_code == 401

            headers = {"X-Internal-Token": VALID_TOKEN}
            payload = {
                "userProfileSummary": "Computer science senior building Node.js and MongoDB APIs.",
                "userSkills": ["node", "ExpressJS", "Mongo Atlas", "Docker"],
                "targetRoleTitle": "Backend Developer",
                "experienceLevel": "fresher",
                "candidateJobs": [
                    {
                        "jobId": "job_marketing",
                        "title": "Performance Marketing Intern",
                        "description": "Manage SEO, paid social campaigns, and ad budgets.",
                        "requiredSkills": ["SEO", "Google Analytics", "Copywriting"],
                        "targetRoles": ["marketing"],
                        "experienceLevel": "fresher",
                    },
                    {
                        "jobId": "job_backend",
                        "title": "Backend Engineering Intern",
                        "description": "Build REST APIs with Node.js, Express.js, MongoDB, Docker.",
                        "requiredSkills": ["Node.js", "Express.js", "MongoDB", "Docker", "Redis"],
                        "targetRoles": ["backend-developer"],
                        "experienceLevel": "fresher",
                    },
                ],
            }

            res = await client.post("/internal/v1/jobs/match", json=payload, headers=headers)
            assert res.status_code == 200
            matches = res.json()["matches"]
            assert len(matches) == 2
            assert matches[0]["jobId"] == "job_backend"
            assert matches[0]["compatibilityScore"] > matches[1]["compatibilityScore"]
            assert "Node.js" in matches[0]["matchedSkills"]
            assert "Redis" in matches[0]["missingSkills"]
