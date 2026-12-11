# NextOfSkill — AI Career Accelerator

> **Tagline:** Analyse. Learn. Prepare. Get Hired.  
> **Project Status:** **Phase 14 Complete (`TASK-049`–`TASK-052` Verified; All MVP Application & Hardening Phases Complete — Phases 2–14)** — All MVP modules, security hardening regressions (IDOR, NoSQL injection guard, rate limits, PII log redaction, MongoDB compound `IXSCAN` verification), Python AI golden evaluation & prompt-injection suites, full Chromium Playwright E2E journey, Light/Dark WCAG 2.2 AA Axe-core & `320px/768px/1440px` responsive audits, and `autocannon` `p95` API benchmarks (`<= 132.3ms` across sampled routes) are verified across `python/`, `backend/`, and `frontend/`. Next phase: Phase 15 (`TASK-053`–`TASK-056` Production Deployment & Release).

---

## 1. Project Overview & Vision

**NextOfSkill** is a full-stack AI-powered career development SaaS platform designed for students, recent graduates, job seekers, and working professionals. Rather than offering disconnected single-purpose AI widgets, NextOfSkill unifies preparation into a measurable closed-loop workflow:

**Analyze → Identify Gaps → Learn → Assess → Practice Interviews → Apply → Improve**

At the heart of the platform sits the **Career Readiness Score (CRS)**—a transparent, weighted preparation index combining ATS Resume Quality (25%), Role Skill Compatibility (30%), Verified Assessment Performance (20%), AI Mock Interview Rubric Score (15%), and Portfolio Signals (10%, Post-MVP).

---

## 2. Key Features (MVP vs. Planned Post-MVP)

### Release 1.0 (MVP Scope)
- **Authentication & Onboarding:** Email verification, JWT + rotating `HttpOnly` refresh tokens, strict separation of security roles (`user`/`admin`) from `careerProfileType` (`student`/`job_seeker`/`professional`), data export, and account deletion.
- **AI Resume Analyzer & ATS Score Checker:** PDF/DOCX parsing, layout audit, deterministic 0–100 ATS scoring (30/25/20/15/10 weights), general vs. JD-specific compatibility, weak bullet suggestions, and version diffs.
- **AI Skill Gap Analyzer:** Canonical skill normalization, mandatory vs. optional role gap ranking, and explicit skill provenance (`self_reported` vs. `resume_extracted` vs. `assessment_verified`).
- **Smart Internship & Job Recommendations:** Hybrid skill-overlap + semantic embedding matching, filters, bookmarking, and clearly labeled demo dataset fallback when no live job feed is configured.
- **AI Mock Interviews (Text):** Configurable technical/HR/behavioral/resume/JD/company-practice sessions evaluated across a 6-dimension rubric.
- **AI Assessment Engine:** Timed technical MCQs, aptitude, and role quizzes with deterministic grading and verified skill upgrades.
- **Personalized 30/60/90-Day Learning Roadmap:** Weekly milestones, daily tasks, and curated learning/project guidance.
- **Career Readiness Score & Dashboard:** Unified readiness tracking, trend analytics, and Next Best Actions.
- **Application Tracker & AI Career Assistant:** 7-stage Kanban/List tracker, context-aware career chat, in-app notifications, and audited Admin Console.

### Planned Post-MVP (Releases 1.5 & 2.0)
- Voice-based mock interviews (Speech-to-Text), isolated sandboxed coding execution assessments, AI Resume Builder with PDF export, RAG-enhanced career assistant, GitHub Portfolio Analyzer, email digest notifications, and subscription billing.

---

## 3. Technology Stack Summary

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`frontend/`)** | React.js (Vite), ES6+ JS, Tailwind CSS, Shadcn UI, **React Bits (`src/tailwind/`)**, React Router, Redux Toolkit, TanStack Query, Axios, React Hook Form, Zod, Framer Motion, Lucide React, Recharts |
| **Backend (`backend/`)** | Node.js, Express.js, MongoDB Atlas, Mongoose ODM, JWT + bcrypt, Multer, Zod, Helmet, CORS, Express Rate Limit, Pino, Swagger/OpenAPI, S3-compatible Private Storage |
| **AI/ML Service (`python/`)** | Python, FastAPI, Uvicorn, Pydantic, PyMuPDF, `python-docx`, spaCy, Scikit-learn, NumPy, Pandas, `sentence-transformers` (`all-MiniLM-L6-v2`), Provider-independent LLM adapter (Gemini / OpenAI) |
| **Quality & Infra** | ESLint, Prettier, Ruff, Vitest, React Testing Library, Supertest, Pytest, HTTPX, Playwright, Docker, Docker Compose, GitHub Actions, Vercel, Render/Railway |

---

## 4. Architecture Overview

```
Browser (React + Vite)
   │  HTTPS (/api/v1/*) + Bearer JWT + HttpOnly Refresh Cookie
   ▼
Node.js / Express API Gateway (Authoritative Business Logic & Auth)
   ├──► MongoDB Atlas (26 Collections — Exclusive Node.js Ownership)
   ├──► Private Object Storage (S3 / R2 / MinIO for Resumes)
   └──► Python FastAPI AI Microservice (/internal/v1/* via X-Internal-Token)
           ├── Deterministic Parsers, ATS Scorer & MiniLM Embeddings
           └── Guarded LLM Provider (Gemini / OpenAI)
```

---

## 5. Repository Structure

```text
AI-Career-Accelerator/
├── frontend/                 # React + Vite SPA
├── backend/                  # Node.js + Express API Gateway
├── python/                   # FastAPI AI/ML Microservice
├── docs/                     # Project, architecture, schema, API, and design documentation
│   ├── PRD.md
│   ├── DESIGN.md
│   ├── TECH_STACK.md
│   ├── TASKS.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_DOCUMENTATION.md
│   ├── USER_FLOWS.md
│   ├── ACCEPTANCE_CRITERIA.md
│   └── ...
├── README.md                 # Project Overview & Setup Guide
└── .env.example              # Reference Environment Configuration
```

---

## 6. Documentation Index

1. [PRD.md](./docs/PRD.md) — Product vision, personas, `FR-001`..`FR-067`, `NFR-001`..`NFR-015`, roadmap, and risks.
2. [DESIGN.md](./docs/DESIGN.md) — Light/Dark color tokens, typography, WCAG 2.2 AA rules, components, and wireframes.
3. [TECH_STACK.md](./docs/TECH_STACK.md) — Selected libraries, alternatives, cost estimates, and licensing notes.
4. [ARCHITECTURE.md](./docs/ARCHITECTURE.md) — System boundaries, sequence diagrams, security architecture, and ADRs.
5. [DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) — ER diagram, 26 collection schemas, compound indexes, and retention rules.
6. [API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) — Standardized envelopes, public `/api/v1/*`, and internal `/internal/v1/*` contracts.
7. [USER_FLOWS.md](./docs/USER_FLOWS.md) — Detailed user journeys, error states, and recovery paths.
8. [TASKS.md](./docs/TASKS.md) — Phased implementation backlog (`TASK-001`..`TASK-056`) with dependencies.
9. [ACCEPTANCE_CRITERIA.md](./docs/ACCEPTANCE_CRITERIA.md) — Testable `AC-001`..`AC-042`, AI eval criteria, and Requirements Traceability Matrix.
10. [REACT_BITS_INTEGRATION.md](./docs/REACT_BITS_INTEGRATION.md) — Verified React Bits component inventory, customizations, and reduced-motion guardrails.
11. [UI_UX_AUDIT.md](./docs/UI_UX_AUDIT.md) — Baseline UI/UX findings and visual defect tracking prior to the React Bits redesign.
12. [UI_UX_REDESIGN_REPORT.md](./docs/UI_UX_REDESIGN_REPORT.md) — Final UI/UX redesign engineering report, WCAG 2.2 AA verification, and Vite build metrics.
13. [THIRD_PARTY_NOTICES.md](./docs/THIRD_PARTY_NOTICES.md) — React Bits (`MIT + Commons Clause License Condition v1.0`) and open-source dependency notices.
14. [FINAL_INTEGRATION_REPORT.md](./docs/FINAL_INTEGRATION_REPORT.md) — End-to-end service integration and verification summary.
15. [.env.example](./.env.example) — Reference environment variables by service.

---

## 7. Proposed Local Setup & Development Guide (For Phase 1+)

> **Note:** The commands and workflows below document the **planned Phase 1+ developer experience** once `package.json`, `requirements.txt`, and `docker-compose.yml` are initialized in `TASK-001`–`TASK-003`. They are not executable during Phase 0.

### Prerequisites
- **Node.js:** v20 LTS or v22 LTS + `npm`
- **Python:** 3.11 or 3.12 (`venv` or `uv`)
- **Containers:** Docker & Docker Compose
- **Accounts (for non-mocked cloud integrations):** MongoDB Atlas, S3-compatible bucket (or local MinIO), Gemini or OpenAI API key

### Environment Configuration
1. Copy [.env.example](./.env.example) as a reference and verify the service-specific `.env` files (`frontend/.env`, `backend/.env`, `python/.env`) to enforce least privilege. Docker Compose loads these files directly (`env_file`) while keeping Docker-internal hostnames (`mongodb`, `python`, `minio`, `mailpit`) and keeping `python` off public ports.
2. Never place secrets (`JWT_*`, `PYTHON_SERVICE_TOKEN`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `JOB_API_KEY`) under `VITE_` variables.
3. **Timeout Budget Alignment:** Python LLM calls default to `AI_REQUEST_TIMEOUT_SECONDS=18` with `AI_MAX_RETRIES=1` (max `~38s`), Backend waits up to `PYTHON_REQUEST_TIMEOUT_MS=45000` without retrying timed-out/LLM routes, and Frontend uses `15s` standard / `60s` AI endpoint timeouts.
4. **Authorized Job Feed Setup:** Defaults to `JOB_API_PROVIDER=demo` (clearly labeled synthetic demo jobs). Live providers are supported cleanly in `backend/src/clients/jobFeed.client.js`:
   - `adzuna`: set `JOB_API_PROVIDER=adzuna`, `JOB_API_APP_ID=<app_id>`, `JOB_API_KEY=<app_key>` (or `<app_id>:<app_key>` in `JOB_API_KEY`)
   - `jsearch` (RapidAPI): set `JOB_API_PROVIDER=jsearch`, `JOB_API_KEY=<rapidapi_key>`
   - `custom_feed`: set `JOB_API_PROVIDER=custom_feed`, `JOB_API_BASE_URL=<https://...>`, `JOB_API_KEY=<bearer_token>`

### Service Setup & Docker Compose Commands
- **Infrastructure Containers (Docker):** `docker compose up -d minio minio-init mailpit` (uses `pgsty/minio` + `pgsty/mc` and `axllent/mailpit` since official `minio/minio` Docker Hub tags were removed; or `docker compose up -d` for full stack when local `mongod` is not already occupying port `27017`).
- **Backend (`backend/`):** `cd backend && npm install && npm run seed && npm run dev` (port `5000`).
- **Python AI (`python/`):** `cd python && .venv\Scripts\uvicorn app.main:app --reload --port 8000` (port `8000`).
- **Frontend (`frontend/`):** `cd frontend && npm install && npm run dev` (port `5173`).

### Testing & Quality Commands
- **Frontend:** `npm run lint`, `npm run format:check`, `npm run test` (Vitest + RTL), `npm run build`, `npx playwright test` (E2E)
- **Backend:** `npm run lint`, `npm run format:check`, `npm run test` (Vitest + Supertest API & security tests)
- **Python:** `ruff check .`, `ruff format --check .`, `pytest` (unit, HTTPX API, and `tests/evals/`)

---

## 8. Deployment Strategy (Planned Phase 15)

- **Frontend:** Deployed to **Vercel** (`frontend/`), communicating exclusively with the Backend HTTPS domain.
- **Backend & Python AI:** Deployed as containerized services on **Render** or **Railway**, with `python/` restricted to a **private internal network** reachable only by `backend/` via `X-Internal-Token`.
- **Database & Files:** **MongoDB Atlas** (automated backups) + encrypted private **S3 / Cloudflare R2** bucket.

---

## 9. Contribution, Security & Licensing Status

- **Workflow (Planned):** Feature branches off `main`, Conventional Commits (`feat:`, `fix:`, `docs:`), mandatory PR review, and green GitHub Actions CI.
- **Security Reporting:** Never commit `.env` files or API keys. Security vulnerabilities should be reported privately to the project maintainers rather than opened as public issues.
- **License Decision Status:** **Pending Finalization (Open Decision).** The application stack uses permissive OSS licenses (MIT/Apache-2.0/BSD), with one flagged dependency: `PyMuPDF` uses **AGPLv3 / Commercial** dual licensing (`TECH_STACK.md` §9, `ADR-007`). Final repository license (MIT/Apache-2.0 vs proprietary) and PDF parser choice must be confirmed before public release.
