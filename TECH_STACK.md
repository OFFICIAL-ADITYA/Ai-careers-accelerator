# Technology Stack — CareerPilot AI (AI Career Accelerator)

> **Document Status:** Planning & Architecture Phase (Proposed & Confirmed Stack Decisions)  
> **Last Updated:** 2026-12-09  
> **Scope:** Frontend (`frontend/`), Backend (`backend/`), AI/ML Microservice (`python/`), Infrastructure & Tooling

---

## 1. Technology Philosophy & Selection Guardrails

CareerPilot AI is architected as a **MERN (MongoDB, Express, React, Node.js) modular monolith** paired with a **stateless Python (FastAPI) AI/ML microservice**. Every technology choice follows four principles:

1. **Single Responsibility per Layer:** React handles UI/UX; Express owns identity, persistence, business rules, and orchestration; FastAPI owns NLP, embeddings, deterministic scoring algorithms, and LLM prompt orchestration.
2. **Zero Overlapping Dependencies:** One router, one server-state library, one form/validation pair, one CSS/component system, one HTTP client, one linter/formatter per runtime.
3. **Deterministic First, LLM Second:** Numerical scoring (ATS score, skill compatibility, Career Readiness Score, MCQ grading) runs deterministically in Python/Node.js. LLMs are strictly used for qualitative feedback, question generation, semantic phrasing, and conversational coaching.
4. **Verify Before Locking Versions:** Exact package patch versions and transitive peer compatibility must be verified via `npm view` / `pip index` and locked (`package-lock.json`, `requirements.lock` or `uv.lock`) during **Phase 1** initialization. Version targets listed below represent supported LTS/major baselines, not unverified lockfile claims.

---

## 2. Frontend Stack (`frontend/`)

| Category                   | Selected Technology                         | Target Baseline                                                 | MVP / Future | Selection Rationale                                                                                                           |
| :------------------------- | :------------------------------------------ | :-------------------------------------------------------------- | :----------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **UI Framework**           | React.js                                    | React `^19.3.1` (Verified in `TASK-001`)                      | MVP          | Rich ecosystem, concurrent rendering, verified compatibility with `react-redux@9`, `recharts@3`, `framer-motion@15`, `@testing-library/react@16`. |
| **Build Tool**             | Vite                                        | Vite `^8.4.2` + `@vitejs/plugin-react@^6.3.1`                   | MVP          | Fast HMR, ESM-native bundling, clean `VITE_` env variable isolation.                                                          |
| **Language**               | JavaScript (ES6+ / JSX)                     | ES2022+                                                         | MVP          | Mandated stack; strict JSDoc + ESLint rules enforce type safety discipline without TS compilation overhead.                   |
| **Styling**                | Tailwind CSS                                | Tailwind `^4.3.5` + `@tailwindcss/vite@^4.3.5`                  | MVP          | CSS-first v4 engine with native Vite plugin, dark mode, and design tokens.                                                   |
| **Component System**       | Shadcn UI (Radix Primitives)                | Latest CLI copy-in                                              | MVP          | Accessible (WCAG 2.2 AA baseline via Radix), owns source code directly in `frontend/src/components/ui`, zero runtime lock-in. |
| **Routing**                | React Router                                | v6.x / v7.x (library mode)                                      | MVP          | Declarative nested routes, protected route guards, lazy route code-splitting.                                                 |
| **Global Client State**    | Redux Toolkit                               | v2.x                                                            | MVP          | Strictly scoped to global UI/auth session state (theme, sidebar collapse, active auth metadata, notification badge).          |
| **Server State & Caching** | TanStack Query                              | v5.x                                                            | MVP          | Deduplication, background refetch, optimistic updates (save job, Kanban drag), and built-in polling for async AI jobs.        |
| **HTTP Client**            | Axios                                       | v1.x                                                            | MVP          | Request/response interceptors for attaching short-lived access tokens and silent refresh-token rotation on `401`.             |
| **Forms & Validation**     | React Hook Form + Zod                       | RHF `^7.93.0` + Zod `^4.6.7`                                    | MVP          | Minimal re-renders, declarative schema validation shared conceptually with backend Zod contracts.                             |
| **Animation**              | Framer Motion                               | `^15.0.2`                                                       | MVP          | Subtle transitions, Kanban/drawer motion, respects `prefers-reduced-motion`.                                                  |
| **Icons**                  | Lucide React                                | `^1.89.0`                                                       | MVP          | Tree-shakeable, consistent 1.5px/2px stroke iconography matching Shadcn UI.                                                   |
| **Data Visualization**     | Recharts                                    | `^3.11.3`                                                       | MVP          | Composable React charts (radar charts for skill gaps, area/line charts for Career Readiness Score trends).                    |
| **Code Quality**           | ESLint + Prettier                           | ESLint `^9.39.5` (pinned for `jsx-a11y` peer compat) + Prettier `^3.10.2` | MVP          | Enforces ES6+ standards, React Hooks rules, and accessibility (`eslint-plugin-jsx-a11y`).                                     |
| **Testing**                | Vitest + React Testing Library + Playwright | Vitest `^5.1.2`, RTL `^16.3.3`, Playwright v1.x (Phase 14)      | MVP          | Fast unit/component testing aligned with Vite plus full-stack E2E browser journeys.                                           |

### Frontend Alternatives Considered & Trade-offs

- **Next.js vs React + Vite:** Rejected Next.js per mandatory MERN stack directive; our SaaS core is behind authentication where client-side SPA + dedicated Node API gateway provides cleaner separation from the Python service. (Marketing landing page SEO can be handled via static pre-rendering or lightweight meta tags if needed later.)
- **Redux Toolkit vs Zustand:** Mandated RTK for global client state alongside TanStack Query for server state. To prevent state duplication, **never store API fetched entities in Redux**; Redux holds only ephemeral client/UI/session metadata.

---

## 3. Backend Stack (`backend/`)

| Category                    | Selected Technology                                          | Target Baseline                    | MVP / Future                                 | Selection Rationale                                                                                                                  |
| :-------------------------- | :----------------------------------------------------------- | :--------------------------------- | :------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| **Runtime**                 | Node.js                                                      | Node 22 LTS (verified `v22.23.5`)  | MVP                                          | Active LTS stability, native `fetch`/crypto support, high I/O concurrency for API gateway orchestration.                             |
| **Web Framework**           | Express.js                                                   | Express `^5.3.0`                   | MVP                                          | Native async error handling in Express 5, clean modular router/controller/service layering.                                          |
| **Database ODM**            | Mongoose                                                     | Mongoose `^9.13.3`                 | MVP                                          | Schema enforcement, compound index definitions, middleware hooks, lean queries for MongoDB Atlas.                                    |
| **Authentication**          | `jsonwebtoken` + `bcrypt`                                    | `jsonwebtoken@^9.0.3`, `bcrypt@^6.0.0` | MVP                                          | Short-lived JWT access tokens + opaque/hashed rotating refresh tokens stored in HTTP-only cookies.                                   |
| **Validation**              | Zod                                                          | Zod `^4.6.7`                       | MVP                                          | Type-safe runtime validation for `req.body`, `req.query`, `req.params`, and Python internal responses.                               |
| **File Upload Handling**    | Multer                                                       | Multer `^2.5.0`                    | MVP                                          | Controlled memory/stream upload with strict MIME, magic-byte, and `MAX_FILE_SIZE_MB` (5 MB) enforcement.                             |
| **Security Middleware**     | Helmet, `cors`, `express-rate-limit`                         | Latest stable                      | MVP                                          | Security headers, strict origin allowlisting, IP + user-scoped rate limiting.                                                        |
| **Logging**                 | Pino (`pino` + `pino-http`)                                  | Pino v9.x                          | MVP                                          | Ultra-low-overhead JSON structured logging with request ID correlation and built-in field redaction (`redact`).                      |
| **API Documentation**       | `swagger-jsdoc` + `swagger-ui-express` (or YAML OpenAPI 3.1) | OpenAPI 3.0/3.1                    | MVP                                          | Auto-served interactive API contract aligned with [API_DOCUMENTATION.md](file:///c:/Users/dell/Desktop/career/API_DOCUMENTATION.md). |
| **HTTP Client (to Python)** | Axios (with timeout & retry interceptor)                     | v1.x                               | MVP                                          | Dedicated internal client injecting `X-Internal-Token` and `X-Request-Id` with circuit-breaker/timeout guards.                       |
| **Email Transport**         | Nodemailer (`nodemailer@^10.6.5`) + Resend HTTP adapter      | Verified in `TASK-013`             | MVP (Verification/Reset) / Post-MVP (Digest) | Needed in MVP for email verification & password reset; local dev uses Mailpit/console adapter.                              |
| **Object Storage SDK**        | `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` (`^3.1187.0`) | Verified in `TASK-013`      | MVP                                          | S3-compatible private bucket operations (AWS S3, Cloudflare R2, MinIO) with signed URL generation.                                   |
| **Code Quality & Testing**  | ESLint + Prettier + Supertest + Vitest + `mongodb-memory-server` | Supertest `^7.3.2`, Vitest `^5.1.2` | MVP                                       | Integration testing of Express routes & Mongoose models against an isolated ephemeral MongoDB instance.                              |

### Backend Alternatives Considered & Trade-offs

- **Pino vs Winston:** Selected **Pino** for lower CPU overhead and native structured JSON redaction paths (`req.headers.authorization`, `*.password`, `*.resumeText`).
- **Zod vs Joi:** Selected **Zod** across both Frontend and Backend for unified validation vocabulary and concise composable schemas.
- **Multer Memory vs Disk Storage:** Selected **Multer memory storage (5 MB cap)** followed by magic-byte verification and streaming upload to private object storage—avoids orphaned local temp files and disk-exhaustion vectors.

---

## 4. Python AI/ML Service Stack (`python/`)

| Category                     | Selected Technology                                                        | Target Baseline                   | MVP / Future | Selection Rationale                                                                                                             |
| :--------------------------- | :------------------------------------------------------------------------- | :-------------------------------- | :----------- | :------------------------------------------------------------------------------------------------------------------------------ |
| **Runtime**                  | Python                                                                     | Python `>=3.11,<3.14` (verified `3.13.17`) | MVP          | Prebuilt Windows & Linux wheel availability verified via `pip install --dry-run` in `TASK-001`.                                   |
| **Web Framework**            | FastAPI                                                                    | FastAPI 0.110+                    | MVP          | Async-capable, automatic Pydantic v2 validation, clean OpenAPI internal docs.                                                   |
| **ASGI Server**              | Uvicorn (with Gunicorn worker manager in prod)                             | Uvicorn 0.29+                     | MVP          | High-performance ASGI serving with configurable worker timeouts.                                                                |
| **Data Validation**          | Pydantic v2                                                                | Pydantic 2.x                      | MVP          | Enforces strict JSON contracts for both Express requests and structured LLM outputs.                                            |
| **PDF Parsing**              | PyMuPDF (`fitz`)                                                           | Latest stable                     | MVP          | Fast, layout-aware PDF text & block extraction (detects multi-column/image-only PDFs for ATS parseability scoring).             |
| **DOCX Parsing**             | `python-docx`                                                              | Latest stable                     | MVP          | Reliable paragraph, table, and section extraction from `.docx` files.                                                           |
| **NLP Pipeline**             | spaCy (`en_core_web_sm` / `md`)                                            | spaCy 3.7+                        | MVP          | Tokenization, lemmatization, entity recognition, and phrase matching for deterministic skill normalization.                     |
| **ML & Numerical**           | Scikit-learn, NumPy, Pandas                                                | Latest stable 3.11-compat         | MVP          | TF-IDF vectorization, cosine similarity, weighted score aggregation, normalization matrices.                                    |
| **Semantic Embeddings**      | `sentence-transformers` (`all-MiniLM-L6-v2`)                               | v2.x / v3.x                       | MVP          | Compact (~90 MB), fast CPU-friendly local embedding model for resume-to-JD and job semantic matching without per-call LLM cost. |
| **LLM Provider Abstraction** | `google-genai` (Gemini) / `openai` behind internal `LLMProvider` interface | Latest official SDKs              | MVP          | Provider-independent interface allowing seamless switch between Gemini and OpenAI via `AI_PROVIDER` env var.                    |
| **Speech-to-Text (Voice)**   | OpenAI Whisper API / Deepgram / Browser Web Speech fallback                | Post-MVP                          | Post-MVP     | Deferred to Post-MVP (Module 5 Voice Interviews); keeps MVP container footprint lean.                                           |
| **Code Quality & Testing**   | Ruff + Pytest + HTTPX                                                      | Ruff 0.4+, Pytest 8+, HTTPX 0.27+ | MVP          | Single fast Rust-based linter/formatter (Ruff) + async FastAPI test client (HTTPX).                                             |

### Python AI Stack Trade-offs

- **Local `all-MiniLM-L6-v2` vs External Embedding API:** Running `all-MiniLM-L6-v2` locally in Python eliminates network latency and API costs for job matching and skill similarity, while keeping sensitive resume text in-house for deterministic operations. Requires ~512 MB–1 GB RAM in the Python container.
- **No Vector Database in MVP:** CareerPilot AI's MVP corpus (curated roles, ~500–5,000 jobs, user profile context) fits comfortably in memory/MongoDB + NumPy cosine similarity. Introducing Pinecone/Qdrant/Weaviate in MVP violates KISS; RAG vector indexing is explicitly deferred to Post-MVP (Module 10).

---

## 5. Database, Storage & External Services

| Component                    | Selected Technology                                                                                   | Purpose                                                                                                                                                                   | MVP / Future                      |
| :--------------------------- | :---------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------- |
| **Primary Database**         | MongoDB Atlas (M0 dev / M10+ prod)                                                                    | Authoritative persistence for all 26 collections (`users`, `resumes`, `jobs`, `interviews`, etc.)                                                                         | MVP                               |
| **Private Object Storage**   | S3-Compatible Private Bucket (AWS S3 / Cloudflare R2 / MinIO for local Docker dev)                    | Encrypted-at-rest storage of uploaded PDF/DOCX resumes accessed solely via short-lived pre-signed URLs or backend proxy streams                                           | MVP                               |
| **LLM Provider**             | Google Gemini API (primary) or OpenAI API (fallback)                                                  | Interview question generation, answer rubric feedback, resume bullet suggestions, roadmap narrative, AI chat                                                              | MVP                               |
| **Job Listing Provider**     | Authorized API adapter (scheduled background sync) + Verified Demo Seed Dataset | Populates normalized `jobs` collection via scheduled cron/admin sync (never live per-search API proxy, avoiding daily quota exhaustion); falls back to clearly labeled demo dataset if unconfigured | MVP |
| **Email Service**            | Resend / Postmark / SMTP (Mailpit in dev)                                                             | Transactional email verification and password reset links                                                                                                                 | MVP                               |
| **Coding Execution Sandbox** | Judge0 CE (self-hosted container or managed API) or Piston                                            | Isolated execution for coding assessments                                                                                                                                 | Post-MVP                          |
| **Cache / Async Queue**      | In-memory job state in MongoDB (MVP) → Redis + BullMQ (Scale/Post-MVP)                                | MVP tracks async AI task states (`pending`, `processing`, `completed`, `failed`) in MongoDB; Redis added only when horizontal scaling requires distributed caching/queues | MVP (Mongo) / Post-MVP (Redis)    |
| **Malware Scanning**         | Magic-byte + MIME + structural parser check (MVP) + ClamAV sidecar / S3 Malware Protection (Prod)     | Prevents malicious file payloads                                                                                                                                          | MVP (validation) / Prod (AV scan) |

---

## 6. Deployment, CI/CD & Observability

| Layer                        | Technology                                                                 | Rationale                                                                                                                           |
| :--------------------------- | :------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| **Local Development**        | Docker + Docker Compose                                                    | Single command spins up MongoDB, MinIO (S3), Mailpit, Node backend, Python AI service, and Vite frontend.                           |
| **Frontend Hosting**         | Vercel                                                                     | Automatic preview deployments, global CDN edge caching, zero-config Vite SPA routing (`vercel.json`).                               |
| **Backend & Python Hosting** | Render / Railway (Containerized Docker Services)                           | Supports private networking between Express and FastAPI; Python requires an **always-on** instance (>=1–2 GB RAM, no scale-to-zero) to avoid 30–60s cold starts and terminated async requests. |
| **CI/CD Pipeline**           | GitHub Actions                                                             | Runs ESLint, Prettier check, Ruff, Vitest, Supertest, Pytest, Playwright E2E, and Docker image build checks on every PR.            |
| **Observability**            | Pino JSON Logs + FastAPI Structlog/JSON + Sentry (Proposed Error Tracking) | Correlated via `X-Request-Id` across React → Express → FastAPI; `ai_usage_logs` collection tracks token cost & latency per feature. |

---

## 7. Package Management & Compatibility Guardrails

- **Frontend & Backend (`npm`):** Use Node 20 LTS / 22 LTS with `npm ci` in CI. Keep `frontend/package.json` and `backend/package.json` strictly isolated (do not share a root `node_modules`).
- **Python (`pip` + `venv` or `uv`):** Pin exact dependencies in `python/requirements.txt` (or `pyproject.toml` + lockfile). Verify PyTorch CPU-only wheel (`--index-url https://download.pytorch.org/whl/cpu`) so the Python Docker image stays under ~1.2 GB instead of downloading ~4 GB of CUDA libraries unnecessarily. Pre-download `en_core_web_sm` and `all-MiniLM-L6-v2` inside `python/Dockerfile` at image build time so production boots never depend on runtime HuggingFace/GitHub model fetches.
- **Compatibility Checkpoints (Phase 1 — Verified in `TASK-001`):**
  1. Verified React `19.3.1` + Vite `8.4.2` + Tailwind `4.3.5` + `recharts@3` + `framer-motion@15` + `@reduxjs/toolkit@2.16` + `@tanstack/react-query@5` compatibility; pinned `eslint@^9.39.5` due to `eslint-plugin-jsx-a11y@6.10.2` peer constraint (`eslint <=9`).
  2. Verified Python `3.13.17` prebuilt wheel resolution across `fastapi`, `spacy==3.8.18`, `numpy>=2`, `scikit-learn`, `sentence-transformers`, `torch` (CPU index), `pymupdf==2.2`, `google-genai`, `openai`, `ruff`, and `pytest`. (`python/.venv` currently contains lightweight dev/web/lint packages; full ML wheels are installed during Docker/Phase 5 setup.)

---

## 8. Estimated Infrastructure & AI Usage Costs (Proposed Projections)

> **Note:** Estimates below are planning projections based on publicly typical SaaS pricing tiers and assume external services are **not** free in production. Exact billing must be verified against provider pricing at deployment time.

| Stage            | Users (MAU) | Infrastructure (Vercel + Render/Railway + Atlas + R2)                                                | AI LLM API Usage (Gemini Flash / GPT-4o-mini class)         | Estimated Monthly Total |
| :--------------- | :---------- | :--------------------------------------------------------------------------------------------------- | :---------------------------------------------------------- | :---------------------- |
| **Local Dev**    | Developers  | \$0 (Docker Compose local)                                                                           | \$0–\$10 (dev test keys with strict quota cap)              | **\$0–\$10 / mo**       |
| **MVP Beta**     | 100–500 MAU | ~\$25–\$60 (Vercel Hobby/Pro, Render Starter/Standard 1GB–2GB for Python, Atlas M0/M2, R2 free tier) | ~\$15–\$40 (rate-limited AI calls, local MiniLM embeddings) | **\$40–\$100 / mo**     |
| **Early Growth** | 5,000 MAU   | ~\$150–\$300 (Atlas M10, scaled Node/Python instances, Redis, Sentry)                                | ~\$100–\$250 (prompt caching, token budgets per user tier)  | **\$250–\$550 / mo**    |

### Cost Control Mechanisms

1. **Local Embeddings & Deterministic ATS/Scoring:** Zero LLM token cost for ATS scoring, skill matching, job matching, and MCQ grading.
2. **Per-User Daily AI Quotas:** Enforce rate limits in Express (e.g., max X interview generations, Y roadmap regenerations, Z chat messages per day).
3. **Model Tiering:** Use cost-efficient fast models (e.g., Gemini Flash / GPT-4o-mini tier) for interactive feedback and chat, reserving larger models only if offline evaluation shows necessity.

---

## 9. Licensing Considerations

- **Application Stack:** MIT / Apache-2.0 / BSD-3-Clause (React, Express, FastAPI, Tailwind, Shadcn UI, Scikit-learn, PyTorch, spaCy).
- **Watchlist Items:**
  - **PyMuPDF (`fitz`):** Dual-licensed under **AGPLv3** and commercial license. **Architectural Decision Needed (ADR-007):** For open-source/academic or AGPL-compatible release, PyMuPDF is valid; for proprietary closed-source commercial SaaS distribution, either purchase a commercial Artifex PyMuPDF license or swap the PDF adapter to `pdfplumber` / `pypdf` (MIT/BSD) behind our `DocumentParser` abstraction.

---

## 10. Scalability Considerations

- **Stateless Horizontal Scaling:** Both Express (`backend/`) and FastAPI (`python/`) remain stateless (sessions in MongoDB + JWT, files in S3/R2). Multiple replicas can sit behind a load balancer without sticky sessions.
- **CPU-Bound Isolation:** NLP parsing and `sentence-transformers` inference run in dedicated Python workers so heavy PDF parsing never blocks the Node.js event loop.
- **Async Job Pattern:** Long-running AI workflows (full resume analysis, 90-day roadmap generation) return `202 Accepted` with a job/resource ID and update status asynchronously, preventing HTTP gateway timeouts.
