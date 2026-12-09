"""Deterministic spaCy PhraseMatcher + canonical alias normalizer for technical & soft skills."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import spacy
from pydantic import BaseModel, Field
from spacy.language import Language
from spacy.matcher import PhraseMatcher

_DEFAULT_TAXONOMY_PATH = Path(__file__).resolve().parents[2] / "data" / "skill_taxonomy.json"


class CanonicalSkill(BaseModel):
    """Normalized skill taxonomy entry."""

    canonicalName: str
    slug: str
    aliases: list[str] = Field(default_factory=list)
    category: str = "other"


class SkillMatch(BaseModel):
    """Normalized skill extraction output."""

    canonicalName: str
    slug: str
    category: str
    matchedAliases: list[str] = Field(default_factory=list)
    provenance: str = "resume_extracted"


def load_skill_taxonomy(path: Path | None = None) -> list[CanonicalSkill]:
    """Load canonical skills and aliases from `skill_taxonomy.json`."""
    target = path or _DEFAULT_TAXONOMY_PATH
    payload = json.loads(target.read_text(encoding="utf-8"))
    items = payload.get("skills", []) if isinstance(payload, dict) else payload
    return [CanonicalSkill.model_validate(item) for item in items]


class SkillExtractor:
    """Deterministic skill extractor and alias normalizer powered by spaCy PhraseMatcher."""

    def __init__(
        self,
        *,
        nlp: Language | None = None,
        taxonomy: list[CanonicalSkill] | None = None,
    ) -> None:
        self._nlp = nlp if nlp is not None else spacy.blank("en")
        self._base_taxonomy = taxonomy if taxonomy is not None else load_skill_taxonomy()
        self._by_slug: dict[str, CanonicalSkill] = {}
        self._alias_lookup: dict[str, CanonicalSkill] = {}
        self._matcher = PhraseMatcher(self._nlp.vocab, attr="LOWER")
        self._alias_patterns: list[tuple[str, CanonicalSkill, re.Pattern[str]]] = []
        self._rebuild_index(self._base_taxonomy)

    def _rebuild_index(self, skills: list[CanonicalSkill]) -> None:
        self._by_slug.clear()
        self._alias_lookup.clear()
        self._alias_patterns.clear()
        self._matcher = PhraseMatcher(self._nlp.vocab, attr="LOWER")

        for skill in skills:
            self._by_slug[skill.slug] = skill
            raw_terms = {skill.canonicalName, skill.slug, *skill.aliases}
            patterns = []
            for raw_term in sorted(raw_terms, key=lambda x: len(x.strip()), reverse=True):
                cleaned = raw_term.strip()
                if not cleaned:
                    continue
                lowered = cleaned.lower()
                self._alias_lookup[lowered] = skill
                patterns.append(self._nlp.make_doc(cleaned))

                escaped = re.escape(lowered)
                # Boundary-safe match across delimiters for symbolic tokens (C++, Node.js, CI/CD)
                boundary_re = re.compile(
                    rf"(?<![A-Za-z0-9_]){escaped}(?![A-Za-z0-9_])",
                    re.IGNORECASE,
                )
                self._alias_patterns.append((lowered, skill, boundary_re))

            if patterns:
                self._matcher.add(skill.slug, patterns)

    def normalize_term(self, term: str) -> CanonicalSkill | None:
        """Normalize a single raw skill label (e.g. `ReactJS`, `react`) to its canonical skill."""
        cleaned = re.sub(r"\s+", " ", term.strip().lower())
        if not cleaned:
            return None
        if cleaned in self._alias_lookup:
            return self._alias_lookup[cleaned]

        # Strip optional punctuation separator variants like react.js -> reactjs
        compact = cleaned.replace(".", "").replace("-", "").replace(" ", "")
        for alias, skill in self._alias_lookup.items():
            alias_compact = alias.replace(".", "").replace("-", "").replace(" ", "")
            if compact == alias_compact:
                return skill
        return None

    def extract_skills(
        self,
        text: str,
        *,
        extra_taxonomy: list[dict[str, Any]] | None = None,
        provenance: str = "resume_extracted",
    ) -> list[SkillMatch]:
        """Extract and normalize canonical skills deterministically from free text."""
        if not text or not text.strip():
            return []

        if extra_taxonomy:
            merged_map = {s.slug: s for s in self._base_taxonomy}
            for item in extra_taxonomy:
                parsed = CanonicalSkill.model_validate(item)
                merged_map[parsed.slug] = parsed
            extractor = SkillExtractor(nlp=self._nlp, taxonomy=list(merged_map.values()))
            return extractor.extract_skills(text, extra_taxonomy=None, provenance=provenance)

        doc = self._nlp(text)
        matched_aliases_by_slug: dict[str, set[str]] = {}

        for match_id, start, end in self._matcher(doc):
            slug = self._nlp.vocab.strings[match_id]
            matched_text = doc[start:end].text.strip()
            matched_aliases_by_slug.setdefault(slug, set()).add(matched_text)

        # Boundary-safe alias sweep captures slash-joined tokens like "ReactJS/Node.js" or "C++,SQL"
        for _alias_key, skill, pattern in self._alias_patterns:
            for m in pattern.finditer(text):
                matched_aliases_by_slug.setdefault(skill.slug, set()).add(m.group(0).strip())

        results: list[SkillMatch] = []
        for slug in sorted(matched_aliases_by_slug):
            skill = self._by_slug[slug]
            aliases = sorted(matched_aliases_by_slug[slug], key=lambda s: s.lower())
            results.append(
                SkillMatch(
                    canonicalName=skill.canonicalName,
                    slug=skill.slug,
                    category=skill.category,
                    matchedAliases=aliases,
                    provenance=provenance,
                )
            )
        return results
