"""Tests for `/internal/v1/assessments/generate` & `/evaluate` engine (TASK-035)."""

from __future__ import annotations

import httpx
import pytest

from app.core.config import Settings
from app.main import create_app
from app.schemas.assessments import DraftQuestionInput
from app.services.assessment_engine import validate_draft_questions

VALID_TOKEN = "a_secure_test_internal_token_with_more_than_32_chars"


def test_draft_validator_rejects_duplicate_options_and_invalid_keys() -> None:
    """Verify structural validator blocks duplicate options or out-of-range keys."""
    drafts = [
        DraftQuestionInput(
            prompt="What HTTP code represents rate limit exceeded?",
            topic="HTTP",
            difficultyTier="beginner",
            options=["400", "401", "429", "500"],
            correctOptionIndex=2,
            explanation="429 Too Many Requests signals rate-limit enforcement.",
        ),
        DraftQuestionInput(
            prompt="Broken question with duplicate answers here.",
            topic="HTTP",
            difficultyTier="beginner",
            options=["Same", "same", "C", "D"],
            correctOptionIndex=0,
            explanation="This draft must be rejected because of duplicate options.",
        ),
        DraftQuestionInput(
            prompt="Broken question with invalid answer index.",
            topic="HTTP",
            difficultyTier="beginner",
            options=["A", "B", "C", "D"],
            correctOptionIndex=9,
            explanation="This draft must be rejected because index 9 is out of bounds.",
        ),
    ]
    valid, flags = validate_draft_questions(drafts)
    assert len(valid) == 1
    assert len(flags) == 2


@pytest.mark.anyio
async def test_assessment_evaluate_is_100_percent_deterministic_and_flags_weak_topics(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify exact MCQ scoring calculation and <60% weak-topic detection."""
    monkeypatch.setenv("SKIP_MODEL_PRELOAD", "true")
    settings = Settings(_env_file=None, ENVIRONMENT="test", PYTHON_SERVICE_TOKEN=VALID_TOKEN)
    app = create_app(settings_override=settings)

    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            headers = {"X-Internal-Token": VALID_TOKEN}
            res = await client.post(
                "/internal/v1/assessments/evaluate",
                json={
                    "questionsWithKeys": [
                        {
                            "questionId": "q1",
                            "topic": "REST APIs",
                            "correctOptionIndex": 2,
                            "explanation": "202 is Accepted",
                        },
                        {
                            "questionId": "q2",
                            "topic": "REST APIs",
                            "correctOptionIndex": 1,
                            "explanation": "PUT is idempotent",
                        },
                        {
                            "questionId": "q3",
                            "topic": "Auth Security",
                            "correctOptionIndex": 0,
                            "explanation": "Reuse triggers revocation",
                        },
                        {
                            "questionId": "q4",
                            "topic": "Auth Security",
                            "correctOptionIndex": 3,
                            "explanation": "bcrypt hashes passwords",
                        },
                    ],
                    "userAnswers": [
                        {"questionId": "q1", "selectedOptionIndex": 2},
                        {"questionId": "q2", "selectedOptionIndex": 1},
                        {"questionId": "q3", "selectedOptionIndex": 1},
                        {"questionId": "q4", "selectedOptionIndex": 0},
                    ],
                },
                headers=headers,
            )
            assert res.status_code == 200
            body = res.json()
            assert body["scorePercent"] == 50.0
            assert body["correctCount"] == 2
            assert body["totalQuestions"] == 4
            assert len(body["weakTopics"]) == 1
            assert body["weakTopics"][0]["topic"] == "Auth Security"
            assert body["weakTopics"][0]["accuracyPercent"] == 0.0
