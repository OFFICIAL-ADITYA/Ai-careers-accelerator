# API Documentation & Contracts — CareerPilot AI

> **Document Status:** Planning & Contract Specification  
> **Public Base Path:** `/api/v1` (Node.js / Express API Gateway)  
> **Internal Base Path:** `/internal/v1` (Python FastAPI AI Service — **Private Network Only**)  
> **OpenAPI Compatibility:** OpenAPI 3.0 / 3.1 served at `/api/v1/docs` (non-production or authenticated admin)

---

## 1. Global API Conventions

### 1.1 Standard JSON Response Envelope
All `/api/v1/*` endpoints return a consistent envelope:

**Success (`2xx`):**
```json
{
  "success": true,
  "message": "Resume analysis completed",
  "data": {},
  "meta": {
    "requestId": "7f3c9a12-4e5b-4a8d-9c1e-0a1b2c3d4e5f",
    "timestamp": "2026-12-09T10:20:14.000Z"
  }
}
```

**Paginated Success:**
```json
{
  "success": true,
  "data": [],
  "meta": {
    "requestId": "...",
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 84,
      "totalPages": 5,
      "hasNextPage": true
    }
  }
}
```

**Error (`4xx` / `5xx`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input parameters",
    "details": [{ "field": "email", "message": "Must be a valid email address" }]
  },
  "meta": {
    "requestId": "7f3c9a12-4e5b-4a8d-9c1e-0a1b2c3d4e5f",
    "timestamp": "2026-12-09T10:20:14.000Z"
  }
}
```

### 1.2 Standard Conventions
- **Versioning:** URI-prefixed (`/api/v1`, `/internal/v1`). Breaking contract changes increment major version (`/v2`).
- **Request IDs:** Client may pass `X-Request-Id`; Express generates a UUID v4 if absent and propagates it to Pino, Python (`X-Request-Id`), and `meta.requestId`.
- **Pagination, Filtering & Sorting:** `?page=1&limit=20` (max `limit=50`), `?sort=-createdAt` (allowlisted fields only), domain-specific query filters.
- **File Uploads:** `multipart/form-data`, max `5 MB` (`MAX_FILE_SIZE_MB`), verified by extension + MIME + magic bytes (`%PDF-` or `PK\x03\x04`).
- **Async AI Processing & Polling:** Expensive AI calls (`POST /resumes/upload`, `POST /resumes/:id/analyze`, `POST /roadmaps/generate`) immediately return `202 Accepted` with `{ resourceId, status: "processing" }`. Frontend polls `GET` status endpoints every 2s until `completed` or `failed`.
- **Rate Limits:**
  - Auth endpoints: `10 req / 15 min` per IP
  - Standard authenticated CRUD: `120 req / min` per user
  - AI generation endpoints: `15 req / hour` per user (configurable per tier)

### 1.3 Common Error Codes
| HTTP Status | `error.code` | Meaning |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` / `INVALID_FILE_TYPE` | Zod schema or file validation failure |
| `401` | `UNAUTHORIZED` / `TOKEN_EXPIRED` / `FORCE_RELOGIN` | Missing, invalid, expired, or reused token |
| `403` | `FORBIDDEN` / `EMAIL_NOT_VERIFIED` | Insufficient role or resource ownership mismatch |
| `404` | `RESOURCE_NOT_FOUND` | Document does not exist or not owned by requester |
| `409` | `CONFLICT` / `ALREADY_SUBMITTED` | Duplicate email or invalid state transition |
| `413` | `PAYLOAD_TOO_LARGE` | File exceeds `MAX_FILE_SIZE_MB` |
| `429` | `RATE_LIMIT_EXCEEDED` / `AI_QUOTA_EXCEEDED` | Too many requests or daily AI budget reached |
| `502`/`503` | `AI_PROVIDER_UNAVAILABLE` | Upstream Python/LLM transient failure |

---

## 2. Public REST API Endpoints (`/api/v1`)

### 2.0 System Health (`/api/v1/health`)
| Method | Route | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Liveness & readiness check (MongoDB status + Python AI `/internal/v1/health` reachability, no secrets) |

### 2.1 Authentication (`/api/v1/auth`)
| Method | Route | Auth | Purpose | Rate Limit |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register user (`student`/`job_seeker`/`professional`) & send verification email | 10/15m IP |
| `POST` | `/api/v1/auth/verify-email` | Public | Verify email token (`{ token }`) | 10/15m IP |
| `POST` | `/api/v1/auth/resend-verification` | Public | Resend verification email (uniform `200 OK` to prevent enumeration) | 5/15m IP |
| `POST` | `/api/v1/auth/login` | Public | Issue JWT Access Token (15m) + `HttpOnly` Refresh Cookie (7d) | 10/15m IP |
| `POST` | `/api/v1/auth/refresh` | Refresh Cookie | Rotate refresh token & issue new access token | 20/15m IP |
| `POST` | `/api/v1/auth/logout` | Bearer + Cookie | Revoke active refresh token family & clear cookie | Standard |
| `POST` | `/api/v1/auth/forgot-password` | Public | Send single-use password reset email | 5/15m IP |
| `POST` | `/api/v1/auth/reset-password` | Public | Reset password with `{ token, newPassword }` | 5/15m IP |

**Example `POST /api/v1/auth/login`:**
```json
// Request
{ "email": "aarav.sharma@example.com", "password": "StrongPassword!123" }

// 200 OK Response
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "6757a1b2c3d4e5f6a7b8c901",
      "email": "aarav.sharma@example.com",
      "fullName": "Aarav Sharma",
      "role": "user",
      "onboardingCompleted": true
    }
  }
}
```

### 2.2 Users & Profile (`/api/v1/users`)
*All routes require Bearer JWT + verified email.*
| Method | Route | Ownership / RBAC | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/me` | Self | Get user account + `user_profiles` |
| `PUT` | `/api/v1/users/me/onboarding` | Self | Complete onboarding (`careerProfileType`, `primaryTargetRoleId`, `experienceLevel`, `weeklyLearningHours`) |
| `PATCH` | `/api/v1/users/me/profile` | Self | Update profile fields & `aiPersonalizationConsent` |
| `GET` | `/api/v1/users/me/export` | Self | Download JSON export of personal career data (`FR-008`) |
| `DELETE` | `/api/v1/users/me` | Self (Password confirm) | Hard-delete account, stored resumes & personal records (`FR-009`) |
| `GET` | `/api/v1/users/me/notifications` | Self | List paginated notifications (`?unreadOnly=true`) |
| `PATCH` | `/api/v1/users/me/notifications/:id/read` | Self (`userId` match) | Mark notification read |

### 2.3 Resumes & ATS Analysis (`/api/v1/resumes`)
*All routes require Bearer JWT + verified email + `resume.userId === req.user.id`.*
| Method | Route | Purpose | Status Codes / Idempotency |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/resumes/upload` | Upload PDF/DOCX (`file`, `title`, optional `jobDescriptionText`, `targetRoleId`), triggers async parse + ATS analysis | `202 Accepted` (`Idempotency-Key` supported) |
| `GET` | `/api/v1/resumes` | List user's uploaded resume versions | `200 OK` |
| `GET` | `/api/v1/resumes/:id` | Get resume metadata & short-lived signed download URL | `200 OK`, `403`/`404` |
| `POST` | `/api/v1/resumes/:id/analyze` | Re-run ATS analysis against a new Job Description | `202 Accepted` |
| `GET` | `/api/v1/resumes/:id/analysis` | Poll/fetch latest `resume_analyses` report | `200 OK` |
| `GET` | `/api/v1/resumes/compare?baseId=...&targetId=...` | Side-by-side ATS score delta across all 5 dimensions | `200 OK` |
| `DELETE` | `/api/v1/resumes/:id` | Delete resume object from S3/R2 and DB analyses | `200 OK` |

**Example `GET /api/v1/resumes/:id/analysis` (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "analysisId": "6757a1b2c3d4e5f6a7b8c905",
    "status": "completed",
    "analysisMode": "job_specific",
    "disclaimer": "Estimated ATS compatibility score for preparation only; employer systems vary.",
    "estimatedAtsScore": 74,
    "scoreBreakdown": {
      "keywordRelevance": { "score": 68, "weight": 0.30 },
      "skillsCompatibility": { "score": 78, "weight": 0.25 },
      "formattingParseability": { "score": 88, "weight": 0.20 },
      "experienceRelevance": { "score": 65, "weight": 0.15 },
      "sectionCompleteness": { "score": 70, "weight": 0.10 }
    },
    "matchedKeywords": ["Node.js", "Express", "MongoDB"],
    "missingKeywords": ["Docker", "Redis"],
    "bulletSuggestions": [
      {
        "originalSnippet": "Worked on backend APIs.",
        "issue": "Lacks measurable outcome and specific technology context.",
        "improvedSuggestion": "Designed and maintained RESTful APIs using Node.js and Express, improving response structure and validation coverage."
      }
    ]
  }
}
```

### 2.4 Skills & Skill Gap Analysis (`/api/v1/skills`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/skills` | Authenticated | Search/list canonical `skills` taxonomy (`?q=...&category=...`) for self-reporting |
| `GET` | `/api/v1/skills/roles` | Authenticated | List active `career_roles` catalog (`?category=...`) |
| `GET` | `/api/v1/skills/my-skills` | Self | List `user_skills` with provenance (`self_reported`, `resume_extracted`, `assessment_verified`) |
| `POST` | `/api/v1/skills/my-skills` | Self | Add or update self-reported skill (`skillId`, `proficiencyLevel`) |
| `DELETE` | `/api/v1/skills/my-skills/:skillId` | Self | Remove a `self_reported` skill (`409` if `assessment_verified`) |
| `POST` | `/api/v1/skills/gap-analysis` | Self | Trigger Python gap analysis for `careerRoleId` (updates `skill_gaps` & CRS) |
| `GET` | `/api/v1/skills/gap-analysis/:roleId` | Self | Retrieve computed skill gap breakdown, priority ranks & project suggestions |

### 2.5 Internships & Jobs (`/api/v1/jobs`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/jobs` | Authenticated | Search & filter active jobs (`?type=internship&workMode=remote&location=...&q=...&page=1`) |
| `GET` | `/api/v1/jobs/recommended` | Self | Personalized ranked jobs with compatibility % & missing skills |
| `GET` | `/api/v1/jobs/:id` | Authenticated | Job detail + user match breakdown + `isDemoData` indicator |
| `POST` | `/api/v1/jobs/:id/save` | Self | Bookmark job (`saved_jobs`) — idempotent |
| `DELETE` | `/api/v1/jobs/:id/save` | Self | Remove bookmark |
| `GET` | `/api/v1/jobs/saved` | Self | List bookmarked jobs |

### 2.6 AI Mock Interviews (`/api/v1/interviews`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/interviews` | Self (AI Quota) | Configure & generate session (`targetRoleTitle`, `interviewType`, `difficulty`, `questionCount`, `durationMinutes`) |
| `GET` | `/api/v1/interviews` | Self | List user's interview history |
| `GET` | `/api/v1/interviews/:id` | Self (`userId` match) | Get session details, questions & feedback |
| `POST` | `/api/v1/interviews/:id/answer` | Self (AI Quota) | Submit answer for `questionId`, get 6-dimension rubric evaluation & optional follow-up |
| `POST` | `/api/v1/interviews/:id/pause` | Self (`userId` match) | Pause active interview timer/session (`status: 'paused'`) |
| `POST` | `/api/v1/interviews/:id/resume` | Self (`userId` match) | Resume paused interview (`status: 'in_progress'`) |
| `POST` | `/api/v1/interviews/:id/complete` | Self (`userId` match) | Finalize interview, calculate `overallScore`, update CRS |

### 2.7 AI Assessments (`/api/v1/assessments`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/assessments` | Authenticated | List published assessments (`?category=...&difficulty=...`) |
| `POST` | `/api/v1/assessments/:id/start` | Self | Start timed attempt (returns sanitized questions without answer keys) |
| `POST` | `/api/v1/assessments/attempts/:attemptId/submit` | Self (`userId` match) | Submit answers; server validates timer & invokes deterministic grading (`409` if already submitted) |
| `GET` | `/api/v1/assessments/attempts/history` | Self | List past attempts & weak-topic trends |
| `GET` | `/api/v1/assessments/attempts/:attemptId` | Self (`userId` match) | View detailed post-submit explanations & verified skill updates |

### 2.8 Personalized Learning Roadmaps (`/api/v1/roadmaps`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/roadmaps/generate` | Self (AI Quota) | Generate 30/60/90-day roadmap (`202 Accepted` async job) |
| `GET` | `/api/v1/roadmaps/active` | Self | Get user's active roadmap + weekly milestones + `roadmap_progress` tasks |
| `GET` | `/api/v1/roadmaps/:id` | Self (`userId` match) | Poll status or fetch specific roadmap |
| `PATCH` | `/api/v1/roadmaps/:id/tasks/:taskId` | Self (`userId` match) | Toggle `isCompleted` on a daily task; atomically updates `completedTasksCount` |
| `POST` | `/api/v1/roadmaps/:id/recalibrate` | Self (AI Quota) | Adjust remaining milestones based on updated skill gaps/assessments (`202 Accepted`) |

### 2.9 Career Readiness Score (`/api/v1/career-readiness`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/career-readiness` | Self | Latest CRS, pillar statuses (`evaluated` vs `Not Evaluated`), `provisional`/`complete` flag, Next Best Actions |
| `GET` | `/api/v1/career-readiness/history` | Self | Historical CRS snapshots (`?limit=30`) for dashboard trend chart |
| `POST` | `/api/v1/career-readiness/recalculate` | Self | Force deterministic recalculation across latest module records |

### 2.10 AI Career Assistant (`/api/v1/chat`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/chat/conversations` | Self | List user's chat threads |
| `POST` | `/api/v1/chat/conversations` | Self | Create new conversation |
| `GET` | `/api/v1/chat/conversations/:id/messages` | Self (`userId` match) | Paginated message history (cursor-based) |
| `POST` | `/api/v1/chat/conversations/:id/messages` | Self (AI Quota) | Send user prompt; Express attaches consented profile context & calls Python `/internal/v1/chat/respond` |

### 2.11 Application Tracker (`/api/v1/applications`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/applications` | Self | List applications (`?status=...&view=kanban`) |
| `POST` | `/api/v1/applications` | Self | Create tracked application (optionally linked to `jobId`; returns `409` if duplicate `jobId` already tracked) |
| `PATCH` | `/api/v1/applications/:id` | Self (`userId` match) | Update status (appends `statusHistory`), notes, or `deadlineAt` |
| `DELETE` | `/api/v1/applications/:id` | Self (`userId` match) | Remove tracked application |

### 2.11b User Feedback (`/api/v1/feedback`)
| Method | Route | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/feedback` | Self | Submit bug report, AI quality feedback, or feature request (`user_feedback`) |
| `GET` | `/api/v1/feedback/mine` | Self | View user's own submitted feedback & status |

### 2.12 Admin Console (`/api/v1/admin`)
*Requires Bearer JWT + `role === 'admin'`. Every mutating endpoint requires `reason` in body and writes to `audit_logs`.*
| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/admin/analytics/overview` | Platform KPIs, user counts, AI token spend, error rate |
| `GET` | `/api/v1/admin/users` | Paginated user directory (`?search=&role=&status=`) |
| `PATCH` | `/api/v1/admin/users/:id` | Update `accountStatus` or `role` (audited with mandatory `reason`) |
| `POST` | `/api/v1/admin/jobs` | Create curated job listing |
| `PATCH` | `/api/v1/admin/jobs/:id` | Update/expire job listing |
| `DELETE` | `/api/v1/admin/jobs/:id` | Archive/delete curated job listing |
| `POST` / `PATCH` / `DELETE` | `/api/v1/admin/roles` (`/:id`) | Manage `career_roles` catalog & skill blueprints |
| `POST` / `PATCH` / `DELETE` | `/api/v1/admin/skills` (`/:id`) | Manage canonical `skills` taxonomy & aliases |
| `POST` / `PATCH` / `DELETE` | `/api/v1/admin/assessments` (`/:id`) | Create, edit, publish, or archive verified assessments |
| `GET` / `PATCH` | `/api/v1/admin/feedback` (`/:id`) | Review and resolve `user_feedback` submissions |
| `GET` | `/api/v1/admin/ai-usage` | Filterable `ai_usage_logs` telemetry |
| `GET` | `/api/v1/admin/audit-logs` | Read-only paginated `audit_logs` |

---

## 3. Internal Python FastAPI Endpoints (`/internal/v1`)

*All routes (except `/internal/v1/health`) require header `X-Internal-Token: <PYTHON_SERVICE_TOKEN>` and `X-Request-Id`. Never exposed to browsers.*

| Method | Route | Input Payload (Pydantic) | Output Payload (Pydantic) | Mode / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/internal/v1/health` | — | `{ status, modelsLoaded: { spacy, minilm } }` | Health check |
| `POST` | `/internal/v1/resume/parse` | `{ fileBase64, mimeType }` | `{ rawText, sections, contactFlags, layoutMetrics }` | Deterministic (PyMuPDF/docx; bytes sent by Node) |
| `POST` | `/internal/v1/resume/analyze` | `{ parsedResume, jobDescription?, canonicalSkills[] }` | `{ estimatedAtsScore, scoreBreakdown, extractedSkills[], matchedKeywords[], missingKeywords[], formattingIssues[], bulletSuggestions[], tokenUsage }` | Deterministic ATS + LLM bullets |
| `POST` | `/internal/v1/skills/gap-analysis` | `{ userSkills[], roleRequirements[] }` | `{ compatibilityPercent, missingMandatory[], missingOptional[], recommendedProjects[] }` | Deterministic + LLM project tips |
| `POST` | `/internal/v1/jobs/match` | `{ userProfileSummary, userSkills[], candidateJobs[] }` | `{ matches: [{ jobId, compatibilityScore, matchedSkills[], missingSkills[] }] }` | Deterministic + MiniLM cosine |
| `POST` | `/internal/v1/interviews/generate` | `{ role, type, difficulty, count, resumeSummary?, jdText? }` | `{ questions: [{ orderIndex, prompt, rubricFocus }], tokenUsage }` | Guarded LLM |
| `POST` | `/internal/v1/interviews/evaluate` | `{ question, answerText, role, difficulty }` | `{ rubricScores, questionScore, feedback, suggestedAnswer, followUpQuestion?, tokenUsage }` | Guarded LLM + Pydantic check |
| `POST` | `/internal/v1/assessments/generate` | `{ topic, difficulty, count }` | `{ draftQuestions: [{ prompt, options[4], correctOptionIndex, explanation }], validationFlags }` | LLM draft + schema validator |
| `POST` | `/internal/v1/assessments/evaluate` | `{ questionsWithKeys[], userAnswers[] }` | `{ scorePercent, gradedAnswers[], weakTopics[] }` | 100% Deterministic |
| `POST` | `/internal/v1/roadmaps/generate` | `{ targetRole, durationDays, weeklyHours, gaps[], weakTopics[] }` | `{ milestones[], dailyTasks[], tokenUsage }` | Guarded LLM + curated URL policy |
| `POST` | `/internal/v1/chat/respond` | `{ userMessage, history[], consentedContext }` | `{ reply, contextModulesUsed[], tokenUsage }` | Guarded LLM (no PII) |
