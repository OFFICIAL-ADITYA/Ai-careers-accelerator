"""NLP canonical skill extraction and semantic embedding utilities."""

from app.services.nlp.embeddings import EmbeddingEngine
from app.services.nlp.skill_extractor import (
    CanonicalSkill,
    SkillExtractor,
    SkillMatch,
    load_skill_taxonomy,
)

__all__ = [
    "CanonicalSkill",
    "EmbeddingEngine",
    "SkillExtractor",
    "SkillMatch",
    "load_skill_taxonomy",
]
