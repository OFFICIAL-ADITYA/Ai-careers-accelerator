# User Flows & Journeys — CareerPilot AI

> **Document Status:** Planning & UX Flow Specification  
> **Last Updated:** 2026-12-09  
> **Scope:** Complete End-to-End Journeys, Edge Cases, Loading/Empty/Error States & Session Recovery

---

## 1. End-to-End Core Career Journey (Mermaid)

```mermaid
flowchart TD
    A["Visitor on Landing Page (/)"] --> B["Register & Verify Email (/register)"]
    B --> C["Onboarding Wizard (/onboarding)\nSelect Career Type & Target Role"]
    C --> D["Dashboard (/dashboard)\nCRS: Not Evaluated"]
    D --> E["Upload Resume PDF/DOCX (/resumes)"]
    E --> F{"Async ATS Analysis"}
    F -->|Completed| G["View ATS Score + Keyword Gaps + Bullet Tips"]
    F -->|Failed / AI Timeout| FErr["Show Safe Error + Retry Button"]
    G --> H["Skill Gap Analysis (/skills)\nResume-Extracted vs Target Role"]
    H --> I["Take Timed Assessment (/assessments)\nUpgrade Skills to Assessment-Verified"]
    I --> J["Generate 30/60/90 Roadmap (/roadmap)"]
    J --> K["Practice AI Mock Interview (/interviews)"]
    K --> L["Discover Matched Internships & Jobs (/jobs)"]
    L --> M["Save / Apply & Track in Kanban (/applications)"]
    M --> N["Updated Career Readiness Score & Next Actions"]
```

---

## 2. Cross-Cutting Flow States (Applies to All Authenticated Flows)

| State | Standard System & UI Behavior |
| :--- | :--- |
| **Loading State** | Skeleton placeholders matching target card/table geometry (`DESIGN.md` §5); async AI jobs show staged progress (*"Uploading → Extracting text → Computing ATS score → Generating suggestions"*). |
| **Empty State** | Neutral icon + plain-language prompt + single primary CTA (e.g., *"No applications tracked yet — Explore matched opportunities"*). |
| **Invalid Input** | Inline Zod validation message directly beneath offending field before network call; server `400 VALIDATION_ERROR` maps `details[].field` back to React Hook Form `setError`. |
| **Expired Session** | On `401 TOKEN_EXPIRED`, Axios interceptor pauses concurrent requests, calls `POST /api/v1/auth/refresh` once, and replays queued calls. If refresh fails (`401 FORCE_RELOGIN`), clears Redux auth state, preserves current URL in `?redirect=`, and navigates to `/login` with a toast. |
| **AI / External Outage** | If LLM provider returns `502`/`503` or times out, deterministic scores still render where applicable, and LLM-only panels display *"AI feedback temporarily unavailable — Retry"* without losing user input. |

---

## 3. Detailed User Journeys

### Flow 1: First-Time Visitor
- **Entry Point:** `/` | **Linked Reqs:** `NFR-003`, `NFR-007`
- **Preconditions:** Unauthenticated user.
- **User Actions:** Reads value proposition, views 7-step journey diagram, toggles Light/Dark preview, clicks *"Get Started"*.
- **System Actions:** Serves static SPA landing page; if user already holds a valid session cookie, offers *"Go to Dashboard"* CTA.
- **Successful Outcome:** Navigates to `/register`.
- **Error / Recovery:** Broken deep links redirect to styled `/404` page with link back to `/` or `/dashboard`.

### Flow 2: Registration & Email Verification
- **Entry Point:** `/register` | **Linked Reqs:** `FR-001`, `FR-002`
- **Preconditions:** Valid email not already registered.
- **User Actions:** Enters full name, email, strong password, selects `careerProfileType` (`student`, `job_seeker`, `professional`), submits.
- **System Actions:** Validates via Zod; Express hashes password (`bcrypt`), creates `users` (`isEmailVerified: false`) + `user_profiles`, sends verification link via email adapter, redirects to `/verify-email` notice page. User clicks email link → `POST /api/v1/auth/verify-email`.
- **Decision Points:** Duplicate email → `409 CONFLICT` (*"An account with this email already exists"*). Expired verification token → offer *"Resend verification email"* (rate-limited).
- **Successful Outcome:** Email marked verified; user proceeds to `/login`.

### Flow 3: Login & Session Management
- **Entry Point:** `/login` | **Linked Reqs:** `FR-003`
- **Preconditions:** Verified account (`accountStatus === 'active'`).
- **User Actions:** Submits email and password.
- **System Actions:** Verifies password, issues 15m JWT access token in memory/Redux + `HttpOnly` rotating refresh cookie, checks `onboardingCompleted`.
- **Decision Points:** Unverified email → `403 EMAIL_NOT_VERIFIED` with resend CTA; wrong credentials → generic `401` (*"Invalid email or password"*, never leaking which field failed); suspended account → `403` contact support message.
- **Successful Outcome:** Redirects to `/onboarding` (if `onboardingCompleted === false`) or `/dashboard` (or `?redirect=` target).

### Flow 4: Password Recovery
- **Entry Point:** `/forgot-password` | **Linked Reqs:** `FR-004`
- **User Actions:** Enters email → receives link → opens `/reset-password?token=...` → enters new password.
- **System Actions:** Always returns `200 OK` on `/forgot-password` regardless of email existence (prevents user enumeration). Validates single-use hashed token, updates `passwordHash`, revokes all active `refresh_tokens`.
- **Error / Recovery:** Expired/used token shows clear message + link to request a new reset email.

### Flow 5: User Onboarding & Target Career Role Selection
- **Entry Point:** `/onboarding` | **Linked Reqs:** `FR-005`, `FR-006`, `FR-018`
- **Preconditions:** Authenticated, verified user with `onboardingCompleted: false`.
- **User Actions:** Step 1 confirms `careerProfileType` and picks `primaryTargetRoleId` from `career_roles`; Step 2 sets `experienceLevel` and work modes/locations; Step 3 sets `weeklyLearningHours` and AI personalization consent.
- **System Actions:** `PUT /api/v1/users/me/onboarding`, seeds initial `skill_gaps` benchmark for selected role, computes initial empty-state CRS card.
- **Alternative Path:** User can update target role later from `/skills` or `/settings`.

### Flow 6: Resume Upload, Analysis, ATS Report & Improvement
- **Entry Point:** `/resumes` | **Linked Reqs:** `FR-010`, `FR-011`, `FR-012`, `FR-013`, `FR-014`, `FR-015`, `FR-016`

```mermaid
flowchart LR
    U["Select PDF/DOCX (<=5MB)\n+ Optional JD"] --> V{"Client & Server\nFile Validation"}
    V -->|Invalid Type/Size| E1["Inline 400/413 Error\nKeep form state"]
    V -->|Valid| S3["Upload to Private Storage\nReturn 202 Accepted"]
    S3 --> Poll["Frontend Polls GET /analysis (2s)"]
    Poll -->|processing| Skeleton["Show Step Progress UI"]
    Poll -->|completed| Report["Display Estimated ATS Score (0-100)\n+ 5-Weight Breakdown + Bullet Tips"]
    Poll -->|failed| Retry["Display Safe Error + Re-run Button"]
    Report --> Improve["User Updates Resume -> Upload v2"]
    Improve --> Diff["Compare v1 vs v2 Score Delta"]
```

- **Key Decisions:** If no JD is pasted, UI explicitly labels report as *"General Resume Quality Score (No Job Description Provided)"*. Image-only scanned PDFs trigger a parseability warning advising text-selectable PDF export.
- **Successful Outcome:** `user_skills` updated with `provenance: 'resume_extracted'`; CRS ATS pillar updated.

### Flow 7: Skill Gap Analysis
- **Entry Point:** `/skills` | **Linked Reqs:** `FR-017`, `FR-018`, `FR-019`, `FR-020`, `FR-021`
- **User Actions:** Views target role radar chart, toggles between Mandatory vs Optional missing skills, optionally adds self-reported skills, clicks *"Verify via Assessment"* or *"View Recommended Project"*.
- **System Actions:** Calls `POST /api/v1/skills/gap-analysis`; distinguishes `self_reported`, `resume_extracted`, and `assessment_verified` badges; updates CRS Skill Compatibility pillar (30%).
- **Empty State:** If no resume and no self-reported skills exist, shows 0% matched with CTA to upload resume or add skills manually.

### Flow 8: Internship Discovery, Saving & Applying
- **Entry Point:** `/jobs` | **Linked Reqs:** `FR-022`, `FR-023`, `FR-024`, `FR-025`, `FR-026`, `FR-027`
- **User Actions:** Filters by Internship/Full-time, Remote/Hybrid/On-site, Location, Stipend; inspects compatibility score & missing skills; clicks Bookmark (`POST /jobs/:id/save`), *"Apply Externally"* (opens verified URL in new tab), and *"Mark as Applied"* (creates `applications` entry).
- **System Actions:** Displays prominent **"Demo Dataset"** badge whenever `job.isDemoData === true`. If external job feed sync is unavailable, serves cached DB jobs without crashing.

### Flow 9: Starting, Completing & Reviewing an AI Mock Interview
- **Entry Point:** `/interviews` | **Linked Reqs:** `FR-028`, `FR-029`, `FR-030`, `FR-031`, `FR-032`
- **User Actions:** Selects role, experience level, interview type, difficulty, question count (3–15), duration; reads disclaimer (including *"Practice Simulation"* badge for company-oriented interviews); submits text answers turn-by-turn; clicks *"Complete Interview"*.
- **System Actions:** Generates questions via Python; evaluates each answer across 6 rubric dimensions; presents feedback + practice model answer + follow-up question; updates CRS Interview pillar (15%) on completion.
- **Error / Recovery:** Draft answer text is persisted in React state/localStorage per `questionId` so accidental refresh or temporary AI timeout never erases a long user answer.

### Flow 10: Taking Assessments & Reviewing Results
- **Entry Point:** `/assessments` | **Linked Reqs:** `FR-034`, `FR-035`, `FR-036`, `FR-037`, `FR-038`
- **User Actions:** Selects assessment, clicks *"Start Timed Assessment"*, answers MCQs within server-enforced countdown, submits (or auto-submits when timer hits `00:00`).
- **System Actions:** Server strips `correctOptionIndex` on start; grades deterministically in Python on submit; shows weak topics + detailed explanations; upgrades qualifying skills to `assessment_verified`; updates CRS Assessment pillar (20%).
- **Edge Case:** Duplicate submit returns `409 ALREADY_SUBMITTED` and redirects smoothly to the graded attempt summary.

### Flow 11: Generating & Tracking a Personalized Learning Roadmap
- **Entry Point:** `/roadmap` | **Linked Reqs:** `FR-040`, `FR-041`, `FR-042`, `FR-043`, `FR-044`
- **User Actions:** Chooses 30/60/90 days, clicks *"Generate Roadmap"*, polls until ready, checks off daily tasks (`PATCH /roadmaps/:id/tasks/:taskId`), clicks *"Recalibrate"* after passing new assessments.
- **System Actions:** Optimistic UI checkbox update via TanStack Query with rollback on network failure; displays curated resource links/search terms without hiring guarantees.

### Flow 12: Using the AI Career Assistant
- **Entry Point:** `/assistant` or global Chat Drawer | **Linked Reqs:** `FR-052`, `FR-053`
- **User Actions:** Opens thread, clicks starter chip (e.g., *"Explain my Backend skill gaps"*) or types question.
- **System Actions:** Checks `aiPersonalizationConsent`; builds sanitized context snapshot (no raw email/phone); calls `/api/v1/chat/conversations/:id/messages`; shows context chips used; enforces daily AI quota (`429 AI_QUOTA_EXCEEDED` shows clear reset time).

### Flow 13: Managing Applications (Kanban & List)
- **Entry Point:** `/applications` | **Linked Reqs:** `FR-055`, `FR-056`, `FR-057`
- **User Actions:** Switches Kanban ↔ List view; drags card or uses accessible status dropdown to move `Applied → Interview Scheduled`; adds notes and deadline; inspects status history timeline.
- **System Actions:** Optimistically moves card and persists `PATCH /applications/:id`; rolls back with error toast if API fails.

### Flow 14: Managing Settings, Data Export & Deleting Account
- **Entry Point:** `/settings` | **Linked Reqs:** `FR-007`, `FR-008`, `FR-009`
- **User Actions:** Edits profile/theme/AI consent; clicks *"Export My Data"* (`GET /users/me/export` downloads JSON); or opens *"Delete Account"*, enters password + types `DELETE`, confirms.
- **System Actions:** Hard-deletes user records and S3/R2 resumes, revokes tokens, writes anonymized `audit_logs` entry, redirects to `/`.

### Flow 15: Admin Workflows
- **Entry Point:** `/admin` (visible only when `user.role === 'admin'`) | **Linked Reqs:** `FR-064`, `FR-065`, `FR-066`, `FR-067`
- **User Actions:** Views platform metrics & AI token spend; manages job listings and verified assessments; suspends/updates user role with mandatory justification reason; inspects `audit_logs`.
- **System Actions:** Rejects non-admin access with `403 FORBIDDEN`; blocks admin mutations lacking `reason` field.
