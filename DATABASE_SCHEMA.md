# MongoDB Database Schema — CareerPilot AI

> **Document Status:** Planning & Architecture Phase  
> **Database:** MongoDB Atlas (via Mongoose ODM 8.x in `backend/`)  
> **Ownership Rule:** Only `backend/` reads/writes MongoDB. `python/` remains stateless.

---

## 1. Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--|| user_profiles : "has profile"
    users ||--o{ refresh_tokens : "holds sessions"
    users ||--o{ resumes : "uploads"
    resumes ||--o{ resume_analyses : "evaluated by"
    users ||--o{ user_skills : "possesses"
    skills ||--o{ user_skills : "canonicalizes"
    career_roles ||--o{ skill_gaps : "benchmarks"
    users ||--o{ skill_gaps : "has gaps"
    jobs ||--o{ job_recommendations : "matched in"
    jobs ||--o{ saved_jobs : "bookmarked"
    jobs ||--o{ applications : "tracked via"
    users ||--o{ interviews : "takes"
    interviews ||--o{ interview_questions : "contains"
    assessments ||--o{ assessment_attempts : "attempted in"
    users ||--o{ assessment_attempts : "completes"
    users ||--o{ roadmaps : "follows"
    roadmaps ||--o{ roadmap_progress : "tracks tasks"
    users ||--o{ career_scores : "earns history"
    users ||--o{ conversations : "starts"
    conversations ||--o{ messages : "contains"
    users ||--o{ notifications : "receives"
    users ||--o{ user_feedback : "submits"
    users ||--o{ ai_usage_logs : "generates"
    users ||--o{ audit_logs : "audited in"
```

---

## 2. Schema Design Principles & Cross-Cutting Rules

1. **Embedding vs. Referencing:**
   - **Embed** bounded, tightly coupled value objects (e.g., `scoreBreakdown` inside `resume_analyses`, `rubricScores` inside `interview_questions`, `statusHistory` capped or bounded inside `applications`).
   - **Reference** unbounded or independently queried collections (`interview_questions` → `interviews`, `messages` → `conversations`, `roadmap_progress` → `roadmaps`, `assessment_attempts` → `assessments`) to guarantee documents stay well below MongoDB's 16 MB limit.
2. **Timestamps:** Every collection enables `{ timestamps: true }` (`createdAt`, `updatedAt` in UTC ISO-8601).
3. **Pagination Strategy:** Offset pagination (`page`, `limit` max 50) for bounded user tables; cursor pagination (`cursor`, `limit`) on high-volume logs (`messages`, `notifications`, `ai_usage_logs`, `audit_logs`).
4. **Data Consistency:** Critical multi-document updates (e.g., completing an assessment → creating/updating `user_skills` + inserting `career_scores`) use Mongoose multi-document transactions on MongoDB Atlas replica sets.
5. **Sensitive Data Handling:** Passwords (`bcrypt`), refresh tokens (`SHA-256`), and reset/verification tokens (`SHA-256`) are never stored in plaintext. `select: false` is applied to sensitive hashes by default.
6. **Schema Evolution:** Every major schema carries `schemaVersion: Number (default: 1)` for safe forward migrations.

---

## 3. Collection Inventory (MVP vs. Future)

| # | Collection | Phase | Purpose |
| :---: | :--- | :---: | :--- |
| 1 | `users` | MVP | Core identity, auth credentials, security role, account state |
| 2 | `user_profiles` | MVP | Onboarding data, career profile type, target roles, AI consent |
| 3 | `refresh_tokens` | MVP | Rotating refresh token hashes & family revocation tracking |
| 4 | `resumes` | MVP | Uploaded resume file metadata & private storage keys |
| 5 | `resume_analyses` | MVP | Deterministic ATS scores, formatting audit, JD diff & suggestions |
| 6 | `career_roles` | MVP | Curated target role competency blueprints |
| 7 | `skills` | MVP | Canonical skill taxonomy, aliases & category mappings |
| 8 | `user_skills` | MVP | User skill ledger with strict provenance tracking |
| 9 | `skill_gaps` | MVP | Computed role gap snapshots (mandatory/optional priorities) |
| 10 | `jobs` | MVP | Curated/API-ingested/Demo internships & full-time jobs |
| 11 | `job_recommendations` | MVP | Cached personalized match scores & missing skills per user |
| 12 | `saved_jobs` | MVP | Bookmarked opportunities |
| 13 | `interviews` | MVP | Mock interview session metadata & aggregate rubric scores |
| 14 | `interview_questions` | MVP | Individual interview turns, answers, rubrics & follow-ups |
| 15 | `assessments` | MVP | Verified MCQ/aptitude/role assessment definitions & question bank |
| 16 | `assessment_attempts` | MVP | Timed user attempt records, answers & topic breakdown |
| 17 | `roadmaps` | MVP | Personalized 30/60/90-day learning plans & weekly milestones |
| 18 | `roadmap_progress` | MVP | Granular task completion records per roadmap |
| 19 | `applications` | MVP | Kanban application pipeline, notes, deadlines & history |
| 20 | `career_scores` | MVP | Career Readiness Score snapshots & pillar history |
| 21 | `conversations` | MVP (Basic) | AI Career Assistant chat threads |
| 22 | `messages` | MVP (Basic) | Individual chat messages & context references |
| 23 | `notifications` | MVP | In-app notifications for async jobs & deadlines |
| 24 | `ai_usage_logs` | MVP | Token usage, model, latency & cost telemetry |
| 25 | `audit_logs` | MVP | Immutable administrative & sensitive security action trail |
| 26 | `user_feedback` | MVP | User bug reports, feature feedback & admin resolution inbox (`FR-067`) |

*(Post-MVP extensions such as `resume_drafts` for Module 9 or `github_analyses` for Module 13 will be added via `schemaVersion` or dedicated collections in Release 1.5.)*

---

## 4. Detailed Collection Specifications

### 4.1 `users` (MVP)
- **Purpose:** Stores core authentication identity and security role.
- **Fields:**
  - `_id`: `ObjectId` (PK)
  - `email`: `String` (required, lowercase, trimmed, valid email regex)
  - `passwordHash`: `String` (required, `select: false`, bcrypt >=12 rounds)
  - `fullName`: `String` (required, min 2, max 100)
  - `role`: `String` (enum: `['user', 'admin']`, default: `'user'`) — **Security role only**
  - `isEmailVerified`: `Boolean` (default: `false`)
  - `emailVerificationTokenHash`: `String` (`select: false`, optional)
  - `emailVerificationExpiresAt`: `Date` (optional)
  - `passwordResetTokenHash`: `String` (`select: false`, optional)
  - `passwordResetExpiresAt`: `Date` (optional)
  - `accountStatus`: `String` (enum: `['active', 'suspended', 'pending_deletion']`, default: `'active'`)
  - `failedLoginAttempts`: `Number` (default: `0`)
  - `lockoutUntil`: `Date` (optional)
  - `passwordChangedAt`: `Date` (optional — invalidates older JWT access tokens immediately)
  - `lastLoginAt`: `Date` (optional)
  - `schemaVersion`: `Number` (default: `1`)
  - `createdAt`, `updatedAt`: `Date`
- **Unique Constraints & Indexes:** Unique index on `{ email: 1 }`; index on `{ accountStatus: 1, role: 1 }`.
- **Query Patterns:** Lookup by `email` on login; lookup by `_id` on JWT middleware; admin paginated user search.
- **Ownership & Retention:** Self-owned (`_id === req.user.id`) or `admin`. Hard-deleted immediately upon confirmed user deletion request (`FR-009`).
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c901",
  "email": "aarav.sharma@example.com",
  "fullName": "Aarav Sharma",
  "role": "user",
  "isEmailVerified": true,
  "accountStatus": "active",
  "lastLoginAt": "2026-12-09T10:15:00.000Z",
  "schemaVersion": 1,
  "createdAt": "2026-12-01T08:00:00.000Z",
  "updatedAt": "2026-12-09T10:15:00.000Z"
}
```

### 4.2 `user_profiles` (MVP)
- **Purpose:** Stores career identity, onboarding preferences, and AI personalization consent separately from auth credentials.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required, unique)
  - `careerProfileType`: `String` (enum: `['student', 'job_seeker', 'professional']`, required)
  - `onboardingCompleted`: `Boolean` (default: `false`)
  - `targetRoleIds`: `[ObjectId]` (ref `career_roles`, default: `[]`)
  - `primaryTargetRoleId`: `ObjectId` (ref `career_roles`, optional)
  - `experienceLevel`: `String` (enum: `['fresher', '0_1_years', '1_3_years', '3_5_years', '5_plus_years']`, default: `'fresher'`)
  - `preferredWorkModes`: `[String]` (enum items: `'remote'`, `'hybrid'`, `'onsite'`)
  - `preferredLocations`: `[String]` (max 10 items)
  - `weeklyLearningHours`: `Number` (min 1, max 80, default: `10`)
  - `bio`: `String` (max 500, optional)
  - `aiPersonalizationConsent`: `Boolean` (default: `true`)
  - `githubUsername`: `String` (optional, Post-MVP Module 13)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** Unique `{ userId: 1 }`; `{ primaryTargetRoleId: 1 }`.
- **Ownership & Retention:** Owned by `userId`. Deleted on account deletion.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c902",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "careerProfileType": "student",
  "onboardingCompleted": true,
  "primaryTargetRoleId": "6757a1b2c3d4e5f6a7b8c910",
  "experienceLevel": "fresher",
  "preferredWorkModes": ["remote", "hybrid"],
  "preferredLocations": ["Bengaluru", "Remote"],
  "weeklyLearningHours": 12,
  "aiPersonalizationConsent": true
}
```

### 4.3 `refresh_tokens` (MVP)
- **Purpose:** Enables secure refresh token rotation and stolen-token family revocation.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `tokenHash`: `String` (required, SHA-256 hex)
  - `familyId`: `String` (required, UUID v4)
  - `isRevoked`: `Boolean` (default: `false`)
  - `replacedByTokenHash`: `String` (optional)
  - `expiresAt`: `Date` (required)
  - `userAgent`: `String` (truncated <= 256 chars)
  - `ipAddressHash`: `String` (hashed IP for security audit without raw IP retention)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** Unique `{ tokenHash: 1 }`; `{ userId: 1, familyId: 1 }`; TTL index `{ expiresAt: 1 }` (`expireAfterSeconds: 0`).
- **Retention:** Auto-purged by MongoDB TTL on expiry; revoked immediately on logout or reuse detection.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c903",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "tokenHash": "9f86d081884c7d659a2feaa0c55ad015...",
  "familyId": "c1f8a2e0-5b21-4d7c-9a0b-8c1e2f3a4b5c",
  "isRevoked": false,
  "expiresAt": "2026-12-16T10:15:00.000Z"
}
```

### 4.4 `resumes` (MVP)
- **Purpose:** Tracks uploaded resume files, version lineage, and private object storage keys.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `title`: `String` (required, max 120)
  - `versionNumber`: `Number` (required, min 1)
  - `parentResumeId`: `ObjectId` (ref `resumes`, optional, links version history)
  - `originalFileName`: `String` (sanitized, max 255)
  - `mimeType`: `String` (enum: `['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']`)
  - `fileSizeBytes`: `Number` (max 5242880)
  - `storageKey`: `String` (required, private S3/R2 key)
  - `fileSha256`: `String` (required)
  - `isPrimary`: `Boolean` (default: `true`)
  - `extractedData`: Embedded object `{ contactPresent: Boolean, sectionsDetected: [String], wordCount: Number, pageCount: Number, parsedSections: Object }` (contact PII masked/omitted after `contactPresent` flags are computed)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ userId: 1, createdAt: -1 }`; `{ userId: 1, isPrimary: 1 }`; `{ userId: 1, fileSha256: 1 }`.
- **Ownership & Retention:** Strictly `userId === req.user.id`. Deleting resume removes object from S3/R2 and cascades to `resume_analyses`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c904",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "title": "Backend Intern Resume v2",
  "versionNumber": 2,
  "parentResumeId": "6757a1b2c3d4e5f6a7b8c8ff",
  "originalFileName": "aarav_resume_v2.pdf",
  "mimeType": "application/pdf",
  "fileSizeBytes": 214560,
  "storageKey": "resumes/6757a1b2c3d4e5f6a7b8c901/20261209_v2.pdf",
  "fileSha256": "e3b0c44298fc1c149afbf4c8996fb924...",
  "isPrimary": true
}
```

### 4.5 `resume_analyses` (MVP)
- **Purpose:** Stores async ATS analysis status, deterministic scoring breakdown, JD comparisons, and actionable suggestions.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `resumeId`: `ObjectId` (ref `resumes`, required)
  - `analysisMode`: `String` (enum: `['general_quality', 'job_specific']`, required)
  - `targetRoleId`: `ObjectId` (ref `career_roles`, optional)
  - `jobDescriptionText`: `String` (max 15000, optional)
  - `status`: `String` (enum: `['pending', 'processing', 'completed', 'failed']`, default: `'pending'`)
  - `startedAt`: `Date` (optional — used by stale-job reaper)
  - `attemptCount`: `Number` (default: `0`)
  - `lastErrorCode`: `String` (optional)
  - `estimatedAtsScore`: `Number` (min 0, max 100)
  - `scoreBreakdown`: Embedded `{ keywordRelevance: { score: Number, weight: 0.30 }, skillsCompatibility: { score: Number, weight: 0.25 }, formattingParseability: { score: Number, weight: 0.20 }, experienceRelevance: { score: Number, weight: 0.15 }, sectionCompleteness: { score: Number, weight: 0.10 } }`
  - `matchedKeywords`: `[String]`
  - `missingKeywords`: `[String]`
  - `formattingIssues`: `[{ severity: String, code: String, message: String }]`
  - `bulletSuggestions`: `[{ originalSnippet: String, issue: String, improvedSuggestion: String }]`
  - `errorMessage`: `String` (safe user message if failed)
  - `completedAt`: `Date`
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ userId: 1, resumeId: 1, createdAt: -1 }`; `{ status: 1, createdAt: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c905",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "resumeId": "6757a1b2c3d4e5f6a7b8c904",
  "analysisMode": "job_specific",
  "status": "completed",
  "estimatedAtsScore": 74,
  "scoreBreakdown": {
    "keywordRelevance": { "score": 68, "weight": 0.30 },
    "skillsCompatibility": { "score": 78, "weight": 0.25 },
    "formattingParseability": { "score": 88, "weight": 0.20 },
    "experienceRelevance": { "score": 65, "weight": 0.15 },
    "sectionCompleteness": { "score": 70, "weight": 0.10 }
  },
  "matchedKeywords": ["Node.js", "Express", "MongoDB", "REST API"],
  "missingKeywords": ["Docker", "Redis", "Unit Testing"],
  "completedAt": "2026-12-09T10:20:14.000Z"
}
```

### 4.6 `career_roles` (MVP)
- **Purpose:** Canonical catalog of target roles and their mandatory/optional skill blueprints.
- **Fields:**
  - `_id`: `ObjectId`
  - `slug`: `String` (required, unique, lowercase, e.g., `'backend-developer'`)
  - `title`: `String` (required, e.g., `'Backend Developer'`)
  - `category`: `String` (enum: `['software_engineering', 'data_ai', 'cloud_devops', 'product_design', 'cybersecurity', 'other']`)
  - `description`: `String` (max 1000)
  - `requiredSkills`: `[{ skillId: ObjectId, importance: String ('mandatory'|'optional'), targetLevel: Number (1-5), weight: Number }]`
  - `isActive`: `Boolean` (default: `true`)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** Unique `{ slug: 1 }`; `{ isActive: 1, category: 1 }`; `{ isActive: 1, title: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c910",
  "slug": "backend-developer",
  "title": "Backend Developer",
  "category": "software_engineering",
  "requiredSkills": [
    { "skillId": "6757a1b2c3d4e5f6a7b8c920", "importance": "mandatory", "targetLevel": 4, "weight": 1.0 },
    { "skillId": "6757a1b2c3d4e5f6a7b8c921", "importance": "optional", "targetLevel": 3, "weight": 0.5 }
  ],
  "isActive": true
}
```

### 4.7 `skills` (MVP)
- **Purpose:** Normalized master taxonomy of technical & soft skills with aliases for deterministic NLP extraction.
- **Fields:**
  - `_id`: `ObjectId`
  - `canonicalName`: `String` (required, e.g., `'Node.js'`)
  - `slug`: `String` (required, unique, e.g., `'nodejs'`)
  - `aliases`: `[String]` (lowercase aliases, e.g., `['node', 'node.js', 'nodejs']`)
  - `category`: `String` (enum: `['language', 'framework', 'database', 'cloud_devops', 'ml_ai', 'cs_fundamentals', 'soft_skill', 'tool']`)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** Unique `{ slug: 1 }`; `{ aliases: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c920",
  "canonicalName": "Node.js",
  "slug": "nodejs",
  "aliases": ["node", "node.js", "nodejs"],
  "category": "framework"
}
```

### 4.8 `user_skills` (MVP)
- **Purpose:** Tracks each user's skills with explicit provenance (`self_reported`, `resume_extracted`, `assessment_verified`).
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `skillId`: `ObjectId` (ref `skills`, required)
  - `provenance`: `String` (enum: `['self_reported', 'resume_extracted', 'assessment_verified']`, required)
  - `proficiencyLevel`: `Number` (min 1, max 5, default: `2`)
  - `verifiedScore`: `Number` (min 0, max 100, optional—populated only when `assessment_verified`)
  - `lastVerifiedAt`: `Date` (optional)
  - `sourceResumeId`: `ObjectId` (ref `resumes`, optional)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** Unique compound `{ userId: 1, skillId: 1 }`; `{ userId: 1, provenance: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c930",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "skillId": "6757a1b2c3d4e5f6a7b8c920",
  "provenance": "assessment_verified",
  "proficiencyLevel": 4,
  "verifiedScore": 85,
  "lastVerifiedAt": "2026-12-09T09:00:00.000Z"
}
```

### 4.9 `skill_gaps` (MVP)
- **Purpose:** Persists latest computed gap report for a `(userId, careerRoleId)` pair to power dashboard & roadmap generation.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `careerRoleId`: `ObjectId` (ref `career_roles`, required)
  - `compatibilityPercent`: `Number` (min 0, max 100)
  - `matchedSkills`: `[{ skillId: ObjectId, provenance: String, userLevel: Number, targetLevel: Number }]`
  - `missingMandatorySkills`: `[{ skillId: ObjectId, priorityRank: Number, recommendedResources: [Object] }]`
  - `missingOptionalSkills`: `[{ skillId: ObjectId, priorityRank: Number }]`
  - `recommendedProjects`: `[{ title: String, description: String, targetSkills: [String] }]`
  - `computedAt`: `Date`
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** Unique `{ userId: 1, careerRoleId: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c935",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "careerRoleId": "6757a1b2c3d4e5f6a7b8c910",
  "compatibilityPercent": 62,
  "missingMandatorySkills": [
    { "skillId": "6757a1b2c3d4e5f6a7b8c925", "priorityRank": 1 }
  ],
  "computedAt": "2026-12-09T10:25:00.000Z"
}
```

### 4.10 `jobs` (MVP)
- **Purpose:** Stores curated, API-synced, or clearly labeled demo internship/full-time opportunities.
- **Fields:**
  - `_id`: `ObjectId`
  - `externalId`: `String` (optional)
  - `sourceType`: `String` (enum: `['authorized_api', 'admin_curated', 'demo_dataset']`, required)
  - `isDemoData`: `Boolean` (required, `true` when `sourceType === 'demo_dataset'`)
  - `title`: `String` (required, max 150)
  - `companyName`: `String` (required, max 120)
  - `opportunityType`: `String` (enum: `['internship', 'full_time']`, required)
  - `workMode`: `String` (enum: `['remote', 'hybrid', 'onsite']`, required)
  - `location`: `String` (required)
  - `experienceLevel`: `String` (enum: `['fresher', '0_1_years', '1_3_years', '3_plus_years']`)
  - `compensation`: `{ currency: String, min: Number, max: Number, period: String ('monthly'|'annual') }`
  - `description`: `String` (required, max 10000)
  - `requiredSkillIds`: `[ObjectId]` (ref `skills`)
  - `targetRoleIds`: `[ObjectId]` (ref `career_roles`)
  - `applyUrl`: `String` (required, valid HTTPS URL or `#demo-opportunity` for demo items)
  - `status`: `String` (enum: `['active', 'expired', 'archived']`, default: `'active'`)
  - `expiresAt`: `Date` (optional)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ status: 1, opportunityType: 1, workMode: 1, createdAt: -1 }`; `{ targetRoleIds: 1, status: 1 }`; `{ requiredSkillIds: 1, status: 1 }`; text index on `{ title: 'text', companyName: 'text', description: 'text' }`; sparse unique `{ sourceType: 1, externalId: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c940",
  "sourceType": "demo_dataset",
  "isDemoData": true,
  "title": "Backend Engineering Intern (Demo)",
  "companyName": "Acme Cloud Labs (Demo)",
  "opportunityType": "internship",
  "workMode": "remote",
  "location": "Remote (India)",
  "experienceLevel": "fresher",
  "compensation": { "currency": "INR", "min": 25000, "max": 35000, "period": "monthly" },
  "applyUrl": "https://example.org/demo-jobs/backend-intern",
  "status": "active"
}
```

### 4.11 `job_recommendations` (MVP)
- **Purpose:** Caches personalized Python matching results per user to avoid recomputing embeddings on every page load.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `jobId`: `ObjectId` (ref `jobs`, required)
  - `compatibilityScore`: `Number` (min 0, max 100)
  - `matchedSkills`: `[String]`
  - `missingSkills`: `[String]`
  - `profileSnapshotHash`: `String` (invalidates cache when user skills/resume change)
  - `expiresAt`: `Date` (TTL cache, e.g., 24h)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** Unique `{ userId: 1, jobId: 1 }`; `{ userId: 1, compatibilityScore: -1 }`; TTL `{ expiresAt: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c945",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "jobId": "6757a1b2c3d4e5f6a7b8c940",
  "compatibilityScore": 84,
  "matchedSkills": ["Node.js", "MongoDB"],
  "missingSkills": ["Docker"],
  "profileSnapshotHash": "a1b2c3d4",
  "expiresAt": "2026-12-10T10:25:00.000Z"
}
```

### 4.12 `saved_jobs` (MVP)
- **Purpose:** Stores user-bookmarked jobs independently from formal applications.
- **Fields:** `_id`, `userId` (ref `users`), `jobId` (ref `jobs`), `createdAt`, `updatedAt`.
- **Indexes:** Unique `{ userId: 1, jobId: 1 }`; `{ userId: 1, createdAt: -1 }`.
- **Example JSON:** `{ "_id": "...", "userId": "6757a1b2c3d4e5f6a7b8c901", "jobId": "6757a1b2c3d4e5f6a7b8c940" }`.

### 4.13 `interviews` (MVP)
- **Purpose:** Represents a mock interview session and its final rubric summary.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `targetRoleId`: `ObjectId` (ref `career_roles`, optional)
  - `targetRoleTitle`: `String` (required)
  - `interviewType`: `String` (enum: `['technical', 'hr', 'behavioral', 'resume_based', 'jd_based', 'company_practice']`, required)
  - `mode`: `String` (enum: `['text', 'voice']`, default: `'text'`)
  - `difficulty`: `String` (enum: `['easy', 'medium', 'hard']`, required)
  - `experienceLevel`: `String` (required)
  - `questionCount`: `Number` (min 3, max 15)
  - `durationMinutes`: `Number` (min 5, max 90)
  - `companyPracticeLabel`: `String` (optional; UI enforces "Practice Simulation" badge)
  - `status`: `String` (enum: `['in_progress', 'paused', 'completed', 'abandoned']`, default: `'in_progress'`)
  - `pausedAt`: `Date` (optional)
  - `overallScore`: `Number` (min 0, max 100, computed on completion)
  - `rubricAverages`: `{ technicalCorrectness: Number, relevance: Number, completeness: Number, clarity: Number, problemSolving: Number, communication: Number }`
  - `summaryFeedback`: `String`
  - `completedAt`: `Date`
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ userId: 1, createdAt: -1 }`; `{ userId: 1, status: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c950",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "targetRoleTitle": "Backend Developer",
  "interviewType": "technical",
  "mode": "text",
  "difficulty": "medium",
  "questionCount": 5,
  "durationMinutes": 20,
  "status": "completed",
  "overallScore": 76
}
```

### 4.14 `interview_questions` (MVP)
- **Purpose:** Stores individual questions, user answers, rubric evaluations, and follow-up turns for an `interviews` session.
- **Fields:**
  - `_id`: `ObjectId`
  - `interviewId`: `ObjectId` (ref `interviews`, required)
  - `userId`: `ObjectId` (ref `users`, required—denormalized for fast ownership check)
  - `orderIndex`: `Number` (required)
  - `isFollowUp`: `Boolean` (default: `false`)
  - `parentQuestionId`: `ObjectId` (optional)
  - `questionText`: `String` (required)
  - `userAnswerText`: `String` (max 8000, optional until answered)
  - `rubricScores`: `{ technicalCorrectness: Number, relevance: Number, completeness: Number, clarity: Number, problemSolving: Number, communication: Number }` (each 0–10)
  - `questionScore`: `Number` (0–100)
  - `feedback`: `String`
  - `suggestedAnswer`: `String`
  - `answeredAt`: `Date`
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ interviewId: 1, orderIndex: 1 }`; `{ userId: 1, interviewId: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c951",
  "interviewId": "6757a1b2c3d4e5f6a7b8c950",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "orderIndex": 1,
  "isFollowUp": false,
  "questionText": "Explain how refresh token rotation prevents token replay attacks.",
  "questionScore": 82
}
```

### 4.15 `assessments` (MVP)
- **Purpose:** Verified catalog of technical MCQ, aptitude, logical reasoning, and role-specific assessments.
- **Fields:**
  - `_id`: `ObjectId`
  - `title`: `String` (required, max 150)
  - `category`: `String` (enum: `['technical_mcq', 'aptitude', 'logical_reasoning', 'role_specific', 'topic_quiz', 'coding_sandbox']`, required)
  - `careerRoleId`: `ObjectId` (ref `career_roles`, optional)
  - `skillIds`: `[ObjectId]` (ref `skills`)
  - `difficulty`: `String` (enum: `['beginner', 'intermediate', 'advanced']`, required)
  - `durationMinutes`: `Number` (min 5, max 120)
  - `isAdaptive`: `Boolean` (default: `false`)
  - `isPublished`: `Boolean` (default: `false`)
  - `assessmentVersion`: `Number` (default: `1`, increments on question edits)
  - `questions`: `[{ questionId: String, prompt: String, topic: String, difficultyTier: String, options: [String], correctOptionIndex: Number, explanation: String }]` *(Note: Public `/start` service DTO explicitly strips `correctOptionIndex` and `explanation` rather than relying solely on Mongoose `select: false` inside nested arrays.)*
  - `validationStatus`: `String` (enum: `['human_verified', 'rule_validated']`, required)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ isPublished: 1, category: 1, difficulty: 1 }`; `{ skillIds: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c960",
  "title": "Node.js & Express Fundamentals",
  "category": "topic_quiz",
  "difficulty": "intermediate",
  "durationMinutes": 15,
  "isPublished": true,
  "validationStatus": "human_verified",
  "questions": [
    {
      "questionId": "q1",
      "prompt": "Which HTTP status code indicates an accepted asynchronous processing request?",
      "topic": "HTTP & REST",
      "difficultyTier": "beginner",
      "options": ["200 OK", "201 Created", "202 Accepted", "204 No Content"],
      "correctOptionIndex": 2,
      "explanation": "202 Accepted indicates the request has been received for async processing."
    }
  ]
}
```

### 4.16 `assessment_attempts` (MVP)
- **Purpose:** Records timed attempts, deterministic grading results, and weak topics.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `assessmentId`: `ObjectId` (ref `assessments`, required)
  - `assessmentVersion`: `Number` (default: `1`)
  - `servedQuestionIds`: `[String]`
  - `questionSnapshots`: `[{ questionId: String, prompt: String, options: [String], correctOptionIndex: Number, explanation: String }]` (immutable snapshot at `/start` so admin edits never corrupt historical reviews)
  - `status`: `String` (enum: `['in_progress', 'submitted', 'expired']`, default: `'in_progress'`)
  - `startedAt`: `Date` (required)
  - `expiresAt`: `Date` (required)
  - `submittedAt`: `Date`
  - `answers`: `[{ questionId: String, selectedOptionIndex: Number, isCorrect: Boolean }]`
  - `scorePercent`: `Number` (min 0, max 100)
  - `weakTopics`: `[{ topic: String, accuracyPercent: Number }]`
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ userId: 1, createdAt: -1 }`; `{ userId: 1, assessmentId: 1, status: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c961",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "assessmentId": "6757a1b2c3d4e5f6a7b8c960",
  "status": "submitted",
  "scorePercent": 85,
  "weakTopics": [{ "topic": "Event Loop", "accuracyPercent": 50 }]
}
```

### 4.17 `roadmaps` (MVP)
- **Purpose:** Stores personalized 30/60/90-day learning plans and weekly milestones.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `careerRoleId`: `ObjectId` (ref `career_roles`, required)
  - `durationDays`: `Number` (enum: `[30, 60, 90]`, required)
  - `weeklyHoursBudget`: `Number` (required)
  - `status`: `String` (enum: `['pending', 'processing', 'active', 'archived', 'failed']`, default: `'pending'`)
  - `startedAt`: `Date` (optional — used by stale-job reaper)
  - `attemptCount`: `Number` (default: `0`)
  - `totalTasksCount`: `Number`
  - `completedTasksCount`: `Number` (default: `0`)
  - `milestones`: `[{ weekNumber: Number, title: String, focusSkills: [String], projectBrief: String, resources: [{ title: String, provider: String, searchQueryOrVerifiedUrl: String }] }]`
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ userId: 1, status: 1, createdAt: -1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c970",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "careerRoleId": "6757a1b2c3d4e5f6a7b8c910",
  "durationDays": 60,
  "weeklyHoursBudget": 12,
  "status": "active",
  "totalTasksCount": 24,
  "completedTasksCount": 6
}
```

### 4.18 `roadmap_progress` (MVP)
- **Purpose:** Stores granular daily tasks and completion state so ticking a task never rewrites large roadmap arrays.
- **Fields:**
  - `_id`: `ObjectId`
  - `roadmapId`: `ObjectId` (ref `roadmaps`, required)
  - `userId`: `ObjectId` (ref `users`, required)
  - `weekNumber`: `Number` (required)
  - `dayNumber`: `Number` (required)
  - `taskTitle`: `String` (required)
  - `taskType`: `String` (enum: `['study', 'practice', 'project', 'assessment']`)
  - `isCompleted`: `Boolean` (default: `false`)
  - `completedAt`: `Date`
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ roadmapId: 1, weekNumber: 1, dayNumber: 1 }`; `{ userId: 1, roadmapId: 1, isCompleted: 1 }`.
- **Example JSON:** `{ "_id": "...", "roadmapId": "6757a1b2c3d4e5f6a7b8c970", "userId": "6757a1b2c3d4e5f6a7b8c901", "weekNumber": 1, "dayNumber": 2, "taskTitle": "Build Dockerfile for Express API", "taskType": "practice", "isCompleted": true }`.

### 4.19 `applications` (MVP)
- **Purpose:** Powers the Kanban and List Application Tracker.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `jobId`: `ObjectId` (ref `jobs`, optional—allows tracking external opportunities not in catalog)
  - `companyName`: `String` (required, max 120)
  - `roleTitle`: `String` (required, max 150)
  - `jobUrl`: `String` (optional)
  - `status`: `String` (enum: `['saved', 'applied', 'interview_scheduled', 'shortlisted', 'offer_received', 'rejected', 'withdrawn']`, default: `'saved'`)
  - `deadlineAt`: `Date` (optional)
  - `notes`: `String` (max 3000, optional)
  - `statusHistory`: `[{ fromStatus: String, toStatus: String, changedAt: Date }]` (capped via `$slice: -50`)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ userId: 1, status: 1, updatedAt: -1 }`; `{ userId: 1, deadlineAt: 1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c980",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "jobId": "6757a1b2c3d4e5f6a7b8c940",
  "companyName": "Acme Cloud Labs (Demo)",
  "roleTitle": "Backend Engineering Intern (Demo)",
  "status": "applied",
  "deadlineAt": "2026-12-20T00:00:00.000Z"
}
```

### 4.20 `career_scores` (MVP)
- **Purpose:** Stores immutable historical snapshots of the Career Readiness Score (CRS) and individual pillar evaluations.
- **Fields:**
  - `_id`: `ObjectId`
  - `userId`: `ObjectId` (ref `users`, required)
  - `readinessScore`: `Number` (min 0, max 100, required)
  - `readinessStatus`: `String` (enum: `['provisional', 'complete']`, required)
  - `evaluatedWeightSum`: `Number` (e.g., `0.90` when Portfolio is not evaluated)
  - `pillars`:
    - `ats`: `{ score: Number|null, weight: 0.25, evaluated: Boolean }`
    - `skillCompatibility`: `{ score: Number|null, weight: 0.30, evaluated: Boolean }`
    - `assessment`: `{ score: Number|null, weight: 0.20, evaluated: Boolean }`
    - `interview`: `{ score: Number|null, weight: 0.15, evaluated: Boolean }`
    - `portfolio`: `{ score: Number|null, weight: 0.10, evaluated: Boolean }`
  - `triggerSource`: `String` (enum: `['resume_analysis', 'assessment_submit', 'interview_complete', 'skill_update', 'portfolio_sync', 'manual_recalc']`)
  - `createdAt`, `updatedAt`: `Date`
- **Indexes:** `{ userId: 1, createdAt: -1 }`.
- **Example JSON:**
```json
{
  "_id": "6757a1b2c3d4e5f6a7b8c990",
  "userId": "6757a1b2c3d4e5f6a7b8c901",
  "readinessScore": 72.8,
  "readinessStatus": "provisional",
  "evaluatedWeightSum": 0.90,
  "pillars": {
    "ats": { "score": 74, "weight": 0.25, "evaluated": true },
    "skillCompatibility": { "score": 62, "weight": 0.30, "evaluated": true },
    "assessment": { "score": 85, "weight": 0.20, "evaluated": true },
    "interview": { "score": 76, "weight": 0.15, "evaluated": true },
    "portfolio": { "score": null, "weight": 0.10, "evaluated": false }
  },
  "triggerSource": "interview_complete"
}
```

### 4.21 `conversations` (MVP Basic / Post-MVP RAG)
- **Purpose:** Metadata for AI Career Assistant chat threads.
- **Fields:** `_id`, `userId` (ref `users`), `title` (max 120), `lastMessageAt` (Date), `isArchived` (Boolean, default `false`), `createdAt`, `updatedAt`.
- **Indexes:** `{ userId: 1, lastMessageAt: -1 }`.

### 4.22 `messages` (MVP Basic / Post-MVP RAG)
- **Purpose:** Individual turns in a `conversations` thread (referenced to prevent document bloat).
- **Fields:** `_id`, `conversationId` (ref `conversations`), `userId` (ref `users`), `sender` (`'user'|'assistant'`), `content` (max 8000), `contextModulesUsed` (`[String]`), `createdAt`, `updatedAt`.
- **Indexes:** `{ conversationId: 1, createdAt: 1 }`; `{ userId: 1, conversationId: 1 }`.

### 4.23 `notifications` (MVP)
- **Purpose:** In-app user alerts for async task completions, deadlines, and account events.
- **Fields:** `_id`, `userId` (ref `users`), `type` (`'analysis_ready'|'roadmap_ready'|'deadline_reminder'|'system'`), `title`, `message`, `actionUrl`, `isRead` (default `false`), `readAt` (Date), `expiresAt` (Date, 90d TTL), `createdAt`, `updatedAt`.
- **Indexes:** `{ userId: 1, isRead: 1, createdAt: -1 }`; TTL `{ expiresAt: 1 }`.

### 4.24 `ai_usage_logs` (MVP)
- **Purpose:** Tracks LLM token consumption, model provider, latency, and error rates without storing user PII.
- **Fields:** `_id`, `userId` (ref `users`), `requestId` (String), `feature` (`'resume_suggestions'|'interview_gen'|'interview_eval'|'roadmap_gen'|'chat'`), `provider` (`'gemini'|'openai'`), `model`, `promptVersion`, `inputTokens`, `outputTokens`, `latencyMs`, `status` (`'success'|'error'`), `errorCode` (optional), `createdAt`.
- **Indexes:** `{ createdAt: -1, feature: 1 }`; `{ userId: 1, createdAt: -1 }`.
- **Retention:** Retained 180 days (TTL or archive), anonymized if user deletes account.

### 4.25 `audit_logs` (MVP)
- **Purpose:** Immutable security and admin audit trail.
- **Fields:** `_id`, `actorUserId` (ref `users`), `actorRole`, `action` (e.g., `'ADMIN_USER_ROLE_CHANGE'`, `'ADMIN_JOB_CREATE'`, `'USER_ACCOUNT_DELETE'`), `targetType`, `targetId`, `reason` (required for admin mutations), `metadata` (sanitized diff, zero PII), `requestId`, `createdAt`.
- **Indexes:** `{ createdAt: -1 }`; `{ actorUserId: 1, createdAt: -1 }`; `{ targetType: 1, targetId: 1 }`.
- **Retention:** Immutable (append-only service method; no update/delete endpoints). Retained 365 days minimum.

### 4.26 `user_feedback` (MVP)
- **Purpose:** Captures user bug reports, AI quality feedback, and feature suggestions for Admin review (`FR-067`).
- **Fields:** `_id`, `userId` (ref `users`, required), `category` (`'bug'|'ai_quality'|'feature_request'|'other'`), `module` (optional string), `subject` (max 150), `message` (max 2000), `status` (`'open'|'in_review'|'resolved'|'dismissed'`, default `'open'`), `adminNotes` (optional), `resolvedByAdminId` (ref `users`, optional), `createdAt`, `updatedAt`.
- **Indexes:** `{ status: 1, createdAt: -1 }`; `{ userId: 1, createdAt: -1 }`.

---

## 5. Data Retention & Deletion Summary

- **Account Deletion (`FR-009`):** Immediately purges `users`, `user_profiles`, `refresh_tokens`, `resumes` (+ S3/R2 objects), `resume_analyses`, `user_skills`, `skill_gaps`, `job_recommendations`, `saved_jobs`, `interviews`, `interview_questions`, `assessment_attempts`, `roadmaps`, `roadmap_progress`, `applications`, `career_scores`, `conversations`, `messages`, `notifications`, and `user_feedback`. `ai_usage_logs` and `audit_logs` strip/anonymize user identifiers while retaining aggregate telemetry and compliance audit trail (`USER_ACCOUNT_DELETE`).
