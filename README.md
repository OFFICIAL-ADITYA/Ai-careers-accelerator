# CareerPilot AI — AI Career Accelerator

> **Tagline:** Analyse. Learn. Prepare. Get Hired.  
> **Project Status:** **Phase 14 Complete (`TASK-049`–`TASK-052` Verified; All MVP Application & Hardening Phases Complete — Phases 2–14)** — All MVP modules, security hardening regressions (IDOR, NoSQL injection guard, rate limits, PII log redaction, MongoDB compound `IXSCAN` verification), Python AI golden evaluation & prompt-injection suites, full Chromium Playwright E2E journey, Light/Dark WCAG 2.2 AA Axe-core & `320px/768px/1440px` responsive audits, and `autocannon` `p95` API benchmarks (`<= 132.3ms` across sampled routes) are verified across `python/`, `backend/`, and `frontend/`. Next phase: Phase 15 (`TASK-053`–`TASK-056` Production Deployment & Release).

---

## 1. Project Overview & Vision

**CareerPilot AI** is a full-stack AI-powered career development SaaS platform designed for students, recent graduates, job seekers, and working professionals. Rather than offering disconnected single-purpose AI widgets, CareerPilot AI unifies preparation into a measurable closed-loop workflow:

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
| **Frontend (`frontend/`)** | React.js (Vite), ES6+ JS, Tailwind CSS, Shadcn UI, React Router, Redux Toolkit, TanStack Query, Axios, React Hook Form, Zod, Framer Motion, Lucide React, Recharts |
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
├── frontend/                 # React + Vite SPA (currently .gitkeep)
├── backend/                  # Node.js + Express API Gateway (currently .gitkeep)
├── python/                   # FastAPI AI/ML Microservice (currently .gitkeep)
├── PRD.md                    # Product Requirements Document
├── DESIGN.md                 # UI/UX Design System & Wireframes
├── TECH_STACK.md             # Stack Rationale, Compatibility & Costs
├── TASKS.md                  # 56-Task Engineering Backlog (Phases 0–15)
├── ARCHITECTURE.md           # System Architecture, Sequences & ADRs
├── DATABASE_SCHEMA.md        # 26 MongoDB Collections & Indexes
├── API_DOCUMENTATION.md      # /api/v1 & /internal/v1 REST Contracts
├── USER_FLOWS.md             # End-to-End Journeys & Edge-Case Flows
├── ACCEPTANCE_CRITERIA.md    # Given-When-Then Criteria & Traceability Matrix
├── README.md                 # Project Overview & Proposed Setup Guide
└── .env.example              # Reference Environment Configuration
```

---

## 6. Documentation Index

1. [PRD.md](./PRD.md) — Product vision, personas, `FR-001`..`FR-067`, `NFR-001`..`NFR-015`, roadmap, and risks.
2. [DESIGN.md](./DESIGN.md) — Light/Dark color tokens, typography, WCAG 2.2 AA rules, components, and wireframes.
3. [TECH_STACK.md](./TECH_STACK.md) — Selected libraries, alternatives, cost estimates, and licensing notes.
4. [ARCHITECTURE.md](./ARCHITECTURE.md) — System boundaries, sequence diagrams, security architecture, and ADRs.
5. [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — ER diagram, 26 collection schemas, compound indexes, and retention rules.
6. [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Standardized envelopes, public `/api/v1/*`, and internal `/internal/v1/*` contracts.
7. [USER_FLOWS.md](./USER_FLOWS.md) — Detailed user journeys, error states, and recovery paths.
8. [TASKS.md](./TASKS.md) — Phased implementation backlog (`TASK-001`..`TASK-056`) with dependencies.
9. [ACCEPTANCE_CRITERIA.md](./ACCEPTANCE_CRITERIA.md) — Testable `AC-001`..`AC-042`, AI eval criteria, and Requirements Traceability Matrix.
10. [.env.example](./.env.example) — Reference environment variables by service.

---

## 7. Proposed Local Setup & Development Guide (For Phase 1+)

> **Note:** The commands and workflows below document the **planned Phase 1+ developer experience** once `package.json`, `requirements.txt`, and `docker-compose.yml` are initialized in `TASK-001`–`TASK-003`. They are not executable during Phase 0.

### Prerequisites
- **Node.js:** v20 LTS or v22 LTS + `npm`
- **Python:** 3.11 or 3.12 (`venv` or `uv`)
- **Containers:** Docker & Docker Compose
- **Accounts (for non-mocked cloud integrations):** MongoDB Atlas, S3-compatible bucket (or local MinIO), Gemini or OpenAI API key

### Environment Configuration
1. Copy [.env.example](./.env.example) as a reference and create **service-specific** `.env` files inside `frontend/`, `backend/`, and `python/` during Phase 1 to enforce least privilege.
2. Never place secrets (`JWT_*`, `PYTHON_SERVICE_TOKEN`, `GEMINI_API_KEY`, `OPENAI_API_KEY`) under `VITE_` variables.

### Proposed Service Setup Steps (Phase 1+)
- **Database & Local Infra (Docker):** Start local MongoDB, MinIO (S3), and Mailpit via planned `docker compose up -d`.
- **Backend (`backend/`):** `cd backend && npm install && npm run seed && npm run dev` (planned port `5000`).
- **Python AI (`python/`):** `cd python && python -m venv .venv && pip install -r requirements.txt && python -m spacy download en_core_web_sm && uvicorn app.main:app --reload --port 8000`.
- **Frontend (`frontend/`):** `cd frontend && npm install && npm run dev` (planned port `5173`).

### Proposed Testing & Quality Commands (Phase 1+)
- **Frontend:** `npm run lint`, `npm run test` (Vitest + RTL), `npx playwright test` (E2E)
- **Backend:** `npm run lint`, `npm run test` (Supertest API & security tests)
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
