# Engineering Backlog & Development Tasks — NextOfSkill

> **Document Status:** Planning & Documentation Phase (Ready for Phase 1 Kickoff)  
> **Task Count:** 56 Implementation Tasks across Phases 1–15 (Phase 0 Documentation Complete)  
> **Rule:** No Phase 1–15 implementation tasks are marked complete during the planning phase.

---

## 1. Critical Path & Parallelization Guide

- **Critical Path (Sequential Spine):**
  `TASK-001..004 (Env/Docker)` → `TASK-010..013 (Backend Core)` → `TASK-015..018 (Auth/RBAC)` → `TASK-019..022 (Python Service)` → `TASK-023..025 (Resume & ATS)` → `TASK-026..028 (Skill Gap)` → `TASK-041..042 (CRS)` → `TASK-043 (Dashboard)` → `TASK-049..056 (Testing & Release)`
- **Independent Parallel Streams (After Phase 3/4 Auth & Shell are ready):**
  - Stream A: Frontend UI Shell & Auth Screens (`TASK-005..009`)
  - Stream B: Job Recommendation & Application Tracker (`TASK-029..031`, `TASK-044`)
  - Stream C: Assessment Engine (`TASK-035..037`)
  - Stream D: AI Mock Interviews (`TASK-032..034`) & Learning Roadmap (`TASK-038..040`)

---

## Phase 0: Planning and Documentation (Completed)
- **TASK-000:** Inspect workspace, create empty `frontend/`, `backend/`, `python/` directories, and author all 11 canonical planning documents (`PRD.md`, `DESIGN.md`, `TECH_STACK.md`, `TASKS.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `USER_FLOWS.md`, `ACCEPTANCE_CRITERIA.md`, `README.md`, `.env.example`). `[x]`

---

## Phase 1: Project Initialization and Development Environment

- [x] **TASK-001** — **Verify Dependency Compatibility & Initialize `frontend/`, `backend/`, `python/` Skeletons**
  - **Linked Reqs:** `NFR-010` | **Directory:** `frontend/`, `backend/`, `python/`
  - **Expected Files:** `frontend/package.json`, `backend/package.json`, `python/requirements.txt`, `python/pyproject.toml`
  - **Dependencies:** `TASK-000` | **Priority:** P0 | **Complexity:** S
  - **Deliverables:** Validated, compatible package manifests (React + Vite, Express + Mongoose, FastAPI + CPU PyTorch + spaCy) with ESLint/Prettier and Ruff configured.
  - **AC Refs:** `AC-042`
  - **Verification:** Run `npm run lint` in `frontend/` and `backend/`; run `ruff check .` in `python/`.

- [ ] **TASK-002** — **Create Docker & Docker Compose Local Orchestration**
  - **Linked Reqs:** `NFR-006`, `NFR-010` | **Directory:** root, `frontend/`, `backend/`, `python/`
  - **Expected Files:** `docker-compose.yml`, `backend/Dockerfile`, `python/Dockerfile`, `frontend/Dockerfile`
  - **Dependencies:** `TASK-001` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Single `docker compose up` environment running MongoDB, MinIO (S3 dev), Mailpit, `backend`, `python`, and `frontend`.
  - **AC Refs:** `AC-042`
  - **Verification:** `docker compose config` validates cleanly and all containers reach healthy state.

- [x] **TASK-003** — **Create Service-Specific `.env` Templates & Fail-Fast Config Loaders**
  - **Linked Reqs:** `NFR-008` | **Directory:** `frontend/`, `backend/`, `python/`
  - **Expected Files:** `backend/src/config/env.js`, `python/app/core/config.py`, service `.env.example` files
  - **Dependencies:** `TASK-001` | **Priority:** P0 | **Complexity:** S
  - **Deliverables:** Zod (`backend`) and Pydantic BaseSettings (`python`) env validators ensuring missing secrets crash fast on startup.
  - **AC Refs:** `AC-033`
  - **Verification:** Start services with missing required env var and verify descriptive startup failure.

- [ ] **TASK-004** — **Configure GitHub Actions CI Pipeline**
  - **Linked Reqs:** `NFR-010`, `NFR-011` | **Directory:** `.github/workflows/`
  - **Expected Files:** `.github/workflows/ci.yml`
  - **Dependencies:** `TASK-001` | **Priority:** P1 | **Complexity:** S
  - **Deliverables:** Automated lint, format check, unit/integration test triggers on PRs.
  - **AC Refs:** `AC-041`
  - **Verification:** Push test branch and verify workflow passes.

---

## Phase 2: Frontend Foundation

- [x] **TASK-005** — **Configure Tailwind CSS, Design Tokens (Light/Dark) & Shadcn UI Primitives**
  - **Linked Reqs:** `NFR-007`, `NFR-013` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/tailwind.config.js`, `frontend/src/styles/globals.css`, `frontend/src/components/ui/*`
  - **Dependencies:** `TASK-001` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Indigo/violet + neutral color tokens from `DESIGN.md`, `Inter`/`JetBrains Mono` typography, accessible Shadcn primitives.
  - **AC Refs:** `AC-037`, `AC-038`
  - **Verification:** Visual check in light/dark mode + contrast ratio audit >= 4.5:1.

- [x] **TASK-006** — **Build Redux Toolkit Store, TanStack Query Client & Axios Silent-Refresh Interceptor**
  - **Linked Reqs:** `FR-003`, `NFR-008` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/app/store.js`, `frontend/src/app/queryClient.js`, `frontend/src/lib/axios.js`, `frontend/src/features/auth/authSlice.js`
  - **Dependencies:** `TASK-005` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Single-flight token refresh queue preventing parallel `401` stampedes.
  - **AC Refs:** `AC-003`
  - **Verification:** Vitest unit test mocking `401` response and asserting single `/auth/refresh` replay.

- [x] **TASK-007** — **Build Responsive AppShell, Collapsible Sidebar, TopNavbar & Common State Components**
  - **Linked Reqs:** `NFR-007`, `NFR-013` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/components/layout/AppShell.jsx`, `Sidebar.jsx`, `TopNavbar.jsx`, `frontend/src/components/common/EmptyState.jsx`, `SkeletonCard.jsx`, `ErrorBoundary.jsx`
  - **Dependencies:** `TASK-005` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Keyboard-accessible navigation, mobile drawer, skip-to-content link, reduced-motion support.
  - **AC Refs:** `AC-037`, `AC-038`
  - **Verification:** Keyboard Tab navigation check across `320px`, `768px`, and `1440px` viewports.

- [x] **TASK-008** — **Implement Public Landing Page & Protected Route Guards**
  - **Linked Reqs:** `FR-005`, `NFR-003` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/pages/LandingPage.jsx`, `frontend/src/app/router.jsx`
  - **Dependencies:** `TASK-006`, `TASK-007` | **Priority:** P1 | **Complexity:** M
  - **Deliverables:** Landing page aligned with `DESIGN.md`, lazy-loaded routes, `ProtectedRoute`, `VerifiedRoute`, `AdminRoute`.
  - **AC Refs:** `AC-005`, `AC-036`
  - **Verification:** Unauthenticated visit to `/dashboard` redirects cleanly to `/login`.

- [x] **TASK-009** — **Build Notification Bell Dropdown & In-App Notification Center** (Frontend UI & RTL verified; live API integration awaits `TASK-012`/`TASK-017`)
  - **Linked Reqs:** `FR-063` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/notifications/*`
  - **Dependencies:** `TASK-007`, `TASK-012` | **Priority:** P2 | **Complexity:** S
  - **Deliverables:** Unread badge count, mark-as-read mutation, deep links to completed analyses/roadmaps.
  - **AC Refs:** `AC-030`
  - **Verification:** RTL test verifying unread badge updates on mark-read.

---

## Phase 3: Backend Foundation

- [x] **TASK-010** — **Configure Express App, Helmet, CORS Allowlist, Pino Logger & Request ID Tracing**
  - **Linked Reqs:** `NFR-008`, `NFR-009`, `NFR-012` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/app.js`, `backend/src/server.js`, `backend/src/config/logger.js`, `backend/src/middleware/requestId.middleware.js`
  - **Dependencies:** `TASK-003` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Hardened Express middleware stack with PII redaction and `X-Request-Id` propagation.
  - **AC Refs:** `AC-033`, `AC-034`
  - **Verification:** Supertest check verifying security headers, CORS rejection on unknown origin, and `meta.requestId`.

- [x] **TASK-011** — **Implement MongoDB Connection Manager, Core Error Handler & Zod Validation Middleware**
  - **Linked Reqs:** `NFR-005`, `NFR-010` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/config/db.js`, `backend/src/utils/AppError.js`, `backend/src/middleware/error.middleware.js`, `backend/src/middleware/validate.middleware.js`
  - **Dependencies:** `TASK-010` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Standardized JSON envelope (`API_DOCUMENTATION.md` §1.1) and graceful shutdown on `SIGTERM`.
  - **AC Refs:** `AC-035`
  - **Verification:** Supertest tests confirming `400 VALIDATION_ERROR` format and no leaked stack traces in production mode.

- [x] **TASK-012** — **Author Mongoose Models & Indexes for All 26 MVP Collections**
  - **Linked Reqs:** `NFR-006`, `NFR-008` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/models/*.model.js` (26 files)
  - **Dependencies:** `TASK-011` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Exact schema fields, enums, validation rules, `select: false` protections, and compound/TTL indexes from `DATABASE_SCHEMA.md`.
  - **AC Refs:** `AC-033`, `AC-035`
  - **Verification:** Integration test initializing models against MongoDB and verifying `createIndexes()` succeeds without warnings.

- [x] **TASK-013** — **Implement Private Object Storage Client, Multer Validator & Python Internal HTTP Client**
  - **Linked Reqs:** `FR-010`, `NFR-005`, `NFR-008` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/config/storage.js`, `backend/src/middleware/upload.middleware.js`, `backend/src/clients/pythonAi.client.js`, `backend/src/clients/email.client.js`
  - **Dependencies:** `TASK-011` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Magic-byte PDF/DOCX validator, S3/R2/MinIO adapter, `X-Internal-Token` client with timeouts/retries.
  - **AC Refs:** `AC-008`, `AC-034`
  - **Verification:** Unit tests rejecting disguised `.exe` renamed to `.pdf` and verifying `X-Internal-Token` header injection.

- [x] **TASK-014** — **Seed Canonical `career_roles`, `skills`, Demo `jobs` & Verified `assessments`**
  - **Linked Reqs:** `FR-017`, `FR-018`, `FR-026`, `FR-034` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/scripts/seed.js`, `backend/src/data/*.json`
  - **Dependencies:** `TASK-012` | **Priority:** P1 | **Complexity:** M
  - **Deliverables:** Idempotent seed script creating >=6 target career roles, >=120 normalized skills, >=15 clearly labeled demo jobs (`isDemoData: true`), and >=4 verified assessments.
  - **AC Refs:** `AC-012`, `AC-015`, `AC-021`
  - **Verification:** Run seed script twice and assert idempotency (zero duplicate documents).

---

## Phase 4: Authentication and Authorization

- [x] **TASK-015** — **Implement Auth Backend (Register, Verify Email, Login, Refresh Rotation, Logout, Password Reset)**
  - **Linked Reqs:** `FR-001`, `FR-002`, `FR-003`, `FR-004`, `NFR-008` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/auth/*`
  - **Dependencies:** `TASK-012`, `TASK-013` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** All `/api/v1/auth/*` routes (including `/resend-verification`), bcrypt (>=12 rounds), SHA-256 hashed refresh/reset tokens, per-account lockout (`failedLoginAttempts`, `lockoutUntil`), token reuse family revocation, auth rate limiters.
  - **AC Refs:** `AC-001`, `AC-002`, `AC-003`, `AC-004`
  - **Verification:** Supertest suite covering signup, unverified login block, refresh rotation, and reuse attack revocation.

- [x] **TASK-016** — **Implement Auth, RBAC & Ownership Middleware (IDOR Prevention)**
  - **Linked Reqs:** `FR-005`, `NFR-008` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/middleware/auth.middleware.js`, `rbac.middleware.js`, `ownership.middleware.js`
  - **Dependencies:** `TASK-015` | **Priority:** P0 | **Complexity:** S
  - **Deliverables:** Strict separation of `user`/`admin` security roles from `careerProfileType`, active status & `passwordChangedAt` JWT revocation check, and reusable ownership assertions.
  - **AC Refs:** `AC-005`, `AC-033`
  - **Verification:** Supertest IDOR tests ensuring User A gets `403`/`404` on User B resources.

- [x] **TASK-017** — **Implement User Onboarding, Profile, Data Export & Account Deletion Backend**
  - **Linked Reqs:** `FR-006`, `FR-007`, `FR-008`, `FR-009` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/users/*`
  - **Dependencies:** `TASK-016` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** `/api/v1/users/me*` endpoints including cascading deletion of S3 objects + DB collections + anonymized audit log.
  - **AC Refs:** `AC-006`, `AC-007`
  - **Verification:** Integration test confirming deleted user's resumes and tokens are purged completely.

- [x] **TASK-018** — **Build Frontend Auth, Onboarding & Profile/Settings Pages**
  - **Linked Reqs:** `FR-001`..`FR-009` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/auth/*`, `frontend/src/features/onboarding/*`, `frontend/src/features/profile/*`
  - **Dependencies:** `TASK-006`, `TASK-008`, `TASK-015`, `TASK-017` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Login, Register, Verify Email, Forgot/Reset Password, 3-step Onboarding Wizard, Settings/Export/Delete modals.
  - **AC Refs:** `AC-001`..`AC-007`
  - **Verification:** RTL form validation tests + E2E signup-to-onboarding flow.

---

## Phase 5: Python AI Service Foundation

- [x] **TASK-019** — **Initialize FastAPI App, `X-Internal-Token` Security, Logging & `/internal/v1/health`**
  - **Linked Reqs:** `NFR-008`, `NFR-012` | **Directory:** `python/`
  - **Expected Files:** `python/app/main.py`, `python/app/core/security.py`, `python/app/core/logging.py`, `python/app/api/v1/health.py`
  - **Dependencies:** `TASK-003` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Constant-time internal token guard, lifespan preloading of spaCy (`en_core_web_sm`) and `all-MiniLM-L6-v2`.
  - **AC Refs:** `AC-034`, `AC-042`
  - **Verification:** Pytest + HTTPX test asserting `401` without `X-Internal-Token` and `200` on `/internal/v1/health`.

- [x] **TASK-020** — **Build Provider-Independent `LLMProvider` Abstraction (Gemini + OpenAI) & Guardrails**
  - **Linked Reqs:** `NFR-005`, `NFR-009`, `NFR-014` | **Directory:** `python/`
  - **Expected Files:** `python/app/services/llm/base.py`, `gemini_provider.py`, `openai_provider.py`, `guardrails.py`, `python/app/services/llm/prompts/*`
  - **Dependencies:** `TASK-019` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Structured JSON mode, retry/backoff, 25s timeout, token metering metadata, PII scrubber, `<untrusted_*>` prompt injection delimiters, versioned prompts.
  - **AC Refs:** `AC-032`, `AC-034`
  - **Verification:** Pytest with mocked SDK responses testing malformed JSON retry and prompt-injection neutralization.

- [x] **TASK-021** — **Build Deterministic PDF/DOCX Document Parsers & Layout Diagnostics**
  - **Linked Reqs:** `FR-011`, `FR-012` | **Directory:** `python/`
  - **Expected Files:** `python/app/services/parsers/pdf_parser.py`, `docx_parser.py`, `base.py`
  - **Dependencies:** `TASK-019` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** `DocumentParser` interface (PyMuPDF + python-docx), section detector, multi-column & image-only PDF detector.
  - **AC Refs:** `AC-008`, `AC-009`
  - **Verification:** Pytest fixtures covering 1-col PDF, 2-col PDF, scanned image PDF, and DOCX resumes.

- [x] **TASK-022** — **Build NLP Canonical Skill Normalizer & Embedding Engine**
  - **Linked Reqs:** `FR-017`, `FR-022` | **Directory:** `python/`
  - **Expected Files:** `python/app/services/nlp/skill_extractor.py`, `python/app/data/skill_taxonomy.json`
  - **Dependencies:** `TASK-019` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** spaCy PhraseMatcher + alias normalizer + SentenceTransformer cosine similarity utility.
  - **AC Refs:** `AC-011`
  - **Verification:** Pytest verifying `ReactJS` / `React.js` / `react` normalize to canonical `React`.

---

## Phase 6: Resume Analyzer and ATS Scoring

- [x] **TASK-023** — **Implement Python `/internal/v1/resume/parse` & `/analyze` with Deterministic ATS Algorithm**
  - **Linked Reqs:** `FR-011`..`FR-015`, `NFR-014` | **Directory:** `python/`
  - **Expected Files:** `python/app/api/v1/resume.py`, `python/app/services/scoring/ats_scorer.py`, `python/app/schemas/resume.py`
  - **Dependencies:** `TASK-020`, `TASK-021`, `TASK-022` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Exact 30/25/20/15/10 weighted deterministic scorer, general vs JD mode flag, TF-IDF + MiniLM keyword match, guarded LLM bullet suggestions.
  - **AC Refs:** `AC-009`, `AC-010`
  - **Verification:** Pytest asserting identical inputs yield exact identical `estimatedAtsScore` across repeated runs.

- [x] **TASK-024** — **Implement Backend Resume Upload, Async Analysis Orchestration & Version Comparison**
  - **Linked Reqs:** `FR-010`..`FR-016`, `NFR-002` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/resumes/*`
  - **Dependencies:** `TASK-013`, `TASK-016`, `TASK-023` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** `POST /resumes/upload` (`202 Accepted`), concurrency-capped background Python dispatch + stale-job reaper (`120s`), `user_skills` extraction sync, `GET /resumes/compare`, notification trigger.
  - **AC Refs:** `AC-008`, `AC-009`, `AC-010`
  - **Verification:** Supertest integration test uploading fixture PDF and polling until `completed`.

- [x] **TASK-025** — **Build Frontend Resume Upload, Polling Progress, ATS Report & Version Diff UI**
  - **Linked Reqs:** `FR-010`..`FR-016` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/resumes/*`
  - **Dependencies:** `TASK-007`, `TASK-024` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Drag-and-drop uploader, optional JD input, 5-pillar breakdown bars, missing keyword chips, weak-bullet before/after cards, version comparison view.
  - **AC Refs:** `AC-008`, `AC-009`, `AC-010`
  - **Verification:** RTL tests + Playwright upload-to-ATS-report test.

---

## Phase 7: Skill Gap Analysis

- [x] **TASK-026** — **Implement Python `/internal/v1/skills/gap-analysis` Engine**
  - **Linked Reqs:** `FR-018`..`FR-021` | **Directory:** `python/`
  - **Expected Files:** `python/app/api/v1/skills.py`, `python/app/schemas/skills.py`
  - **Dependencies:** `TASK-022` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Priority ranking separating mandatory vs optional gaps, compatibility %, and tailored capstone project ideas.
  - **AC Refs:** `AC-011`, `AC-012`
  - **Verification:** Pytest verifying mandatory missing skills outrank optional missing skills.

- [x] **TASK-027** — **Implement Backend Skill Provenance & Gap Analysis Endpoints**
  - **Linked Reqs:** `FR-017`..`FR-021` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/skills/*`
  - **Dependencies:** `TASK-014`, `TASK-016`, `TASK-026` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** `/api/v1/skills/*` routes preserving provenance hierarchy (`assessment_verified` never downgraded by `resume_extracted`).
  - **AC Refs:** `AC-011`, `AC-012`, `AC-013`
  - **Verification:** Supertest verifying provenance upgrade/preservation rules.

- [x] **TASK-028** — **Build Frontend Skill Gap Radar Visualization, Provenance Matrix & Project Cards**
  - **Linked Reqs:** `FR-018`..`FR-021` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/skills/*`
  - **Dependencies:** `TASK-007`, `TASK-027` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Role switcher, Recharts radar/bar comparison, provenance badges, priority gap table.
  - **AC Refs:** `AC-012`, `AC-013`
  - **Verification:** RTL rendering test with mocked gap dataset.

---

## Phase 8: Internship and Job Recommendation

- [x] **TASK-029** — **Implement Python `/internal/v1/jobs/match` Hybrid Content + Semantic Matcher**
  - **Linked Reqs:** `FR-022`, `FR-023` | **Directory:** `python/`
  - **Expected Files:** `python/app/api/v1/jobs.py`, `python/app/services/matching/job_matcher.py`, `python/app/schemas/jobs.py`
  - **Dependencies:** `TASK-022` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Normalized skill overlap + MiniLM cosine similarity scorer returning `compatibilityScore`, `matchedSkills`, `missingSkills`.
  - **AC Refs:** `AC-014`
  - **Verification:** Pytest ranking relevant backend jobs higher than unrelated marketing jobs.

- [x] **TASK-030** — **Implement Backend Job Feed Adapter, Cached Recommendations & Saved Jobs**
  - **Linked Reqs:** `FR-022`..`FR-027` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/jobs/*`, `backend/src/clients/jobFeed.client.js`
  - **Dependencies:** `TASK-014`, `TASK-016`, `TASK-029` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** `/api/v1/jobs/*` with multi-facet filters, `job_recommendations` TTL caching, `isDemoData` banner flagging, authorized API adapter stub/hook.
  - **AC Refs:** `AC-014`, `AC-015`, `AC-016`
  - **Verification:** Supertest filtering by `opportunityType=internship&workMode=remote` and verifying `isDemoData` flag.

- [x] **TASK-031** — **Build Frontend Internship & Job Discovery Feed with Compatibility Breakdown**
  - **Linked Reqs:** `FR-022`..`FR-027` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/jobs/*`
  - **Dependencies:** `TASK-007`, `TASK-030` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Filter rail, demo dataset disclosure banner, job cards with match % & missing skill chips, Save & Track Applied buttons.
  - **AC Refs:** `AC-014`, `AC-015`, `AC-016`
  - **Verification:** RTL filter interaction & bookmark optimistic update tests.

---

## Phase 9: AI Mock Interviews

- [x] **TASK-032** — **Implement Python `/internal/v1/interviews/generate` & `/evaluate` Rubric Engine**
  - **Linked Reqs:** `FR-028`..`FR-032`, `NFR-014` | **Directory:** `python/`
  - **Expected Files:** `python/app/api/v1/interviews.py`, `python/app/services/interview_engine.py`, `python/app/schemas/interviews.py`
  - **Dependencies:** `TASK-020` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Contextual question generator + 6-dimension rubric evaluator + adaptive follow-up decision.
  - **AC Refs:** `AC-017`, `AC-018`, `AC-019`
  - **Verification:** Pytest validating Pydantic rubric constraints (0–10 per dimension) & prompt-injection resistance.

- [x] **TASK-033** — **Implement Backend Mock Interview Session Lifecycle & Quota Controls**
  - **Linked Reqs:** `FR-028`..`FR-032` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/interviews/*`
  - **Dependencies:** `TASK-016`, `TASK-032` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** `/api/v1/interviews/*` endpoints (including `/pause` & `/resume`), `ai_usage_logs` recording, daily AI quota enforcement.
  - **AC Refs:** `AC-017`, `AC-018`, `AC-019`
  - **Verification:** Supertest creating session, submitting answers, completing session, and checking `429` quota guard.

- [x] **TASK-034** — **Build Frontend Mock Interview Configurator, Runner & Feedback Review UI**
  - **Linked Reqs:** `FR-028`..`FR-032` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/interviews/*`
  - **Dependencies:** `TASK-007`, `TASK-033` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Setup form, practice simulation badge for company interviews, draft-preserving answer editor, 6-axis rubric feedback view, history list.
  - **AC Refs:** `AC-017`, `AC-018`, `AC-019`
  - **Verification:** RTL test verifying draft preservation and rubric display.

---

## Phase 10: AI Assessment Engine

- [x] **TASK-035** — **Implement Python `/internal/v1/assessments/evaluate` & Validated Draft Generator**
  - **Linked Reqs:** `FR-034`..`FR-038`, `NFR-014` | **Directory:** `python/`
  - **Expected Files:** `python/app/api/v1/assessments.py`, `python/app/services/assessment_engine.py`, `python/app/schemas/assessments.py`
  - **Dependencies:** `TASK-020` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** 100% deterministic answer-key grading + weak-topic calculator + structural validator for AI-drafted admin questions.
  - **AC Refs:** `AC-020`, `AC-021`, `AC-022`
  - **Verification:** Pytest checking exact grading accuracy and rejection of invalid/duplicate option drafts.

- [x] **TASK-036** — **Implement Backend Timed Assessment Runner, Adaptive Selection & Skill Verification**
  - **Linked Reqs:** `FR-034`..`FR-038` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/assessments/*`
  - **Dependencies:** `TASK-014`, `TASK-016`, `TASK-035` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Answer-key stripping on `/start`, server-side expiry check, `409` duplicate submit block, atomic upgrade of `user_skills` to `assessment_verified`.
  - **AC Refs:** `AC-020`, `AC-021`, `AC-022`
  - **Verification:** Supertest confirming answer keys are absent on `/start` and duplicate `/submit` returns `409`.

- [x] **TASK-037** — **Build Frontend Assessment Catalog, Timed Runner & Performance Analytics UI**
  - **Linked Reqs:** `FR-034`..`FR-038` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/assessments/*`
  - **Dependencies:** `TASK-007`, `TASK-036` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Category filters, countdown timer with auto-submit, question navigator, post-submit explanations & weak-topic cards.
  - **AC Refs:** `AC-020`, `AC-022`
  - **Verification:** RTL timer auto-submit test + Playwright assessment completion test.

---

## Phase 11: Learning Roadmap

- [x] **TASK-038** — **Implement Python `/internal/v1/roadmaps/generate` with Curated Resource Guardrails**
  - **Linked Reqs:** `FR-040`..`FR-044` | **Directory:** `python/`
  - **Expected Files:** `python/app/api/v1/roadmaps.py`, `python/app/services/roadmap_engine.py`, `python/app/schemas/roadmaps.py`
  - **Dependencies:** `TASK-020` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** 30/60/90-day structured milestone & daily task generator constrained against fabricated URLs.
  - **AC Refs:** `AC-023`, `AC-024`
  - **Verification:** Pytest checking generated roadmap day counts and URL allowlist/search-query guardrail.

- [x] **TASK-039** — **Implement Backend Async Roadmap Generation, Task Toggle & Recalibration**
  - **Linked Reqs:** `FR-040`..`FR-044` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/roadmaps/*`
  - **Dependencies:** `TASK-016`, `TASK-038` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** `POST /roadmaps/generate` (`202 Accepted` + stale-job reaper, archiving prior active roadmap on completion), atomic `roadmap_progress` task toggle (`findOneAndUpdate` state guard before `$inc`).
  - **AC Refs:** `AC-023`, `AC-024`
  - **Verification:** Supertest verifying task completion updates `completedTasksCount` accurately.

- [x] **TASK-040** — **Build Frontend 30/60/90-Day Roadmap Timeline & Daily Task Checklist**
  - **Linked Reqs:** `FR-040`..`FR-044` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/roadmaps/*`
  - **Dependencies:** `TASK-007`, `TASK-039` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Duration selector, weekly milestone accordion, optimistic task checkboxes, recalibration trigger.
  - **AC Refs:** `AC-023`, `AC-024`
  - **Verification:** RTL optimistic checkbox rollback test.

---

## Phase 12: Career Readiness Score (CRS)

- [x] **TASK-041** — **Implement Deterministic Career Readiness Score Engine & Next Best Actions**
  - **Linked Reqs:** `FR-045`..`FR-048` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/modules/readiness/*`
  - **Dependencies:** `TASK-024`, `TASK-027`, `TASK-033`, `TASK-036` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Weighted formula (`0.25/0.30/0.20/0.15/0.10`), explicit `Not Evaluated` handling with weight re-normalization, `provisional` vs `complete` status, history snapshots, deterministic Next Best Actions.
  - **AC Refs:** `AC-025`, `AC-026`
  - **Verification:** Unit tests validating all missing-pillar edge cases (0 evaluated, 2 evaluated, 4 evaluated, 5 evaluated).

- [x] **TASK-042** — **Build Career Readiness Score Breakdown Card & Historical Trend Page**
  - **Linked Reqs:** `FR-045`..`FR-048` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/src/features/dashboard/ReadinessBreakdown.jsx`, `ReadinessTrendChart.jsx`
  - **Dependencies:** `TASK-007`, `TASK-041` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Radial CRS gauge, explicit `"Not Evaluated"` pillar badges (never showing `0/100`), provisional disclaimer, Recharts trend line.
  - **AC Refs:** `AC-025`, `AC-026`
  - **Verification:** RTL test verifying unevaluated Portfolio pillar displays `"Not Evaluated"`.

---

## Phase 13: Additional MVP & Core Supporting Modules

- [x] **TASK-043** — **Build Unified Career Dashboard & Analytics Overview**
  - **Linked Reqs:** `FR-058`, `FR-059`, `FR-060` | **Directory:** `backend/`, `frontend/`
  - **Expected Files:** `backend/src/modules/users/dashboard.service.js`, `frontend/src/features/dashboard/DashboardPage.jsx`
  - **Dependencies:** `TASK-030`, `TASK-039`, `TASK-042` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Aggregated dashboard endpoint + responsive KPI cards, CRS trend, Next Actions, top matched jobs, recent activity feed.
  - **AC Refs:** `AC-029`
  - **Verification:** Playwright verification of dashboard widgets loading for seeded user.

- [x] **TASK-044** — **Implement Application Tracker (Backend + Kanban & List UI)**
  - **Linked Reqs:** `FR-055`, `FR-056`, `FR-057` | **Directory:** `backend/`, `frontend/`
  - **Expected Files:** `backend/src/modules/applications/*`, `frontend/src/features/applications/*`
  - **Dependencies:** `TASK-016`, `TASK-030` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** 7-status Kanban board + List table, keyboard-accessible status menu, notes/deadlines drawer, bounded `statusHistory`.
  - **AC Refs:** `AC-028`
  - **Verification:** Supertest status transition history check + RTL keyboard status move test.

- [x] **TASK-045** — **Implement AI Career Assistant Chatbot (MVP Context-Aware Text Chat)**
  - **Linked Reqs:** `FR-052`, `FR-053` | **Directory:** `python/`, `backend/`, `frontend/`
  - **Expected Files:** `python/app/api/v1/chat.py`, `backend/src/modules/chat/*`, `frontend/src/features/chat/*`
  - **Dependencies:** `TASK-020`, `TASK-027` | **Priority:** P1 | **Complexity:** M
  - **Deliverables:** `/internal/v1/chat/respond` + `/api/v1/chat/*` + persistent drawer/page UI respecting `aiPersonalizationConsent`.
  - **AC Refs:** `AC-027`
  - **Verification:** Integration test confirming PII is omitted from Python payload when consent is disabled or minimal.

- [x] **TASK-046** — **Implement Admin Console (Backend + Frontend + Immutable Audit Logs)**
  - **Linked Reqs:** `FR-064`..`FR-067` | **Directory:** `backend/`, `frontend/`
  - **Expected Files:** `backend/src/modules/admin/*`, `frontend/src/features/admin/*`
  - **Dependencies:** `TASK-016`, `TASK-030`, `TASK-036` | **Priority:** P1 | **Complexity:** L
  - **Deliverables:** User feedback submission (`/api/v1/feedback`), Admin-only routes requiring `reason` on user/content edits, AI token cost charts, job/role/skill/assessment CRUD, feedback inbox, audit log viewer.
  - **AC Refs:** `AC-031`
  - **Verification:** Supertest confirming non-admin gets `403` and admin mutation writes to `audit_logs`.

- [x] **TASK-047** — **Implement OpenAPI / Swagger Interactive Docs Endpoint**
  - **Linked Reqs:** `NFR-010` | **Directory:** `backend/`
  - **Expected Files:** `backend/src/config/swagger.js`
  - **Dependencies:** `TASK-046` | **Priority:** P2 | **Complexity:** S
  - **Deliverables:** `/api/v1/docs` matching `API_DOCUMENTATION.md`.
  - **AC Refs:** `AC-035`
  - **Verification:** Swagger validator passes with zero schema errors.

- [ ] **TASK-048** — **Post-MVP Backlog Placeholders (Planned for Release 1.5 / 2.0 — Do Not Build in MVP)**
  - **Linked Reqs:** `FR-033`, `FR-039`, `FR-049`..`FR-051`, `FR-054`, `FR-061`, `FR-062` | **Directory:** `frontend/`, `backend/`, `python/`
  - **Scope:** Voice Mock Interviews (STT), Sandboxed Coding Execution (Judge0), AI Resume Builder + PDF Export, RAG Vector Retrieval, GitHub Portfolio Analyzer, Email Digest Worker.

---

## Phase 14: Testing and Security Hardening

- [x] **TASK-049** — **Build Python AI Golden Evaluation Suite & Prompt-Injection Test Harness**
  - **Linked Reqs:** `NFR-011`, `NFR-014` | **Directory:** `python/`
  - **Expected Files:** `python/tests/evals/*`
  - **Dependencies:** `TASK-023`, `TASK-032`, `TASK-038` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** >=15 golden resume/JD/interview test cases asserting deterministic ATS stability, 100% Pydantic compliance, and prompt-injection resistance.
  - **AC Refs:** `AC-032`
  - **Verification:** `pytest tests/evals` passes >= 90% threshold.

- [x] **TASK-050** — **Execute Backend Integration & Security Test Suite (IDOR, NoSQLi, Rate Limits, Auth)**
  - **Linked Reqs:** `NFR-008`, `NFR-009`, `NFR-011` | **Directory:** `backend/`
  - **Expected Files:** `backend/tests/integration/security.test.js`
  - **Dependencies:** `TASK-046` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Automated Supertest security regression suite + `npm audit` clean check.
  - **AC Refs:** `AC-033`, `AC-034`, `AC-035`
  - **Verification:** All security assertions pass in CI.

- [x] **TASK-051** — **Execute Playwright Full End-to-End Critical User Journey Tests**
  - **Linked Reqs:** `NFR-007`, `NFR-011`, `NFR-013` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/tests/e2e/core-journey.spec.js`
  - **Dependencies:** `TASK-043`, `TASK-044` | **Priority:** P0 | **Complexity:** L
  - **Deliverables:** Automated browser journey: Register → Onboard → Upload Resume → View ATS → Skill Gap → Assessment → Mock Interview → Roadmap → Track Job → Verify CRS update.
  - **AC Refs:** `AC-039`, `AC-040`
  - **Verification:** Playwright passes on Chromium & mobile viewport across light/dark modes.

- [x] **TASK-052** — **Perform WCAG 2.2 AA Accessibility & Performance Audit**
  - **Linked Reqs:** `NFR-001`, `NFR-003`, `NFR-007`, `NFR-013` | **Directory:** `frontend/`, `backend/`
  - **Expected Files:** Audit checklist & fixes
  - **Dependencies:** `TASK-051` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Axe-core zero critical violations, Lighthouse Performance >= 85, k6/autocannon API p95 <= 300ms verification.
  - **AC Refs:** `AC-036`, `AC-037`, `AC-038`
  - **Verification:** Recorded audit reports attached to release PR.

- [x] **TASK-052A** — **Environment Configuration, Docker Compose, Job Feed Adapter & Timeout Alignment Hardening**
  - **Linked Reqs:** `FR-021`, `NFR-002`, `NFR-006`, `NFR-008`, `NFR-014` | **Directory:** `root`, `frontend/`, `backend/`, `python/`
  - **Expected Files:** `docker-compose.yml`, `backend/src/clients/jobFeed.client.js`, `backend/src/clients/pythonAi.client.js`, `backend/src/config/env.js`, `python/app/core/config.py`, `python/app/services/llm/base.py`, `frontend/src/lib/axios.js`, `frontend/src/features/*Api.js`
  - **Dependencies:** `TASK-050` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Load service-specific `.env` files in Compose (`pgsty/minio` + `pgsty/mc` + `axllent/mailpit`), remove placeholder token overrides, implement authorized `adzuna`/`jsearch`/`custom_feed` job feed adapter + deduplication/validation/demo fallback, reconcile end-to-end AI timeout budget (`18s×2` Python `<= 38s` < `45s` Express < `60s` Frontend AI), and verify local MongoDB/MinIO/Mailpit/FastAPI/Express/Vite stack E2E.
  - **AC Refs:** `AC-015`, `AC-041`
  - **Verification:** Backend Vitest (`env.test.js`, `clientsAndUpload.test.js`), Frontend Vitest (`axios.test.js`), Python Pytest (`test_llm_provider.py`), and live local smoke test against MinIO + Mailpit + MongoDB. Live Gemini/live job feed verification remains gated on valid provider API keys.

- [x] **TASK-052B** — **Live Gemini (`gemini-3.5-flash-lite`) & JSearch `/search-v2` Full-Stack Integration Verification**
  - **Linked Reqs:** `FR-016`, `FR-021`, `FR-027`, `FR-034`, `FR-040`, `FR-052` | **Directory:** `root`, `frontend/`, `backend/`, `python/`
  - **Expected Files:** `backend/src/clients/jobFeed.client.js`, `backend/src/modules/jobs/*`, `frontend/src/features/jobs/*`, `python/app/core/config.py`, `python/app/services/llm/base.py`, `python/app/services/llm/gemini_provider.py`, `FINAL_INTEGRATION_REPORT.md`
  - **Dependencies:** `TASK-052A` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Update default Gemini model from deprecated `gemini-2.5-flash` to `gemini-3.5-flash-lite` + fail-fast on HTTP 404, upgrade JSearch adapter to RapidAPI `/search-v2` (`data.jobs` + cursor + deterministic hashing of >90-char `job_id`s + canonical skill linking), add `POST /api/v1/jobs/sync` & `sourceType` filtering, distinguish `Live Listing` vs `Demo Data` cards in React UI, fix Axios `null` body bug on empty POST mutations (`assessmentsApi`, `interviewsApi`, `roadmapsApi`), and verify full Chromium Playwright E2E flow + real AI outputs across interviews, assessments, roadmaps, resume suggestions, and career assistant.
  - **AC Refs:** `AC-015`, `AC-039`, `AC-041`
  - **Verification:** Full Playwright browser automation + MongoDB `ai_usage_logs` & `jobs` inspection + full Ruff/Pytest, ESLint/Prettier/Vitest, and Vite production build.

---

## Phase 15: Deployment and Release

- [ ] **TASK-053** — **Provision Production MongoDB Atlas, Private Object Storage & Secrets**
  - **Linked Reqs:** `NFR-004`, `NFR-008` | **Directory:** Infra (External)
  - **Dependencies:** `TASK-050` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Atlas network allowlist, automated backups, encrypted S3/R2 bucket with CORS & lifecycle rules, rotated production secrets.
  - **AC Refs:** `AC-041`
  - **Verification:** Connection & health check verification from staging containers.

- [ ] **TASK-054** — **Deploy `python/` & `backend/` Containers to Render/Railway Private Network**
  - **Linked Reqs:** `NFR-004`, `NFR-006`, `NFR-008` | **Directory:** `backend/`, `python/`
  - **Dependencies:** `TASK-053` | **Priority:** P0 | **Complexity:** M
  - **Deliverables:** Private Python service (no public URL), public HTTPS Express gateway, verified `/api/v1/health` & `/internal/v1/health`.
  - **AC Refs:** `AC-041`, `AC-042`
  - **Verification:** Confirm Python port is unreachable from public internet while Express communicates successfully.

- [ ] **TASK-055** — **Deploy `frontend/` to Vercel & Verify Production CORS / Cookie Flow**
  - **Linked Reqs:** `NFR-003`, `NFR-008` | **Directory:** `frontend/`
  - **Expected Files:** `frontend/vercel.json`
  - **Dependencies:** `TASK-054` | **Priority:** P0 | **Complexity:** S
  - **Deliverables:** Production SPA deployment with `VITE_API_BASE_URL` pointing to production gateway and verified same-site proxy / custom-domain `Secure` refresh cookie + `Origin` CSRF flow.
  - **AC Refs:** `AC-041`
  - **Verification:** Smoke test full login → resume upload → dashboard flow on production domain.

- [ ] **TASK-056** — **Execute Final Release Checklist & Tag `v1.0.0-mvp`**
  - **Linked Reqs:** All MVP `FR-*` & `NFR-*` | **Directory:** root
  - **Dependencies:** `TASK-052`, `TASK-055` | **Priority:** P0 | **Complexity:** S
  - **Deliverables:** Signed-off Release Checklist (`ACCEPTANCE_CRITERIA.md` §5), monitoring alerts active, release tag created.
  - **AC Refs:** `AC-041`, `AC-042`
  - **Verification:** Zero open P0/P1 bugs; all CI & smoke checks green.
