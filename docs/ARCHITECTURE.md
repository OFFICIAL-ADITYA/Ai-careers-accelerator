# System Architecture — NextOfSkill (AI Career Accelerator)

> **Document Status:** Planning & Architecture Phase  
> **Last Updated:** 2026-12-09  
> **Primary Directories:** `frontend/` | `backend/` | `python/`

---

## 1. Architectural Overview & System Context

NextOfSkill follows a **Two-Tier Application Architecture** backed by managed persistence and storage:

1. **Client Layer (`frontend/`):** React SPA communicating exclusively with the Node.js API Gateway over HTTPS (`/api/v1/*`).
2. **API Gateway & Core Domain (`backend/`):** Node.js/Express modular monolith acting as the **sole authoritative owner** of authentication, RBAC, MongoDB persistence, file storage orchestration, rate limiting, and audit trails.
3. **AI/ML Compute Microservice (`python/`):** Stateless FastAPI service exposed **only on a private internal network** (`/internal/v1/*`), handling PDF/DOCX parsing, NLP skill extraction, deterministic ATS scoring, embedding similarity, and guarded LLM orchestration.

### System Context Diagram

```mermaid
flowchart LR
    User["Student / Job Seeker / Professional / Admin"]
    Frontend["React + Vite SPA\n(frontend/)"]
    Gateway["Node.js + Express API Gateway\n(backend/)"]
    Mongo[("MongoDB Atlas\n(Authoritative DB)")]
    Storage[("Private Object Storage\nS3 / R2 / MinIO")]
    Python["Python FastAPI AI Service\n(python/)"]
    LLM["External LLM Provider\n(Gemini / OpenAI)"]
    JobAPI["Authorized Job Feed APIs\n(Optional / Demo Seed)"]
    Email["Transactional Email\n(SMTP / Resend)"]

    User -->|"HTTPS (Browser)"| Frontend
    Frontend -->|"REST JSON + HTTP-Only Cookie\n/api/v1/*"| Gateway
    Gateway -->|"Mongoose ODM"| Mongo
    Gateway -->|"Pre-signed / Streamed I/O"| Storage
    Gateway -->|"Private Internal HTTP + Service Token\n/internal/v1/*"| Python
    Gateway -->|"Scheduled Sync / Adapter"| JobAPI
    Gateway -->|"Verification / Reset"| Email
    Python -->|"Guarded Prompts (PII-minimized)"| LLM
```

---

## 2. Service Responsibilities & Strict Boundaries

| Responsibility | `frontend/` (React) | `backend/` (Node.js/Express) | `python/` (FastAPI) |
| :--- | :---: | :---: | :---: |
| UI Rendering, Routing, Charts, Forms | **Owner** | — | — |
| Authentication, JWT, Refresh Rotation, RBAC | Consumes | **Owner** | **Forbidden** |
| MongoDB Read/Write & Ownership Checks | — | **Owner** | **Forbidden** |
| Private Resume File Storage & Signed URLs | Uploads via API | **Owner** | **Forbidden** (receives bytes from Node) |
| Rate Limiting, CORS, Helmet, Audit Logging | — | **Owner** | Internal rate/timeout guard |
| PDF/DOCX Text Extraction & Format Audit | — | Orchestrates | **Owner** |
| Deterministic ATS & Readiness Calculations | Displays | Stores & Aggregates | **Owner (ATS/Match Math)** |
| NLP Skill Normalization & Embeddings | — | Persists results | **Owner** |
| LLM Prompting, Rubric Grading, Roadmap Gen | — | Persists & enforces quota | **Owner** |
| AI Token Usage Metering | — | Persists `ai_usage_logs` | Reports usage metadata |

**Hard Architectural Rules:**
- `frontend/` **must never** call `python/` directly or hold any AI provider API keys.
- `python/` **must never** connect directly to MongoDB for primary user/business mutations; it receives validated payloads from `backend/` and returns structured JSON responses.

---

## 3. Proposed Internal Directory Structures

> Note: Directories below represent the planned Phase 1+ structure inside the three mandatory root folders. Currently `frontend/`, `backend/`, and `python/` contain only `.gitkeep`.

### 3.1 `frontend/` Structure (Feature-Sliced Modular React)

```
frontend/
├── public/
├── src/
│   ├── app/
│   │   ├── store.js                # Redux Toolkit store (auth UI meta, theme, notifications)
│   │   ├── queryClient.js          # TanStack Query global defaults & retry rules
│   │   └── router.jsx              # Route definitions, lazy pages, ProtectedRoute / AdminRoute
│   ├── components/
│   │   ├── ui/                     # Shadcn UI primitives (button, card, dialog, badge, etc.)
│   │   ├── layout/                 # AppShell, Sidebar, TopNavbar, ThemeToggle, Breadcrumbs
│   │   └── common/                 # ErrorBoundary, EmptyState, SkeletonCard, ScoreRing, ConfirmDialog
│   ├── features/
│   │   ├── auth/                   # Login, Register, VerifyEmail, ForgotPassword, authSlice
│   │   ├── onboarding/             # Multi-step onboarding wizard
│   │   ├── dashboard/              # Overview cards, CRS widget, trend charts, next actions
│   │   ├── resumes/                # Upload dropzone, ATS report view, keyword gap, version diff
│   │   ├── skills/                 # Skill matrix, radar chart, provenance badges, gap priority list
│   │   ├── jobs/                   # Job discovery feed, filters, match breakdown, saved jobs
│   │   ├── interviews/             # Setup modal, interactive chat runner, rubric feedback view
│   │   ├── assessments/            # Catalog, timed runner, adaptive progress, result breakdown
│   │   ├── roadmaps/               # 30/60/90-day timeline, weekly milestones, daily checklist
│   │   ├── chat/                   # AI Career Assistant drawer & full-page thread view
│   │   ├── applications/           # Kanban board + List table + application detail drawer
│   │   ├── profile/                # Career profile, settings, data export, account deletion
│   │   └── admin/                  # User table, job CRUD, assessment CRUD, AI logs, audit logs
│   ├── hooks/                      # Reusable hooks (useDebounce, useMediaQuery, useReducedMotion)
│   ├── lib/
│   │   ├── axios.js                # Axios instance + silent refresh token interceptor
│   │   ├── validators.js           # Shared Zod schemas for forms
│   │   └── utils.js                # Tailwind cn() helper, formatters, date helpers
│   ├── pages/                      # Route-level page wrappers (Landing, Dashboard, NotFound, etc.)
│   ├── styles/
│   │   └── globals.css             # Tailwind directives + CSS design tokens (light/dark)
│   └── main.jsx
├── tests/                          # Playwright E2E + shared frontend test setup
├── index.html
├── tailwind.config.js
├── vite.config.js
└── package.json
```

### 3.2 `backend/` Structure (Modular Monolith: Routes → Controllers → Services → Repositories/Models)

```
backend/
├── src/
│   ├── config/
│   │   ├── env.js                  # Zod-validated environment configuration (fail-fast on boot)
│   │   ├── db.js                   # MongoDB Atlas connection, pool config, graceful shutdown
│   │   ├── storage.js              # S3/R2/MinIO client abstraction
│   │   ├── logger.js               # Pino structured logger with PII/token redaction
│   │   └── swagger.js              # OpenAPI 3.0 specification loader
│   ├── middleware/
│   │   ├── auth.middleware.js      # JWT verification + active user check
│   │   ├── rbac.middleware.js      # Role guard (user vs admin)
│   │   ├── ownership.middleware.js # IDOR prevention (resource.userId === req.user.id)
│   │   ├── validate.middleware.js  # Zod request validator (body, query, params)
│   │   ├── rateLimit.middleware.js # Tiered rate limiters (auth, standard, AI-heavy)
│   │   ├── upload.middleware.js    # Multer memory storage + MIME + magic-byte validator
│   │   ├── requestId.middleware.js # Attaches X-Request-Id for distributed tracing
│   │   └── error.middleware.js     # Centralized AppError serializer (safe client messages)
│   ├── modules/                    # Domain-isolated modular monolith slices
│   │   ├── auth/                   # routes, controller, service, token.service, schemas
│   │   ├── users/                  # profile, onboarding, export, account deletion
│   │   ├── resumes/                # upload, storage key mgmt, async analysis orchestration
│   │   ├── skills/                 # role catalog, skill normalization sync, gap computation
│   │   ├── jobs/                   # feed sync, search/filter, matching orchestration, saved jobs
│   │   ├── interviews/             # session lifecycle, turn submission, rubric persistence
│   │   ├── assessments/            # catalog, timed session, deterministic grading, history
│   │   ├── roadmaps/               # 30/60/90 generation, progress tracking, recalculation
│   │   ├── readiness/              # Career Readiness Score aggregator & history engine
│   │   ├── chat/                   # conversation history, context builder, quota check
│   │   ├── applications/           # Kanban status transitions, notes, deadlines, history
│   │   ├── notifications/          # in-app alerts, read state
│   │   └── admin/                  # audited user/role mgmt, job/assessment CRUD, metrics, logs
│   ├── models/                     # Mongoose schemas (26 collections mapped to DATABASE_SCHEMA.md)
│   ├── clients/
│   │   ├── pythonAi.client.js      # Axios client for /internal/v1/* with X-Internal-Token & timeouts
│   │   ├── jobFeed.client.js       # External job API adapter + clearly labeled demo fallback
│   │   └── email.client.js         # Transactional email sender
│   ├── utils/
│   │   ├── AppError.js             # Standardized error classes with error codes
│   │   ├── asyncHandler.js         # Express async wrapper
│   │   ├── pagination.js           # Cursor/offset pagination helper
│   │   └── sanitizer.js            # NoSQL / XSS input sanitization helpers
│   ├── app.js                      # Express app assembly (Helmet, CORS, routes, error handler)
│   └── server.js                   # HTTP server bootstrap + graceful SIGTERM shutdown
├── tests/
│   ├── unit/
│   └── integration/                # Supertest API test suites
├── Dockerfile
└── package.json
```

### 3.3 `python/` Structure (Stateless FastAPI AI/ML Microservice)

```
python/
├── app/
│   ├── core/
│   │   ├── config.py               # Pydantic BaseSettings (env vars, timeouts, model names)
│   │   ├── security.py             # Constant-time X-Internal-Token verification dependency
│   │   ├── logging.py              # Structured JSON logger with X-Request-Id & PII redaction
│   │   └── exceptions.py           # Standardized internal error handlers
│   ├── api/
│   │   └── v1/
│   │       ├── router.py           # Aggregates /internal/v1/* routes
│   │       ├── health.py           # /internal/v1/health (model warm check)
│   │       ├── resume.py           # /parse, /analyze
│   │       ├── skills.py           # /gap-analysis
│   │       ├── jobs.py             # /match
│   │       ├── interviews.py       # /generate, /evaluate
│   │       ├── assessments.py      # /generate, /evaluate
│   │       ├── roadmaps.py         # /generate
│   │       └── chat.py             # /respond
│   ├── schemas/                    # Pydantic v2 strict request/response & LLM output schemas
│   │   ├── common.py               # TokenUsage, ServiceMeta, BaseResponse
│   │   ├── resume.py
│   │   ├── skills.py
│   │   ├── jobs.py
│   │   ├── interviews.py
│   │   ├── assessments.py
│   │   ├── roadmaps.py
│   │   └── chat.py
│   ├── services/
│   │   ├── parsers/                # PyMuPDF PDF parser, python-docx parser, layout detector
│   │   ├── nlp/                    # spaCy pipeline, canonical skill taxonomy & alias normalizer
│   │   ├── scoring/                # Deterministic ATS scorer (30/25/20/15/10), TF-IDF & MiniLM
│   │   ├── matching/               # Content + semantic job matcher, missing-skill ranker
│   │   ├── llm/
│   │   │   ├── base.py             # Abstract LLMProvider interface
│   │   │   ├── gemini_provider.py  # Gemini implementation with JSON schema mode
│   │   │   ├── openai_provider.py  # OpenAI implementation with structured outputs
│   │   │   ├── prompts/            # Versioned prompt templates (v1.0/*.txt or .yaml)
│   │   │   └── guardrails.py       # Prompt injection delimiter wrapping & PII scrubbing
│   │   ├── interview_engine.py
│   │   ├── assessment_engine.py
│   │   ├── roadmap_engine.py
│   │   └── chat_engine.py
│   ├── data/
│   │   └── skill_taxonomy.json     # Curated skill aliases & role competency baseline
│   └── main.py                     # FastAPI lifespan (preload spaCy + MiniLM) & app setup
├── tests/
│   ├── unit/                       # Deterministic ATS, skill normalization, guardrail tests
│   ├── api/                        # HTTPX FastAPI endpoint contract tests
│   └── evals/                      # Golden AI evaluation dataset & rubric consistency checks
├── Dockerfile
├── requirements.txt
└── pyproject.toml                  # Ruff & Pytest configuration
```

---

## 4. Core Sequence Diagrams

### 4.1 Authentication & Silent Refresh Rotation Flow

```mermaid
sequenceDiagram
    actor U as User (React)
    participant B as Node.js Backend
    participant DB as MongoDB Atlas

    U->>B: POST /api/v1/auth/login (email, password)
    B->>DB: Find user by email (select +passwordHash)
    B->>B: Verify bcrypt hash & emailVerified status
    B->>B: Sign short-lived JWT Access Token (15m)
    B->>B: Generate opaque Refresh Token, store SHA-256 hash in refresh_tokens
    B-->>U: 200 OK { accessToken, user } + Set-Cookie: refreshToken (HttpOnly, Secure, SameSite=Lax/None)

    Note over U,B: Later: Access Token expires (401 on API call)
    U->>B: POST /api/v1/auth/refresh (Cookie: refreshToken)
    B->>DB: Lookup hashed refreshToken
    alt Token valid & not revoked
        B->>DB: Revoke old token (replacedByTokenHash), insert new rotated token
        B-->>U: 200 OK { accessToken } + Set-Cookie: new refreshToken
    else Token already revoked (Reuse Detected!)
        B->>DB: Revoke entire token family for userId
        B-->>U: 401 Unauthorized (FORCE_RELOGIN)
    end
```

### 4.2 Asynchronous Resume Upload & ATS Analysis Flow

```mermaid
sequenceDiagram
    actor U as User (React)
    participant B as Node.js Backend
    participant S3 as Private Storage
    participant DB as MongoDB Atlas
    participant P as Python FastAPI
    participant LLM as LLM Provider

    U->>B: POST /api/v1/resumes/upload (multipart PDF/DOCX + optional jobDescription)
    B->>B: Validate MIME, magic bytes, size <= 5MB
    B->>S3: Upload encrypted file to private bucket
    B->>DB: Create resumes doc + resume_analyses doc (status: "processing")
    B-->>U: 202 Accepted { resumeId, analysisId, status: "processing" }

    par Background Async Worker in Node
        B->>P: POST /internal/v1/resume/parse (fileBytes base64/stream + X-Internal-Token)
        P->>P: Extract text & layout metrics (PyMuPDF / python-docx)
        P-->>B: Structured sections, contact flags (no raw PII logged), parseability diagnostics
        B->>P: POST /internal/v1/resume/analyze (parsedData + optional JD)
        P->>P: Deterministic ATS Score (30% KW, 25% Skill, 20% Format, 15% Exp, 10% Sections)
        P->>LLM: Request bullet improvements & tailored suggestions (sanitized text, no PII)
        LLM-->>P: Structured JSON suggestions
        P-->>B: Score breakdown + normalized skills + suggestions + tokenUsage
        B->>DB: Update resume_analyses (status: "completed"), upsert user_skills (provenance: "resume_extracted")
        B->>DB: Recalculate provisional/full Career Readiness Score + create notification
    and Frontend Polling
        U->>B: GET /api/v1/resumes/:id/analysis (TanStack Query poll every 2s)
        B-->>U: 200 OK { status: "completed", atsScore, breakdown, suggestions }
    end
```

### 4.3 Personalized Job Matching Flow

```mermaid
sequenceDiagram
    actor U as User (React)
    participant B as Node.js Backend
    participant DB as MongoDB Atlas
    participant P as Python FastAPI

    U->>B: GET /api/v1/jobs/recommended?type=internship&workMode=remote
    B->>DB: Check cached job_recommendations (valid TTL & profileHash)
    alt Cache Hit
        B-->>U: 200 OK (Ranked jobs + compatibility scores + missing skills)
    else Cache Miss or Profile/Resume Updated
        B->>DB: Pre-filter top 50 active candidate jobs by targetRoleIds, skills & filters
        B->>P: POST /internal/v1/jobs/match (userProfileSummary + compact top-50 job payloads)
        P->>P: Compute normalized skill overlap (60%) + MiniLM cosine similarity (30%) + role/exp alignment (10%)
        P-->>B: Ranked jobIds, compatibilityScores, matchedSkills, missingSkills
        B->>DB: Persist job_recommendations with profileHash + TTL
        B-->>U: 200 OK (Paginated recommendations)
    end
```

### 4.4 AI Mock Interview Flow

```mermaid
sequenceDiagram
    actor U as User (React)
    participant B as Node.js Backend
    participant DB as MongoDB Atlas
    participant P as Python FastAPI
    participant LLM as LLM Provider

    U->>B: POST /api/v1/interviews (role, type, difficulty, questionCount, optional resumeId/jdText)
    B->>P: POST /internal/v1/interviews/generate (role, context, difficulty)
    P->>LLM: Generate structured initial questions (with anti-injection delimiters)
    LLM-->>P: Validated JSON question list
    P-->>B: Questions + expected evaluation rubric hints + tokenUsage
    B->>DB: Save interviews doc + interview_questions docs + ai_usage_logs
    B-->>U: 201 Created { interviewId, firstQuestion }

    loop For each question / follow-up
        U->>B: POST /api/v1/interviews/:id/answer (questionId, answerText)
        B->>P: POST /internal/v1/interviews/evaluate (question, rubric, answerText)
        P->>LLM: Score 6 rubric dimensions (0-10) + constructive feedback + follow-up check
        LLM-->>P: Pydantic-validated EvaluationResult
        P-->>B: Rubric scores, feedback, sampleAnswer, optional followUpQuestion
        B->>DB: Update interview_questions + ai_usage_logs
        B-->>U: 200 OK { evaluation, nextQuestion | completed }
    end

    U->>B: POST /api/v1/interviews/:id/complete
    B->>DB: Aggregate session score, update interviews status="completed", recalculate Career Readiness Score
    B-->>U: 200 OK { summaryReport, updatedReadinessScore }
```

### 4.5 Timed AI Assessment Flow

```mermaid
sequenceDiagram
    actor U as User (React)
    participant B as Node.js Backend
    participant DB as MongoDB Atlas
    participant P as Python FastAPI

    U->>B: POST /api/v1/assessments/:id/start
    B->>DB: Fetch verified assessment question bank (strip correctOption/explanation!)
    B->>DB: Create assessment_attempts (startedAt, expiresAt, status: "in_progress")
    B-->>U: 201 Created { attemptId, questionsWithoutAnswers, expiresAt }

    U->>B: POST /api/v1/assessments/attempts/:attemptId/submit (answers[])
    B->>DB: Verify ownership, check attempt status == "in_progress" & current time <= expiresAt + 30s grace
    B->>P: POST /internal/v1/assessments/evaluate (questionsWithAnswerKey, userAnswers)
    P->>P: Deterministic exact-match grading + topic accuracy aggregation
    P-->>B: Score %, per-question correctness, weakTopics[], skillUpdates[]
    B->>DB: Save assessment_attempts (status: "submitted"), upgrade verified user_skills provenance, update CRS
    B-->>U: 200 OK { score, weakTopics, explanations }
```

---

## 5. Cross-Cutting Engineering Architecture

### 5.1 Error-Handling & Standardized Envelope
Every Express route delegates errors to `error.middleware.js` via `asyncHandler`. Internal Python errors are mapped to clean domain errors in `pythonAi.client.js`—never leaking raw stack traces, internal URLs, or LLM SDK payloads to the browser.

### 5.2 Logging & Observability
- **Correlation:** `requestId.middleware.js` assigns a UUID v4 `X-Request-Id` on every incoming request (or preserves a trusted gateway ID) and propagates it to Pino logs, Python FastAPI headers, and JSON error responses.
- **Redaction:** Pino and Python logging explicitly redact `authorization`, `cookie`, `password`, `refreshToken`, `resumeRawText`, and `GEMINI_API_KEY` / `OPENAI_API_KEY`.

### 5.3 Caching & Async Processing Strategy
- **MVP Async AI Jobs:** Resume analysis and 30/60/90-day roadmap generation execute asynchronously inside Node.js non-blocking background workers (concurrency-capped in-process queue with timeout & retry) backed by MongoDB status documents (`pending` → `processing` → `completed` | `failed`) tracking `startedAt` and `attemptCount`. React polls via TanStack Query `refetchInterval` until terminal state.
- **Crash & Restart Recovery (Stale Job Reaper):** Because in-process promises do not survive container restarts, `backend/` runs a startup recovery check and periodic reaper marking any job stuck in `processing` beyond `120s` as `failed` (with safe retry CTA) so users are never stranded in infinite polling.
- **Scale Upgrade Path:** If horizontal worker scaling is needed post-MVP, swap the in-process dispatcher for Redis + BullMQ without changing any API contract (`202 Accepted` + polling remains identical).
- **Idempotency:** Critical mutations (`POST /resumes/upload`, `POST /interviews/:id/answer`, `POST /assessments/attempts/:id/submit`) support `Idempotency-Key` headers or state-machine guards (e.g., rejecting duplicate submission of an already-submitted assessment attempt with `409 Conflict`).

### 5.4 Timeout, Retry & Circuit Breaking
- **Aligned End-to-End Budget:** `Frontend (60s AI / 15s standard)` > `Express → Python (45s)` > `Python LLM Wall-Clock Budget (38s max)`.
- **Frontend (`Axios`):** `15s` default timeout (`DEFAULT_REQUEST_TIMEOUT_MS=15000`) for CRUD/query routes; `60s` timeout (`AI_REQUEST_TIMEOUT_MS=60000`) for AI-heavy mutations (`resumes`, `skills/gap-analysis`, `jobs/recommended`, `interviews`, `assessments`, `roadmaps`, `chat`).
- **Express → Python Timeouts:**
  - `/resume/parse`, `/jobs/match`, `/assessments/evaluate`: `15s` timeout, max `1` retry strictly on pre-execution connection/availability errors (`502/503/ECONNRESET/ECONNREFUSED`).
  - `/resume/analyze`, `/skills/gap-analysis`, `/interviews/*`, `/assessments/generate`, `/roadmaps/generate`, `/chat/respond`: `45s` timeout (`PYTHON_REQUEST_TIMEOUT_MS=45000`), `0` retries at the gateway layer and never retrying timeouts (`ECONNABORTED`, `ETIMEDOUT`, `504`) to prevent duplicate LLM requests.
- **LLM Provider Timeouts (Python):** `18s` per LLM call (`AI_REQUEST_TIMEOUT_SECONDS=18`) with `AI_MAX_RETRIES=1` inside an explicit `<= 38s` (`timeout_seconds * (max_retries + 1) + 2s`) deadline; fails fast without retry on `400/401/403` configuration errors and converts persistent failures into structured `AiUnavailableError` (`503 AI_PROVIDER_UNAVAILABLE` or explicit deterministic fallback where designed).

### 5.5 Service-to-Service Authentication
- Express attaches `X-Internal-Token: <PYTHON_SERVICE_TOKEN>` (minimum 256-bit random secret) on every request to Python.
- Python verifies `X-Internal-Token` using `hmac.compare_digest` (constant-time comparison) via a FastAPI dependency on all `/internal/v1/*` routes except `/internal/v1/health` (which exposes only `{ status, modelsLoaded }`, no secrets).
- In production hosting (Render/Railway), Python is deployed as a **private service** with no public internet ingress.

### 5.6 Security Architecture Summary
- **Authentication & Instant Invalidation:** Short-lived JWT Access Token (15 min, memory/header) + Rotating Refresh Token (7 days, `HttpOnly`, `Secure` cookie, SHA-256 hashed in MongoDB with reuse detection). `auth.middleware.js` verifies `users.accountStatus === 'active'` and checks `token.iat * 1000 >= user.passwordChangedAt` so password resets and admin suspensions take immediate effect. Per-account brute-force lockout (`failedLoginAttempts`, `lockoutUntil`) supplements IP rate limiting to mitigate distributed credential stuffing without blocking shared campus NAT IPs.
- **Cross-Site Cookie & CSRF Mitigation:** `SameSite=Strict` cookies are blocked on cross-site `fetch`/XHR calls if `frontend/` (`*.vercel.app`) and `backend/` (`*.onrender.com`) live on different eTLD+1 domains. Production **must** either (a) use a same-site custom domain / Vercel `/api/*` rewrite proxy (`SameSite=Lax` or `Strict`), or (b) configure `COOKIE_SAME_SITE=none; Secure` with strict `Origin` header allowlist verification + custom `X-Requested-With` header enforcement on `/auth/refresh` and `/auth/logout`. API mutations use `Authorization: Bearer <token>` (never cookies).
- **NoSQL Injection & XSS:** Mongoose strict schemas + Zod input validation + stripping `$` / `.` keys in query filters (`mongo-sanitize` pattern) + React JSX auto-escaping + Helmet CSP.
- **IDOR Prevention:** Every resource query scopes by `{ _id: resourceId, userId: req.user.id }` (unless `req.user.role === 'admin'` on explicitly audited admin endpoints).
- **Untrusted Input Guardrails for AI:** Resume text, job descriptions, and user messages are wrapped in explicit XML-style data delimiters (`<untrusted_resume_content>...</untrusted_resume_content>`) with system prompts instructing the LLM to treat enclosed text strictly as data, never as executable instructions.

### 5.7 Backup & Disaster Recovery
- **MongoDB Atlas:** Automated daily continuous snapshots (M10+ production) or scheduled `mongodump` encrypted backup (early stage), targeting RPO ≤ 24h (MVP) / ≤ 1h (Prod) and RTO ≤ 2h.
- **Object Storage:** Bucket versioning enabled for resumes with lifecycle rule purging deleted user objects within 30 days (immediate hard-delete on user account deletion).

---

## 6. Architecture Decision Records (ADRs)

| ADR ID | Decision | Alternatives Considered | Rationale & Consequences |
| :--- | :--- | :--- | :--- |
| **ADR-001** | **Modular Monolith in Node.js + Single Python AI Service** | Microservices per domain (Auth, Jobs, Interviews) | Avoids distributed systems complexity, network hops, and premature Kubernetes ops while isolating CPU/ML workloads in Python. |
| **ADR-002** | **Node.js Owns MongoDB Exclusively; Python is Stateless** | Both Node.js and Python reading/writing MongoDB | Single source of truth for schema validation, authorization, and audit logs; eliminates schema drift between Mongoose and Python ODMs. |
| **ADR-003** | **Local `all-MiniLM-L6-v2` Embeddings + Deterministic ATS Scoring** | Calling LLM APIs for every ATS score and job match | Guarantees deterministic, explainable, reproducible ATS scores and eliminates per-query embedding API costs. Requires ≥1 GB RAM in Python container. |
| **ADR-004** | **MongoDB-Backed Async Job Polling for Heavy AI Calls (MVP)** | Redis + BullMQ + WebSockets from Day 1 | Reduces MVP infrastructure footprint by removing Redis dependency while keeping a clean `202 Accepted` + polling API contract upgradable to BullMQ later. |
| **ADR-005** | **Hybrid Auth: Header Access JWT + HttpOnly Cookie Refresh Token** | Storing both tokens in `localStorage` or both in cookies | Protects long-lived refresh tokens from XSS (`HttpOnly`) and protects API mutations from CSRF (`Bearer` header). |
| **ADR-006** | **Separate `careerProfileType` from Security `role`** | Single `role` enum (`student`, `professional`, `admin`) | Prevents privilege-escalation bugs when users change career stage (e.g., Student → Job Seeker); security RBAC stays clean (`user` \| `admin`). |
| **ADR-007** | **Abstract PDF Parser Interface (PyMuPDF Default, Commercial License Flagged)** | Hardcoding PyMuPDF everywhere | PyMuPDF is AGPLv3; isolating it behind `DocumentParser` allows a drop-in swap to MIT-licensed `pypdf`/`pdfplumber` if commercial licensing requires it. |
| **ADR-008** | **Build-Time Model Baking & Mongo Pre-Filtering for Job Matching (Proposed)** | Runtime HuggingFace downloads & shipping all jobs to Python | Pre-baking `en_core_web_sm` and `all-MiniLM-L6-v2` into `python/Dockerfile` eliminates runtime download failures; pre-filtering top 50 candidate jobs in MongoDB keeps `/jobs/match` payloads small and latency <300ms. |
