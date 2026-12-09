"""Deterministic weighted ATS scoring (30/25/20/15/10), TF-IDF + MiniLM matching & coaching."""

from __future__ import annotations

import re

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.core.logging import get_logger
from app.schemas.common import TokenUsage
from app.schemas.resume import (
    BulletSuggestion,
    DimensionScore,
    FormattingIssue,
    LlmBulletSuggestionList,
    ResumeAnalyzeRequest,
    ResumeAnalyzeResponse,
    ScoreBreakdown,
)
from app.services.llm.base import LLMProvider
from app.services.llm.guardrails import detect_injection_attempts, wrap_untrusted_text
from app.services.llm.prompts import load_prompt
from app.services.nlp.embeddings import EmbeddingEngine
from app.services.nlp.skill_extractor import SkillExtractor
from app.services.parsers.base import ParsedResume

logger = get_logger("ats_scorer")

_STRONG_ACTION_VERBS = frozenset(
    {
        "achieved",
        "architected",
        "automated",
        "built",
        "created",
        "decreased",
        "delivered",
        "deployed",
        "designed",
        "developed",
        "engineered",
        "enhanced",
        "established",
        "implemented",
        "improved",
        "increased",
        "integrated",
        "launched",
        "led",
        "migrated",
        "optimized",
        "reduced",
        "refactored",
        "resolved",
        "scaled",
        "streamlined",
        "tested",
    }
)
_PASSIVE_PHRASES = (
    "responsible for",
    "worked on",
    "helped with",
    "assisted in",
    "duties included",
    "tasked with",
)
_QUANTIFIED_RE = re.compile(
    r"(?:\b\d+(?:\.\d+)?%|\$\d[\d,.]*|\b\d+x\b|\b\d+\+?\s*(?:ms|s|sec|users|requests|req/s|clients|projects|hours|days|months))",
    re.IGNORECASE,
)
_BULLET_PREFIX_RE = re.compile(r"^\s*(?:[-*•●◦▪]|\d+\.)\s*")
_STOPWORDS = frozenset(
    {
        "and",
        "the",
        "for",
        "with",
        "that",
        "this",
        "from",
        "have",
        "has",
        "will",
        "your",
        "about",
        "into",
        "more",
        "also",
        "role",
        "team",
        "work",
        "experience",
        "years",
        "strong",
        "ability",
        "using",
        "knowledge",
        "good",
        "candidate",
        "looking",
        "required",
        "preferred",
        "responsibilities",
        "qualifications",
    }
)

_WEAK_VERB_UPGRADES = {
    "worked on": "Engineered and delivered",
    "responsible for": "Owned end-to-end delivery of",
    "helped with": "Collaborated to implement",
    "assisted in": "Contributed to building and testing",
    "duties included": "Executed core improvements across",
    "tasked with": "Designed and shipped",
}


def _compute_tfidf_similarity(text_a: str, text_b: str) -> float:
    if not text_a.strip() or not text_b.strip():
        return 0.0
    try:
        vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=1500)
        matrix = vec.fit_transform([text_a, text_b])
        sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
        return max(0.0, min(1.0, sim))
    except ValueError:
        return 0.0


def _extract_jd_terms(jd_text: str, limit: int = 20) -> list[str]:
    tokens = re.findall(r"[A-Za-z][A-Za-z0-9.+#/-]{1,24}", jd_text)
    counts: dict[str, int] = {}
    canonical_case: dict[str, str] = {}
    for tok in tokens:
        cleaned = tok.strip(".,;:/-")
        low = cleaned.lower()
        if len(low) < 3 or low in _STOPWORDS:
            continue
        counts[low] = counts.get(low, 0) + 1
        canonical_case.setdefault(low, cleaned)
    ordered = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    return [canonical_case[k] for k, _ in ordered[:limit]]


def _extract_candidate_bullets(parsed: ParsedResume) -> list[str]:
    source = "\n".join(
        part for part in (parsed.sections.experience, parsed.sections.projects) if part
    )
    if not source.strip():
        source = parsed.rawText

    bullets: list[str] = []
    for line in source.splitlines():
        stripped = line.strip()
        if len(stripped) < 12:
            continue
        if _BULLET_PREFIX_RE.match(stripped) or (
            source != parsed.rawText and len(stripped.split()) >= 5
        ):
            clean_bullet = _BULLET_PREFIX_RE.sub("", stripped).strip()
            if clean_bullet and clean_bullet not in bullets:
                bullets.append(clean_bullet)
    return bullets


def _score_formatting(parsed: ParsedResume) -> tuple[int, list[FormattingIssue]]:
    metrics = parsed.layoutMetrics
    contacts = parsed.contactFlags
    score = 100
    issues: list[FormattingIssue] = []

    if metrics.isImageOnly:
        score -= 75
        issues.append(
            FormattingIssue(
                severity="high",
                code="IMAGE_ONLY_PDF",
                message="Document has minimal selectable text and appears scanned/image-only.",
            )
        )
    if metrics.isMultiColumn:
        score -= 18
        issues.append(
            FormattingIssue(
                severity="medium",
                code="MULTI_COLUMN_LAYOUT",
                message="Multi-column layout may scramble reading order in older ATS parsers.",
            )
        )
    if metrics.tableCount > 0:
        score -= 10
        issues.append(
            FormattingIssue(
                severity="medium",
                code="COMPLEX_TABLES",
                message=(
                    f"Detected {metrics.tableCount} table(s); avoid nesting core text in tables."
                ),
            )
        )
    if metrics.pageCount > 3:
        score -= 12
        issues.append(
            FormattingIssue(
                severity="low",
                code="EXCESSIVE_LENGTH",
                message=f"Resume spans {metrics.pageCount} pages; aim for 1-2 pages.",
            )
        )
    if metrics.wordCount < 100 and not metrics.isImageOnly:
        score -= 20
        issues.append(
            FormattingIssue(
                severity="medium",
                code="INSUFFICIENT_DETAIL",
                message=("Resume has fewer than 100 words; expand project and experience details."),
            )
        )
    if not contacts.hasEmail:
        score -= 8
        issues.append(
            FormattingIssue(
                severity="medium",
                code="MISSING_EMAIL",
                message="No email address detected in contact header.",
            )
        )
    if not contacts.hasPhone:
        score -= 6
        issues.append(
            FormattingIssue(
                severity="low",
                code="MISSING_PHONE",
                message="No phone number detected in contact header.",
            )
        )

    return max(0, min(100, score)), issues


def _score_sections(parsed: ParsedResume) -> int:
    secs = parsed.sections
    score = 0
    if secs.summary:
        score += 15
    if secs.skills:
        score += 22
    if secs.experience:
        score += 28
    if secs.projects:
        score += 15
    if secs.education:
        score += 15
    if secs.certifications:
        score += 5
    return max(0, min(100, score))


def _score_experience_and_bullets(parsed: ParsedResume) -> tuple[int, list[dict[str, str]]]:
    bullets = _extract_candidate_bullets(parsed)
    if not bullets:
        base = 25 if (parsed.sections.experience or parsed.sections.projects) else 10
        return base, []

    strong_count = 0
    quantified_count = 0
    weak_candidates: list[dict[str, str]] = []

    for bullet in bullets:
        words = bullet.split()
        first_word = words[0].lower().strip(".,;:") if words else ""
        lowered = bullet.lower()
        has_strong_verb = first_word in _STRONG_ACTION_VERBS
        has_metric = bool(_QUANTIFIED_RE.search(bullet))
        passive_match = next((p for p in _PASSIVE_PHRASES if p in lowered), None)

        if has_strong_verb and not passive_match:
            strong_count += 1
        if has_metric:
            quantified_count += 1

        if passive_match or not has_metric or not has_strong_verb:
            reasons: list[str] = []
            if passive_match:
                reasons.append(f"uses passive phrasing ('{passive_match}')")
            elif not has_strong_verb:
                reasons.append("does not start with a strong action verb")
            if not has_metric:
                reasons.append("lacks measurable impact or scale metrics")
            weak_candidates.append(
                {
                    "snippet": bullet[:220],
                    "issue": "Bullet " + " and ".join(reasons) + ".",
                }
            )

    total = len(bullets)
    volume_score = min(30.0, total * 6.0)
    verb_score = (strong_count / total) * 35.0
    metric_score = (quantified_count / total) * 35.0
    overall = round(max(0.0, min(100.0, volume_score + verb_score + metric_score)))
    return overall, weak_candidates[:4]


def _deterministic_bullet_suggestions(
    weak_candidates: list[dict[str, str]],
    missing_keywords: list[str],
) -> list[BulletSuggestion]:
    suggestions: list[BulletSuggestion] = []
    keyword_hint = (
        ", ".join(missing_keywords[:2]) if missing_keywords else "relevant system metrics"
    )
    for item in weak_candidates[:4]:
        snippet = item["snippet"]
        improved = snippet
        lowered = snippet.lower()
        replaced = False
        for passive, active in _WEAK_VERB_UPGRADES.items():
            if lowered.startswith(passive):
                improved = f"{active} {snippet[len(passive) :].lstrip(' :-')}"
                replaced = True
                break
        if not replaced:
            improved = f"Designed and delivered {snippet[0].lower()}{snippet[1:]}"
        improved = improved.rstrip(".")
        if not _QUANTIFIED_RE.search(improved):
            improved = (
                f"{improved}, improving reliability and performance by [X%] (using {keyword_hint})."
            )
        else:
            improved = f"{improved}."

        suggestions.append(
            BulletSuggestion(
                originalSnippet=snippet,
                issue=item["issue"],
                improvedSuggestion=improved,
            )
        )
    return suggestions


def _has_configured_llm_key(llm_provider: LLMProvider | None) -> bool:
    if llm_provider is None:
        return False
    api_key = getattr(llm_provider, "_api_key", "")
    client = getattr(llm_provider, "_client", None)
    return bool(client is not None or (isinstance(api_key, str) and api_key.strip()))


async def analyze_resume(
    request: ResumeAnalyzeRequest,
    *,
    skill_extractor: SkillExtractor,
    embedding_engine: EmbeddingEngine,
    llm_provider: LLMProvider | None = None,
) -> ResumeAnalyzeResponse:
    """Compute deterministic ATS score breakdown and optional guarded LLM bullet suggestions."""
    parsed = request.parsedResume
    canonical_dicts = [c.model_dump() for c in request.canonicalSkills]
    extracted_skills = skill_extractor.extract_skills(
        parsed.rawText,
        extra_taxonomy=canonical_dicts or None,
        provenance="resume_extracted",
    )
    extracted_slugs = {s.slug for s in extracted_skills}
    extracted_names = {s.canonicalName.lower(): s.canonicalName for s in extracted_skills}

    jd_clean = (request.jobDescription or "").strip()
    is_job_specific = len(jd_clean) >= 20
    analysis_mode = "job_specific" if is_job_specific else "general_quality"

    injections = detect_injection_attempts(parsed.rawText)
    if jd_clean:
        injections.extend(detect_injection_attempts(jd_clean))
    if injections:
        logger.warning(
            "Prompt injection pattern detected in untrusted resume/JD input",
            extra={"patterns": sorted(set(injections))},
        )

    matched_keywords: list[str] = []
    missing_keywords: list[str] = []

    if is_job_specific:
        jd_skills = skill_extractor.extract_skills(
            jd_clean,
            extra_taxonomy=canonical_dicts or None,
        )
        jd_skill_slugs = {s.slug: s.canonicalName for s in jd_skills}

        if jd_skill_slugs:
            matched_skills = [
                name for slug, name in jd_skill_slugs.items() if slug in extracted_slugs
            ]
            missing_skills = [
                name for slug, name in jd_skill_slugs.items() if slug not in extracted_slugs
            ]
            skills_score = round((len(matched_skills) / len(jd_skill_slugs)) * 100)
        else:
            matched_skills = []
            missing_skills = []
            skills_score = min(100, len(extracted_skills) * 12)

        jd_terms = _extract_jd_terms(jd_clean, limit=18)
        raw_lower = parsed.rawText.lower()
        matched_lex = [term for term in jd_terms if term.lower() in raw_lower]
        missing_lex = [term for term in jd_terms if term.lower() not in raw_lower]

        lexical_ratio = len(matched_lex) / len(jd_terms) if jd_terms else 0.0
        tfidf_sim = _compute_tfidf_similarity(parsed.rawText, jd_clean)
        semantic_sim = (
            embedding_engine.cosine_similarity(parsed.rawText[:3000], jd_clean[:3000])
            if embedding_engine.is_loaded
            else tfidf_sim
        )
        kw_raw = (lexical_ratio * 0.50 + tfidf_sim * 0.25 + semantic_sim * 0.25) * 100.0
        kw_score = round(max(0.0, min(100.0, kw_raw)))

        # Prioritize canonical skill names in keyword chips, supplemented by top JD terms
        matched_keywords = list(dict.fromkeys([*matched_skills, *matched_lex]))[:15]
        missing_keywords = list(dict.fromkeys([*missing_skills, *missing_lex]))[:15]
    else:
        role_targets = [r.strip() for r in request.targetRoleSkills if r.strip()]
        if role_targets:
            matched_role = [
                target
                for target in role_targets
                if target.lower() in extracted_names or target.lower() in parsed.rawText.lower()
            ]
            missing_role = [target for target in role_targets if target not in matched_role]
            skills_score = round((len(matched_role) / len(role_targets)) * 100)
            matched_keywords = matched_role[:15]
            missing_keywords = missing_role[:15]
        else:
            skills_score = min(100, round((len(extracted_skills) / 10) * 100))
            matched_keywords = [s.canonicalName for s in extracted_skills[:15]]
            missing_keywords = []

        # General quality measures domain breadth, vocabulary clarity & specificity
        vocab_words = [w for w in parsed.rawText.split() if len(w) >= 3]
        unique_ratio = len({w.lower() for w in vocab_words}) / max(1, len(vocab_words))
        target_alignment = (
            (len(matched_keywords) / len(role_targets))
            if role_targets
            else min(1.0, len(extracted_skills) / 8.0)
        )
        kw_raw = (target_alignment * 0.65 + min(1.0, unique_ratio * 1.4) * 0.35) * 100.0
        kw_score = round(max(0.0, min(100.0, kw_raw)))

    format_score, formatting_issues = _score_formatting(parsed)
    section_score = _score_sections(parsed)
    exp_score, weak_candidates = _score_experience_and_bullets(parsed)

    # Zero out keyword/skills credit if scanned image-only PDF had virtually no selectable text
    if parsed.layoutMetrics.isImageOnly:
        kw_score = min(kw_score, 10)
        skills_score = min(skills_score, 10)

    estimated_ats_score = round(
        kw_score * 0.30
        + skills_score * 0.25
        + format_score * 0.20
        + exp_score * 0.15
        + section_score * 0.10
    )
    estimated_ats_score = max(0, min(100, estimated_ats_score))

    token_usage = TokenUsage()
    bullet_suggestions: list[BulletSuggestion] = []
    if weak_candidates:
        if request.enableLlmSuggestions and _has_configured_llm_key(llm_provider):
            try:
                assert llm_provider is not None
                bullet_block = "\n".join(
                    f"- {item['snippet']} (Issue: {item['issue']})" for item in weak_candidates
                )
                target_ctx = ", ".join(missing_keywords[:6]) or (
                    request.targetRoleTitle or "Software Engineering"
                )
                wrapped_bullets = wrap_untrusted_text(bullet_block, label="resume_bullets")
                user_prompt = (
                    f"Target keywords/role context: {target_ctx}\n\n"
                    f"Weak resume bullets to improve:\n{wrapped_bullets}"
                )
                llm_res = await llm_provider.generate_structured(
                    system_prompt=load_prompt("resume_suggestions"),
                    user_prompt=user_prompt,
                    schema=LlmBulletSuggestionList,
                    temperature=0.2,
                )
                bullet_suggestions = llm_res.data.suggestions[:4]
                token_usage = llm_res.usage
            except Exception as exc:
                logger.warning(
                    "Falling back to deterministic bullet suggestions after LLM failure",
                    extra={"errorType": type(exc).__name__},
                )
                bullet_suggestions = _deterministic_bullet_suggestions(
                    weak_candidates, missing_keywords
                )
        else:
            bullet_suggestions = _deterministic_bullet_suggestions(
                weak_candidates, missing_keywords
            )

    return ResumeAnalyzeResponse(
        analysisMode=analysis_mode,
        estimatedAtsScore=estimated_ats_score,
        scoreBreakdown=ScoreBreakdown(
            keywordRelevance=DimensionScore(score=kw_score, weight=0.30),
            skillsCompatibility=DimensionScore(score=skills_score, weight=0.25),
            formattingParseability=DimensionScore(score=format_score, weight=0.20),
            experienceRelevance=DimensionScore(score=exp_score, weight=0.15),
            sectionCompleteness=DimensionScore(score=section_score, weight=0.10),
        ),
        extractedSkills=extracted_skills,
        matchedKeywords=matched_keywords,
        missingKeywords=missing_keywords,
        formattingIssues=formatting_issues,
        bulletSuggestions=bullet_suggestions,
        injectionDetected=bool(injections),
        tokenUsage=token_usage,
    )
