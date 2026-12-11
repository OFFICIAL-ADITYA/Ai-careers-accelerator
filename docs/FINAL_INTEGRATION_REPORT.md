# NextOfSkill — Final Live Integration Report

**Date:** 2026-12-10  
**Environment:** Local Development Integration Verification (Docker Desktop MinIO + Mailpit, Local MongoDB, Python FastAPI, Node.js Express, React Vite)  
**Deployment Status:** Not deployed publicly (local integration verified).

---

## 1. Environment Configuration Validation

All three service-specific environment files (`frontend/.env`, `backend/.env`, `python/.env`) were validated against:
- `backend/src/config/env.js` (`loadEnv()`)
- `python/app/core/config.py` (`get_settings()`)
- `frontend/src/lib/axios.js`
- `docker-compose.yml`

| Service | Validated Variables (Non-Secret) | Status |
| :--- | :--- | :--- |
| Frontend (`frontend/.env`) | `VITE_API_BASE_URL=http://localhost:5000/api/v1`, `VITE_APP_NAME=NextOfSkill`, `VITE_ENABLE_DEMO_JOB_BADGE=true` | Valid |
| Backend (`backend/.env`) | `NODE_ENV=development`, `PORT=5000`, `MONGODB_DB_NAME=careerpilot_dev`, `PYTHON_REQUEST_TIMEOUT_MS=45000`, `STORAGE_PROVIDER=minio`, `STORAGE_BUCKET=careerpilot-resumes-dev`, `EMAIL_PROVIDER=smtp`, `JOB_API_PROVIDER=jsearch`, `JOB_API_TIMEOUT_MS=10000`, `JWT_*` (64 chars), `PYTHON_SERVICE_TOKEN` (64 chars) | Valid |
| Python (`python/.env`) | `ENVIRONMENT=development`, `PYTHON_SERVICE_PORT=8000`, `AI_PROVIDER=gemini`, `AI_MODEL=gemini-3.5-flash-lite`, `AI_EMBEDDING_MODEL=all-MiniLM-L6-v2`, `AI_REQUEST_TIMEOUT_SECONDS=18`, `AI_MAX_RETRIES=1`, `PYTHON_SERVICE_TOKEN` match verified | Valid |

*Secrets, API keys, JWT secrets, and database credentials were never printed or overwritten.*

---

## 2. Service Health Status (Live & Running for Manual Testing)

| Service | Endpoint / Port | Status | Verification Evidence |
| :--- | :--- | :--- | :--- |
| React Vite Frontend | `http://localhost:5173` | Running (`HTTP 200`) | Served full SPA during headless Chromium E2E |
| Node.js Express Gateway | `http://localhost:5000/api/v1/health` | Running (`status: ok`) | `mongodb: connected`, `pythonAi: reachable` |
| Python FastAPI AI Service | `http://127.0.0.1:8000/internal/v1/health` | Running (`status: ok`) | `spacy: true` (`en_core_web_sm`), `minilm: true` (`all-MiniLM-L6-v2`) |
| MongoDB | `mongodb://localhost:27017/careerpilot_dev` | Connected | Seeded (`122` skills, `6` career roles, `15` demo jobs, `4` assessments) + `10` synced live JSearch jobs |
| MinIO Private Object Storage | `http://localhost:9000` (Console `:9001`) | Healthy (`pgsty/minio:latest`) | Private bucket `careerpilot-resumes-dev`; unauthenticated direct GET blocked with `403` |
| Mailpit SMTP & Inbox UI | SMTP `:1025` / Web UI `http://localhost:8025` | Healthy (`axllent/mailpit:latest`, `v1.34.1`) | Delivered real account verification emails captured & redeemed via E2E |

---

## 3. Live AI Provider Verification (Google Gemini)

- **Root Cause Fixed During Live Verification:** Previously configured `gemini-2.5-flash` returned `404 NOT_FOUND` (`"This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite..."`).
- Updated default model to `gemini-3.5-flash-lite` in `python/.env`, `python/app/core/config.py`, `python/app/services/llm/gemini_provider.py`, `.env.example`, and `python/.env.example`, and configured fast-fail on non-retryable `400/401/403/404` responses in `python/app/services/llm/base.py`.

**Observed Live Gemini Structured Generation Telemetry (MongoDB `ai_usage_logs` & Direct Internal Checks):**

| Feature / Endpoint | Provider / Model | Tokens (`prompt / completion`) | Latency | Status |
| :--- | :--- | :--- | :--- | :--- |
| Resume AI Suggestions (`resume_suggestions`) | `gemini` / `gemini-3.5-flash-lite` | `319 / 344` | `3079 ms` | `success` |
| AI Mock Interview Questions (`interview_gen`) | `gemini` / `gemini-3.5-flash-lite` | `165 / 183` | `12714 ms` | `success` |
| AI Mock Interview Evaluation (`interview_eval`) | `gemini` / `gemini-3.5-flash-lite` | `250 / 271` | `4619 ms` | `success` |
| AI Career Assistant (`chat`) | `gemini` / `gemini-3.5-flash-lite` | `301 / 45` | `882 ms` | `success` |
| AI Assessment Draft Generator (`/internal/v1/assessments/generate`) | `gemini` / `gemini-3.5-flash-lite` | `215 / 298` (`513` total) | `4126 ms` | `2` valid MCQs (`0` rejected) |
| Personalized Learning Roadmap (`/internal/v1/roadmaps/generate`) | `gemini` / `gemini-3.5-flash-lite` | `224 / 1555` (`1779` total) | `4024 ms` | `4` milestones generated (`Week 1: Fundamentals of Node.js and REST APIs`) |

*Note: On one automated Chromium run, `roadmap_gen` experienced two consecutive upstream Google `503` ("experiencing high demand") responses and gracefully activated deterministic fallback (`Week 1: Node.js Foundations & Practice`); a subsequent `/internal/v1/roadmaps/generate` call succeeded directly via Gemini (`1779` tokens).*

---

## 4. Live Internship & Job Feed Verification (RapidAPI JSearch `/search-v2`)

- **Root Cause Fixed During Live Verification:**
  1. Legacy RapidAPI `/search` endpoint returned `404 {"message":"Endpoint '/search' does not exist"}`. Upgraded `backend/src/clients/jobFeed.client.js` to `/search-v2` (`https://jsearch.p.rapidapi.com/search-v2`) with cursor pagination support and `{ data: { jobs, cursor } }` normalization.
  2. Real `/search-v2` items include `404`-character `job_id`s, nullable `job_employment_type`, and `job_location`. Added deterministic SHA-256 shortening (`jsearch-<32hex>`) and nullable Zod schema validation.
  3. Wired canonical skill linking from job titles/descriptions + cooldown-guarded `ensureInitialLiveSync()` and `POST /api/v1/jobs/sync` in `backend/src/modules/jobs/`.
  4. Updated `frontend/src/features/jobs/JobsPage.jsx` with a **Live Job Feed Active (`jsearch`)** banner, **Sync Live Internships** button, **Listing Source** filter (`All Sources` / `Live API Only` / `Demo Data Only`), and distinct **`Live Listing`** (`sourceType: 'authorized_api'`, `isDemoData: false`) vs **`Demo Data`** (`isDemoData: true`) badges.

- **Database Sync & Matching Results:**
  - `10` live JSearch Indian student/fresher listings (`sourceType: 'authorized_api'`, `isDemoData: false`) stored alongside `15` demo listings (`sourceType: 'demo_dataset'`, `isDemoData: true`).
  - Sample synced Indian internships observed in MongoDB & UI:
    - *Software Engineer Intern (Freshers / Entry Level)* — Coy (`Gurugram, Haryana`, `shine.com`)
    - *Software Development Engineer (SDE) Intern* — Intel India (`Kolkata, West Bengal`, `12` skills linked)
    - *Software Engineering Internship* — GXS (`Bengaluru, Karnataka`, `hiredoor.in`)
    - *Software Developer Internship (Full Stack, Freshers)* — Ovid Technologies Private Limited (`Visakhapatnam, Andhra Pradesh`, `ovid.in`)
    - *Software Engineer Intern (SDE)* — Arihant Capital Markets (`Anand, Gujarat`, `18` skills linked)

---

## 5. Browser E2E Verification & Runtime Bug Fixes

Executed headless Chromium Playwright E2E against `http://localhost:5173` (`pw.live.1796896923540@careerpilot.local`):
- **Bug Fixed During Browser E2E:** `assessmentsApi.js`, `interviewsApi.js`, and `roadmapsApi.js` passed `null` as the Axios POST body alongside `aiRequestConfig`, causing Axios (`Content-Type: application/json`) to send literal 4-byte `"null"` (`content-length: 4`), which Express rejected with `400 VALIDATION_ERROR`. Replaced with `{}` cleanly.
- **Verified Browser Flow:** Registration -> Mailpit Email Verification -> Login -> 3-Step Onboarding -> PDF Resume Upload (MinIO private) & Live ATS + Gemini Feedback -> Skill Gap Recalculation -> Live JSearch Internship Banner, `Live Listing` vs `Demo Data` Distinction, Filtering (`authorized_api` + `internship`, `8` cards rendered, `0` Demo Data cards), Valid `https://` External Apply Link & Bookmarking -> Timed Assessment Completion -> Live Gemini Mock Interview (Q&A + Rubric + Complete) -> 30-Day Roadmap Generation & Task Toggle -> Live Gemini AI Career Assistant -> Career Readiness & Dashboard (Mobile `375x812` viewport `0px` horizontal overflow).
- **Browser Errors Observed:** `consoleErrors: []`, `pageErrors: []`, `serverErrors (5xx): []`.

---

## 6. Automated Test & Build Results

| Layer | Commands Executed | Result |
| :--- | :--- | :--- |
| **Python (`python/`)** | `ruff check .`, `ruff format --check .`, `pytest` | Passed (`0` lint/format issues across 66 files, **34 passed**) |
| **Backend (`backend/`)** | `npm run format:check`, `npm run lint`, `npx vitest run --fileParallelism=false` (full suite) + targeted `clientsAndUpload` / `jobsInterviewsAssessments` re-run after formatting `jobs.routes.js` | Passed (`0` lint/format issues, **10 files / 45 tests passed**) |
| **Frontend (`frontend/`)** | `npm run format:check`, `npm run lint`, `npm run test`, `npm run build` | Passed (`0` lint/format issues, **17 files / 31 tests passed**, `vite build` clean in `3.73s`) |

---

## 7. Remaining Observations / Blockers

1. **Public Deployment Not Executed:** Services are running locally per instructions (`Do not deploy publicly yet`); Phase 15 production tasks (`TASK-053`–`TASK-056`) remain pending.
2. **External API Rate Limits / Transient Load:** Free-tier RapidAPI JSearch quota and Google `gemini-3.5-flash-lite` peak-demand `503` responses may occur intermittently; cooldown-guarded auto-sync (`60 min`) and deterministic fallback handling protect user sessions cleanly.
3. **Sequential Backend Test Note:** On Windows under heavy load, running Backend Vitest suites in parallel workers can hit `MongoMemoryServer`'s `10000ms` startup timeout; running sequentially (`npx vitest run --fileParallelism=false`) passes all 10 suites cleanly.
