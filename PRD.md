# Product Requirements Document (PRD) — CareerPilot AI

> **Project Name:** AI Career Accelerator  
> **Product Name:** CareerPilot AI  
> **Tagline:** Analyse. Learn. Prepare. Get Hired.  
> **Document Status:** Planning & Documentation Phase  
> **Last Updated:** 2026-12-09

---

## 1. Executive Summary

**CareerPilot AI** is an end-to-end AI-powered career development SaaS ecosystem designed for students, fresh graduates, job seekers, and working professionals. Instead of offering isolated single-purpose AI widgets (e.g., standalone resume graders or generic chatbots), CareerPilot AI connects every capability into a continuous, measurable journey:

> **Analyze → Identify Gaps → Learn → Assess → Practice Interviews → Apply → Improve**

At the center of the platform sits the **Career Readiness Score (CRS)**—an explainable composite metric aggregating ATS resume readiness, target-role skill compatibility, verified assessment performance, AI mock interview rubric scores, and portfolio signals.

---

## 2. Problem Statement & Market Opportunity

Early-career candidates and transitioning professionals face three fragmented problems:
1. **Opaque Screening (Resume Black Box):** Candidates fail automated screening without knowing whether the cause is poor formatting, missing role keywords, or weak impact phrasing—and generic LLM tools often hallucinate fake experience or arbitrary scores.
2. **Unstructured Upskilling:** Learners consume random tutorials without mapping skills against target role expectations or proving proficiency through assessments.
3. **Disconnected Preparation & Job Hunting:** Resume optimization, skill learning, interview practice, and job application tracking live in separate spreadsheets and tools, giving candidates zero feedback loop on whether their preparation actually improves readiness.

---

## 3. Product Vision & Objectives

- **Vision:** Empower every job seeker with a transparent, data-driven career co-pilot that measures true preparation without fabricating credentials or making false hiring guarantees.
- **Product Objectives (MVP):**
  1. Deliver a reproducible, deterministic, and explainable ATS resume analyzer with job-description matching.
  2. Map resume-extracted and assessment-verified skills against structured career role benchmarks.
  3. Connect skill gaps directly to 30/60/90-day learning roadmaps, timed assessments, and rubric-driven AI mock interviews.
  4. Provide unified Career Readiness tracking and a Kanban Application Tracker alongside personalized internship/job recommendations.

---

## 4. Target Audience, Personas & Pain Points

| Persona | Career Profile Type | Primary Goals | Core Pain Points |
| :--- | :--- | :--- | :--- |
| **Aarav (Final-Year CS Student)** | `student` | Land a software engineering internship; identify which DSA/backend skills to learn next. | Receives automated rejections; unsure which skills on his resume actually meet internship requirements. |
| **Maya (Recent Graduate / Career Switcher)** | `job_seeker` | Transition from support/QA into Data Analytics; build structured projects and pass interviews. | Overwhelmed by scattered courses; nervous about behavioral & technical interviews; loses track of applications. |
| **Rohan (2-Year Backend Dev)** | `professional` | Tailor resume for senior/mid-level product roles; benchmark system design & API knowledge. | Hard to quantify resume bullet impact; lacks realistic targeted mock interview feedback. |
| **Priya (Platform Operations Lead)** | Security Role: `admin` | Curate verified job feeds, audit AI token costs, maintain assessment bank quality. | Needs role-separated, audited access to platform health without risking user privacy. |

---

## 5. Value Proposition & Unique Selling Proposition (USP)

- **Closed-Loop Career Ecosystem:** Every assessment and mock interview dynamically updates skill provenance and the Career Readiness Score, which in turn refines job matches and learning roadmaps.
- **Honest, Explainable AI:** Deterministic scoring (30/25/20/15/10 ATS weights; 25/30/20/15/10 CRS weights), explicit distinction between *self-reported*, *resume-extracted*, and *assessment-verified* skills, and strict guardrails against fabricating qualifications or hiring guarantees.

---

## 6. Decision Status Legend

Throughout this PRD:
- **[CONFIRMED]:** Explicitly mandated by project specification and architectural baseline.
- **[PROPOSED]:** Engineering/product recommendation pending stakeholder sign-off before or during Phase 1.

---

## 7. Functional Requirements

### Module 1: Authentication & User Management
| ID | Requirement | Priority (MoSCoW) | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-001** | Users can register with name, email, password, and career profile type (`student`, `job_seeker`, `professional`). | Must | Confirmed | MVP |
| **FR-002** | System sends an email verification token upon signup; unverified accounts cannot access protected career workflows. | Must | Confirmed | MVP |
| **FR-003** | Users can log in, log out, and automatically refresh sessions using short-lived JWT access tokens + rotating HTTP-only refresh tokens. | Must | Confirmed | MVP |
| **FR-004** | Users can request a password reset link (time-limited single-use hashed token) and set a new password. | Must | Confirmed | MVP |
| **FR-005** | System enforces strict separation between security roles (`user`, `admin`) and `careerProfileType`. | Must | Confirmed | MVP |
| **FR-006** | First-time verified users complete an onboarding wizard capturing target role, experience level, preferred work mode, and weekly study hours. | Must | Confirmed | MVP |
| **FR-007** | Users can view and edit their career profile, target role, and consent preferences for AI personalization. | Must | Confirmed | MVP |
| **FR-008** | Users can export their personal profile, resume metadata, assessment history, and application records as JSON. | Should | Proposed | MVP |
| **FR-009** | Users can permanently delete their account and associated stored resumes, analyses, and personal records (with confirmation). | Must | Confirmed | MVP |

### Module 2: AI Resume Analyzer & ATS Score Checker
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-010** | Users can upload PDF and DOCX resumes (<= 5 MB) with MIME, magic-byte validation, and private object storage. | Must | Confirmed | MVP |
| **FR-011** | System extracts raw text, contact info, education, experience, skills, projects, and certifications cleanly. | Must | Confirmed | MVP |
| **FR-012** | System audits formatting/parseability (multi-column risk, missing standard headers, unreadable image-only PDFs, excessive length). | Must | Confirmed | MVP |
| **FR-013** | System computes a deterministic, reproducible estimated ATS score (0–100) using weights: **Keyword relevance 30%, Skills compatibility 25%, Formatting/parseability 20%, Experience/achievement relevance 15%, Section completeness 10%**. Clearly distinguishes general resume quality (evaluating against `primaryTargetRoleId` competency keywords/action-verb benchmarks) vs JD-specific ATS compatibility. | Must | Confirmed | MVP |
| **FR-014** | Users can optionally provide a Job Description (JD) to detect missing job-specific keywords and compute semantic alignment. | Must | Confirmed | MVP |
| **FR-015** | System identifies weak/passive bullet points and generates actionable, factual rewrite suggestions without inventing experience. | Must | Confirmed | MVP |
| **FR-016** | Users can compare current and previous resume versions side-by-side with score deltas across all 5 scoring dimensions. | Should | Confirmed | MVP |

### Module 3: AI Skill Gap Analyzer
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-017** | System extracts and normalizes skills from resumes against a canonical skill taxonomy (e.g., `ReactJS` → `React`). | Must | Confirmed | MVP |
| **FR-018** | Users can select one or more target career roles with curated competency blueprints. | Must | Confirmed | MVP |
| **FR-019** | System compares user skills to target role requirements, classifying gaps into **Mandatory** vs **Optional** and ranking by priority. | Must | Confirmed | MVP |
| **FR-020** | System tracks skill provenance separately (`self_reported`, `resume_extracted`, `assessment_verified`) and never treats resume mention alone as verified proficiency. | Must | Confirmed | MVP |
| **FR-021** | System renders interactive skill compatibility visualizations (radar/bar) and recommends targeted learning resources and hands-on projects. | Must | Confirmed | MVP |

### Module 4: Smart Internship & Job Recommendation Engine
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-022** | System ranks active internships and jobs using normalized skill overlap + semantic similarity + role/experience alignment. | Must | Confirmed | MVP |
| **FR-023** | Each recommended listing displays a compatibility percentage (0–100), matched skills, and missing skills. | Must | Confirmed | MVP |
| **FR-024** | Users can search and filter by opportunity type (`internship`, `full_time`), work mode (`remote`, `hybrid`, `onsite`), location, experience level, and stipend/salary range. | Must | Confirmed | MVP |
| **FR-025** | Users can bookmark/save opportunities and navigate to verified external application URLs. | Must | Confirmed | MVP |
| **FR-026** | System ingests jobs from authorized APIs/admin curation, or falls back to a **clearly labeled demo dataset** when no live provider is configured (never fabricating real listings). | Must | Confirmed | MVP |
| **FR-027** | Users can mark an opportunity as Applied, creating/syncing a record directly in the Application Tracker. | Should | Confirmed | MVP |

### Module 5: AI Mock Interview
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-028** | Users can configure interviews by target role, experience level, type (`technical`, `hr`, `behavioral`, `resume_based`, `jd_based`, `company_practice`), difficulty, question count (3–15), and duration. | Must | Confirmed | MVP |
| **FR-029** | AI generates contextual questions and adaptive follow-up questions; company-oriented questions carry an explicit "Practice Simulation — Not Official Company Questions" label. | Must | Confirmed | MVP |
| **FR-030** | Users complete interactive text-based mock interviews with question timers and session pause/resume state. | Must | Confirmed | MVP |
| **FR-031** | AI evaluates answers against a 6-dimension rubric (**Technical Correctness, Relevance, Completeness, Clarity, Problem-Solving Approach, Communication**) without inferring traits from appearance/accent. | Must | Confirmed | MVP |
| **FR-032** | System presents per-question feedback, suggested stronger phrasing, practice model answers, and historical interview trends. | Must | Confirmed | MVP |
| **FR-033** | Users can conduct voice-based mock interviews using Speech-to-Text transcription. | Could | Confirmed | Post-MVP |

### Module 6: AI Assessment Engine
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-034** | Users can select role-specific, topic-specific, technical MCQ, aptitude, or logical reasoning assessments with configurable difficulty. | Must | Confirmed | MVP |
| **FR-035** | Assessments run under strict server-validated countdown timers with auto-submission protection upon expiry. | Must | Confirmed | MVP |
| **FR-036** | Assessment engine supports configurable difficulty tiers in MVP and dynamic per-question adaptive difficulty progression (step-wise delivery) as a proposed enhancement. | Should | Proposed | MVP (Difficulty tiers) / Post-MVP (Dynamic IRT) |
| **FR-037** | Objective questions use verified answer keys and deterministic grading; AI-generated questions pass structural validation and human/rule checks before serving. | Must | Confirmed | MVP |
| **FR-038** | Users receive instant score reports, answer explanations, weak-topic breakdowns, and automatic updates to `assessment_verified` skills. | Must | Confirmed | MVP |
| **FR-039** | Coding assessments execute user code inside an isolated external sandbox provider (never on the application server). | Could | Confirmed | Post-MVP |

### Module 7: Personalized AI Learning Roadmap
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-040** | System generates tailored 30-, 60-, or 90-day roadmaps synthesized from skill gaps, assessment weak topics, interview feedback, and weekly study hours. | Must | Confirmed | MVP |
| **FR-041** | Roadmaps contain weekly milestones, daily actionable tasks, curated/verified learning resources, and portfolio project briefs. | Must | Confirmed | MVP |
| **FR-042** | Users can mark daily tasks and milestones complete, viewing real-time completion percentage. | Must | Confirmed | MVP |
| **FR-043** | Users can trigger roadmap recalibration when new assessments, interviews, or target roles change their priority gaps. | Should | Confirmed | MVP |
| **FR-044** | Learning resource URLs are constrained to a curated verified resource catalog or search query recommendations—never LLM-hallucinated URLs—and include no hiring guarantees. | Must | Confirmed | MVP |

### Module 8: Career Readiness Score (CRS)
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-045** | System calculates the unified CRS using `ATS × 0.25 + Skill Compatibility × 0.30 + Assessment × 0.20 + Interview × 0.15 + Portfolio × 0.10`. | Must | Confirmed | MVP |
| **FR-046** | Missing components are marked `Not Evaluated` (never silently assigned 0); provisional scores re-normalize across evaluated weights and clearly label status as `provisional` vs `complete`. | Must | Confirmed | MVP |
| **FR-047** | System records CRS snapshots over time so users can track preparation progress across all 5 pillars. | Must | Confirmed | MVP |
| **FR-048** | System generates prioritized "Next Best Actions" explaining exactly which module improvement will raise CRS fastest. | Must | Confirmed | MVP |

### Module 9: AI Resume Builder
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-049** | Users can build resumes using clean ATS-friendly templates and structured section forms. | Could | Confirmed | Post-MVP |
| **FR-050** | AI assists with professional summaries and achievement-oriented bullets strictly grounded in user-entered facts. | Could | Confirmed | Post-MVP |
| **FR-051** | Users can preview, tailor per job description, maintain version history, and export clean PDFs. | Could | Confirmed | Post-MVP |

### Module 10: AI Career Assistant
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-052** | Users can chat with an AI Career Assistant grounded in their consented profile, skill gaps, latest ATS report, and recent assessment/interview metrics. | Should | Confirmed | MVP (Context-injected) |
| **FR-053** | Assistant answers career questions, explains assessment mistakes, suggests projects, and recommends next platform steps. | Should | Confirmed | MVP |
| **FR-054** | Assistant incorporates RAG retrieval over curated career playbooks and interview guides. | Could | Confirmed | Post-MVP |

### Module 11: Application Tracker
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-055** | Users can manage job applications across statuses: `saved`, `applied`, `interview_scheduled`, `shortlisted`, `offer_received`, `rejected`, `withdrawn`. | Must | Confirmed | MVP |
| **FR-056** | Users can switch between an interactive Kanban board and a sortable List view, attach notes, and set follow-up deadlines. | Must | Confirmed | MVP |
| **FR-057** | System maintains an immutable status-change timeline per application. | Should | Confirmed | MVP |

### Module 12: Career Dashboard & Analytics
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-058** | Dashboard displays CRS, latest ATS score, skill compatibility %, interview/assessment averages, top matched jobs, and roadmap progress. | Must | Confirmed | MVP |
| **FR-059** | Dashboard renders trend charts for readiness/scores over time and a chronological recent activity feed. | Must | Confirmed | MVP |
| **FR-060** | Dashboard surfaces dynamic Next Action cards guiding first-time and active users through the core journey. | Must | Confirmed | MVP |

### Module 13: Portfolio & GitHub Analyzer
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-061** | Users can connect a public GitHub username/OAuth to fetch repository metadata while respecting GitHub API rate limits. | Could | Confirmed | Post-MVP |
| **FR-062** | System identifies tech stacks, README/test/CI quality indicators, computes the Portfolio pillar (10% of CRS), and suggests capstone projects. | Could | Confirmed | Post-MVP |

### Module 14: Admin Dashboard & Notifications
| ID | Requirement | Priority | Status | Scope |
| :--- | :--- | :---: | :---: | :---: |
| **FR-063** | Users receive in-app notifications for completed async AI analyses, roadmap updates, and application deadlines (email digests Post-MVP). | Must | Confirmed | MVP (In-app) / Post-MVP (Email) |
| **FR-064** | Admins can search users, manage account statuses, and update roles with mandatory reason codes. | Must | Confirmed | MVP |
| **FR-065** | Admins can CRUD curated job listings, career roles, skill taxonomies, and verified assessment questions. | Must | Confirmed | MVP |
| **FR-066** | Admins can monitor AI token usage, error rates, latency, and service health (`/health`). | Should | Confirmed | MVP (Basic) / Post-MVP (Advanced) |
| **FR-067** | Authenticated users can submit platform feedback (`POST /api/v1/feedback`); Admins can review/resolve user feedback and inspect immutable `audit_logs` for every administrative action. | Must | Confirmed | MVP |

---

## 8. Non-Functional Requirements (Proposed Engineering Targets)

> All targets below are **proposed engineering targets** to verify during Phase 14 load/security testing, not achieved measurements.

| ID | Category | Measurable Target |
| :--- | :--- | :--- |
| **NFR-001** | Performance (CRUD API) | p95 response time <= 300 ms for standard authenticated GET/POST endpoints under 50 concurrent users. |
| **NFR-002** | Performance (Async AI) | Upload & job dispatch <= 1.5 s (`202 Accepted`); full resume ATS analysis completes within <= 20 s p95; roadmap generation <= 30 s p95. |
| **NFR-003** | Performance (Frontend) | Lighthouse Performance >= 85; initial JS bundle gzipped <= 250 KB via route code-splitting. |
| **NFR-004** | Availability | Target 99.5% monthly uptime for core Node.js/MongoDB services in production (graceful degraded mode if LLM provider has downtime). |
| **NFR-005** | Reliability | Zero silent failures: failed async AI tasks transition to `failed` with user-facing retry; external LLM retries up to 2x with backoff. |
| **NFR-006** | Scalability | Stateless Node.js and Python containers supporting horizontal scaling; DB queries backed by compound indexes (no collection scans on hot paths). |
| **NFR-007** | Accessibility | WCAG 2.2 Level AA compliance across all core flows (contrast >= 4.5:1, full keyboard navigation, ARIA labels, `prefers-reduced-motion`). |
| **NFR-008** | Security | OWASP Top 10 alignment: bcrypt (cost >= 12), 15m JWT + rotating HttpOnly refresh token, strict RBAC/IDOR checks, internal token auth, Helmet CSP. |
| **NFR-009** | Privacy | PII minimized before LLM calls; zero PII/tokens in application logs; user-triggered JSON export and cascading hard deletion. |
| **NFR-010** | Maintainability | Modular layered architecture, ESLint/Prettier + Ruff zero-error gates, JSDoc/Pydantic contracts. |
| **NFR-011** | Testability | >= 80% unit/integration coverage on deterministic scoring, auth, and RBAC; full E2E Playwright coverage on critical user journey. |
| **NFR-012** | Observability | Every request traced via `X-Request-Id` across React/Node/Python; AI token usage and latency logged per feature. |
| **NFR-013** | Responsive Design | Usable without horizontal scroll across 320px mobile, 768px tablet, and 1440px desktop viewports. |
| **NFR-014** | AI Output Quality | 100% LLM JSON responses validated via Pydantic schemas; golden eval suite regression >= 90% schema & rubric pass rate. |
| **NFR-015** | Cost Efficiency | Deterministic ATS/CRS/Job/MCQ execution incurs $0 LLM token cost; daily per-user AI generation quotas enforced. |

---

## 9. User Stories (Sample Core Journey)

- **US-01 (Onboarding):** As a final-year student, I want to pick "Backend Developer" as my target role during onboarding so my dashboard immediately benchmarks me against relevant skills.
- **US-02 (ATS Analysis):** As a job seeker, I want to upload my PDF resume alongside a target job description so I can see an honest breakdown of missing keywords and formatting risks.
- **US-03 (Skill Verification):** As a user, I want taking a Node.js quiz to upgrade my Node.js skill from "Resume Extracted" to "Assessment Verified" so my profile reflects proven competence.
- **US-04 (Roadmap to Action):** As a career switcher, I want a 60-day roadmap tailored to my 10 hrs/week availability so I know exactly what to build and study each week.
- **US-05 (Mock Interview):** As a candidate, I want a text-based technical interview based on my resume with rubric scoring so I can fix weak explanations before real interviews.
- **US-06 (Application Tracking):** As an active applicant, I want to move saved jobs across a Kanban board with interview dates and notes so nothing slips through the cracks.

---

## 10. Product Roadmap & Release Phasing

| Phase | Milestone | Included Modules |
| :--- | :--- | :--- |
| **Release 1.0 (MVP)** | Core End-to-End Career Loop | Auth & Onboarding (M1), Resume ATS Analyzer (M2), Skill Gap Analyzer (M3), Job Recommendations w/ Demo/API Feed (M4), Text Mock Interviews (M5), MCQ/Aptitude Assessments (M6), 30/60/90 Roadmaps (M7), Career Readiness Score (M8), Basic AI Chat (M10), Application Tracker (M11), Dashboard (M12), In-App Notifications & Core Admin (M14). |
| **Release 1.5 (Post-MVP)** | Portfolio & Builder Expansion | AI Resume Builder + PDF Export (M9), GitHub Portfolio Analyzer unlocking the 10% CRS Portfolio Pillar (M13), Email Notification Digests. |
| **Release 2.0 (Advanced)** | Interactive & Scale Capabilities | Voice Mock Interviews w/ STT (M5), Sandboxed Coding Execution Assessments (M6), RAG-Enabled Career Assistant (M10), Subscription Billing & Stripe Monetization. |

---

## 11. Success Metrics & KPIs (Proposed)

- **Activation Rate:** >= 70% of registered users complete onboarding + first resume upload within 24 hours.
- **Journey Completion:** >= 40% of active users complete at least 1 ATS scan, 1 assessment, and 1 mock interview within 14 days.
- **Score Progression:** Median +12 point improvement in ATS score between Resume v1 and v2; measurable CRS upward trend over 30 days.
- **AI Reliability:** < 1.5% failed async AI jobs; p95 AI response compliance with Pydantic schema >= 99%.

---

## 12. Business Assumptions, Constraints, Risks & Out-of-Scope

### Assumptions
- Users have PDF or DOCX resumes in English (MVP language scope: English).
- External LLM APIs (Gemini/OpenAI) and MongoDB Atlas remain accessible via paid/quota-managed developer accounts.

### Constraints
- Strict MERN + Python FastAPI stack; no Next.js/PostgreSQL/Django.
- No arbitrary user code execution on application servers; no scraping of restricted job boards (LinkedIn/Indeed).
- PyMuPDF AGPLv3 licensing requires commercial evaluation or adapter swap prior to proprietary commercial launch.

### Risks & Mitigations
| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| LLM API outage or rate-limit spike | High | Provider abstraction (Gemini ↔ OpenAI), retries with backoff, per-user daily quotas, non-LLM features remain 100% operational. |
| Prompt injection inside uploaded resumes | High | Delimiter isolation (`<untrusted_resume_content>`), Pydantic output validation, zero tool execution privileges for LLM. |
| Hallucinated learning URLs or fake jobs | Medium | Curated resource/job registries only; clearly labeled demo dataset when no live job feed is configured. |
| High Python container memory usage | Medium | Use CPU-only PyTorch wheels + compact `all-MiniLM-L6-v2` (~90 MB) preloaded once at FastAPI startup. |

### Out-of-Scope (Explicitly Excluded)
- Unconsented automated job auto-applying bots.
- Emotion/attractiveness/accent inference from audio or video.
- Real-time multi-user live peer video interviews or employer ATS SaaS multi-tenancy (B2C candidate-first platform in MVP).

### Future Monetization Possibilities (Post-MVP)
- **Freemium Tier:** Unlimited ATS checks (deterministic), 2 mock interviews/month, 1 active roadmap.
- **Pro Monthly Subscription:** Unlimited AI interviews, coding sandbox assessments, AI Resume Builder exports, RAG career assistant.
- **University / Bootcamp B2B Cohort Licenses:** Bulk student readiness dashboards (anonymized/consented cohort analytics).
