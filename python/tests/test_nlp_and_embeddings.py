"""Tests for canonical NLP skill normalization and embedding similarity (TASK-022)."""

from __future__ import annotations

import numpy as np

from app.services.nlp.embeddings import EmbeddingEngine
from app.services.nlp.skill_extractor import SkillExtractor


class _DeterministicStubEncoder:
    """Lightweight deterministic vector encoder simulating MiniLM output dimensionality."""

    def encode(
        self, texts: list[str], normalize_embeddings: bool = True, convert_to_numpy: bool = True
    ) -> np.ndarray:
        vectors = []
        vocab = ("python", "fastapi", "react", "nodejs", "docker", "mongodb", "frontend")
        for text in texts:
            lowered = text.lower()
            vec = np.array([1.0 if kw in lowered else 0.0 for kw in vocab], dtype=np.float32)
            if np.linalg.norm(vec) == 0:
                vec[0] = 0.01
            vectors.append(vec)
        return np.vstack(vectors)


def test_skill_normalizer_resolves_reactjs_variants_to_canonical_react() -> None:
    """Verify ReactJS, React.js, and react all normalize deterministically to canonical React."""
    extractor = SkillExtractor()

    for variant in ("ReactJS", "React.js", "react", "REACT"):
        normalized = extractor.normalize_term(variant)
        assert normalized is not None
        assert normalized.canonicalName == "React"
        assert normalized.slug == "react"

    node_norm = extractor.normalize_term("node")
    assert node_norm is not None
    assert node_norm.canonicalName == "Node.js"
    assert node_norm.slug == "nodejs"


def test_skill_extractor_handles_mixed_and_slash_delimited_resume_text() -> None:
    """Verify spaCy PhraseMatcher + boundary rules extract deterministic sorted canonical skills."""
    extractor = SkillExtractor()
    sample = (
        "Experienced building scalable SaaS apps with ReactJS/Node.js, Express, Mongo Atlas, "
        "CI/CD, C++, SQL, and Docker."
    )

    first_run = extractor.extract_skills(sample)
    second_run = extractor.extract_skills(sample)
    assert first_run == second_run

    slugs = {item.slug for item in first_run}
    assert {"react", "nodejs", "expressjs", "mongodb", "ci-cd", "cpp", "sql", "docker"}.issubset(
        slugs
    )


def test_embedding_engine_computes_bounded_cosine_similarity() -> None:
    """Verify batch similarity ranks aligned roles higher than unrelated roles."""
    engine = EmbeddingEngine(encoder=_DeterministicStubEncoder())
    scores = engine.batch_similarity(
        "Backend engineer experienced in Python, FastAPI, Docker, and MongoDB",
        [
            "Senior Python FastAPI and Docker Microservices Engineer",
            "UI React frontend designer",
        ],
    )
    assert len(scores) == 2
    assert 0.0 <= scores[1] < scores[0] <= 1.0
