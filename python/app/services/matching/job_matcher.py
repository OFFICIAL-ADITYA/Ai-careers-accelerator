"""Hybrid canonical skill overlap + MiniLM semantic similarity job matcher."""

from __future__ import annotations

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.schemas.jobs import JobMatchRequest, JobMatchResponse, JobMatchResultItem
from app.services.nlp.embeddings import EmbeddingEngine
from app.services.nlp.skill_extractor import SkillExtractor


def _tfidf_batch_similarity(query: str, docs: list[str]) -> list[float]:
    if not query.strip() or not docs:
        return [0.0 for _ in docs]
    try:
        vec = TfidfVectorizer(stop_words="english", max_features=1200)
        mat = vec.fit_transform([query, *docs])
        sims = cosine_similarity(mat[0:1], mat[1:])[0]
        return [round(max(0.0, min(1.0, float(s))), 4) for s in sims]
    except ValueError:
        return [0.0 for _ in docs]


def _normalize_skill_label(raw: str, extractor: SkillExtractor) -> str:
    canonical = extractor.normalize_term(raw)
    return canonical.canonicalName if canonical else raw.strip()


def match_jobs(
    payload: JobMatchRequest,
    *,
    skill_extractor: SkillExtractor,
    embedding_engine: EmbeddingEngine,
) -> JobMatchResponse:
    """Rank jobs deterministically using skill overlap (60%), MiniLM (30%), role/exp (10%)."""
    if not payload.candidateJobs:
        return JobMatchResponse(matches=[])

    normalized_user_skills = [
        _normalize_skill_label(s, skill_extractor) for s in payload.userSkills if s.strip()
    ]
    user_skill_set = {s.lower() for s in normalized_user_skills}

    user_text_parts = [
        payload.targetRoleTitle or "",
        ", ".join(normalized_user_skills),
        payload.userProfileSummary or "",
    ]
    user_query = " ".join(part.strip() for part in user_text_parts if part.strip())

    job_texts = [
        f"{job.title}. Required: {', '.join(job.requiredSkills)}. {job.description[:1200]}"
        for job in payload.candidateJobs
    ]

    if embedding_engine.is_loaded and user_query:
        semantic_scores = embedding_engine.batch_similarity(user_query, job_texts)
    else:
        semantic_scores = _tfidf_batch_similarity(user_query, job_texts)

    target_role_lower = (payload.targetRoleTitle or "").strip().lower()
    results: list[JobMatchResultItem] = []

    for idx, job in enumerate(payload.candidateJobs):
        job_skills = [
            _normalize_skill_label(s, skill_extractor) for s in job.requiredSkills if s.strip()
        ]
        if not job_skills and job.description:
            extracted_from_desc = skill_extractor.extract_skills(job.description)
            job_skills = [s.canonicalName for s in extracted_from_desc]

        matched: list[str] = []
        missing: list[str] = []
        for req_skill in job_skills:
            if req_skill.lower() in user_skill_set:
                if req_skill not in matched:
                    matched.append(req_skill)
            elif req_skill not in missing:
                missing.append(req_skill)

        skill_overlap = (len(matched) / len(job_skills)) if job_skills else 0.0
        sem_sim = semantic_scores[idx] if idx < len(semantic_scores) else 0.0

        role_match = 0.0
        if target_role_lower:
            role_haystack = " ".join([job.title, *job.targetRoles]).lower()
            target_tokens = [tok for tok in target_role_lower.split() if len(tok) > 2]
            if target_role_lower in role_haystack or any(
                tok in role_haystack for tok in target_tokens
            ):
                role_match = 0.7
        exp_match = 0.3 if job.experienceLevel == payload.experienceLevel else 0.15
        role_exp_score = min(1.0, role_match + exp_match)

        combined = (skill_overlap * 0.60 + sem_sim * 0.30 + role_exp_score * 0.10) * 100.0
        score_int = round(max(0.0, min(100.0, combined)))

        results.append(
            JobMatchResultItem(
                jobId=job.jobId,
                compatibilityScore=score_int,
                matchedSkills=matched,
                missingSkills=missing,
                skillOverlapPercent=round(skill_overlap * 100.0, 1),
                semanticSimilarity=sem_sim,
            )
        )

    results.sort(key=lambda item: (-item.compatibilityScore, -item.skillOverlapPercent, item.jobId))
    return JobMatchResponse(matches=results)
