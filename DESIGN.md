# UI/UX Design Guidelines — CareerPilot AI

> **Document Status:** Planning & Design System Specification  
> **Target Standard:** WCAG 2.2 Level AA | Light & Dark Themes | Mobile-First Responsive  
> **Inspiration:** Linear (precision & density), Notion (clarity & structure), Vercel (contrast & typography)

---

## 1. Design Philosophy & Brand Identity

CareerPilot AI must look and feel like a **focused, trustworthy career workbench**—never a noisy consumer social app or an over-decorated "AI glow" template.

### Core Principles
1. **Clarity Over Decoration:** Avoid excessive gradients, floating glassmorphism blobs, and decorative clutter. Use subtle 1px borders, clean surface elevation, and purposeful whitespace.
2. **Explainable Data First:** Every score (ATS, Skill Match, Career Readiness) must immediately show *why* it has that value and *what action* improves it next.
3. **Calm Precision:** Indigo/violet accents signal primary actions and AI-assisted insights without overwhelming neutral canvas surfaces.
4. **Progressive Disclosure:** High-level metrics live on cards; granular diagnostics (keyword diffs, rubric breakdowns) open in clean tabs, accordions, or slide-over drawers.

### Brand Identity
- **Product Name:** CareerPilot AI
- **Tagline:** *Analyse. Learn. Prepare. Get Hired.*
- **Tone of Voice:** Constructive, objective, encouraging, never overstated (e.g., *"Estimated ATS Compatibility: 74/100"* rather than *"Your resume will get you hired!"*).

---

## 2. Color System (Light & Dark Themes)

All colors are defined as CSS custom properties in `frontend/src/styles/globals.css` and mapped into Tailwind utility tokens.

### 2.1 Brand & Accent Palette
| Token | Role | Light Mode HEX | Dark Mode HEX | Contrast Notes |
| :--- | :--- | :--- | :--- | :--- |
| `--primary` | Primary CTA Fill (White Text) | `#4F46E5` (Indigo 600) | `#5850EC` (Indigo 550) | White text >= 5.56:1 (AA) in both themes |
| `--primary-hover` | Button Hover Fill | `#4338CA` (Indigo 700) | `#4F46E5` (Indigo 600) | High visibility interactive feedback |
| `--primary-text` | Active Nav & Text Links | `#4F46E5` (Indigo 600) | `#818CF8` (Indigo 400) | >= 6.29:1 on surface in Light & Dark |
| `--accent` | AI Insight Highlight / Secondary Accent | `#7C3AED` (Violet 600) | `#8B5CF6` (Violet 500) | Used sparingly for AI badges & active chart series |
| `--accent-soft` | Subtle Accent Tint Background | `#EEF2FF` (Indigo 50) | `#1E1B4B` (Indigo 950) | Tinted badges and active sidebar items |

### 2.2 Neutral Surface & Text Tokens
| Token | Role | Light Mode HEX | Dark Mode HEX |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | App Page Background | `#F8FAFC` (Slate 50) | `#09090B` (Zinc 950) |
| `--bg-surface` | Cards, Modals, Sidebar | `#FFFFFF` | `#111114` |
| `--bg-elevated` | Hover rows, Popovers, Inputs | `#F1F5F9` (Slate 100) | `#18181B` (Zinc 900) |
| `--border-default` | Hairline Card & Table Borders | `#E2E8F0` (Slate 200) | `#27272A` (Zinc 800) |
| `--text-primary` | Headings & Body Copy | `#0F172A` (Slate 900) | `#F4F4F5` (Zinc 100) |
| `--text-secondary` | Labels, Metadata, Captions | `#475569` (Slate 600) | `#A1A1AA` (Zinc 400) |
| `--text-muted` | Placeholders, Disabled Text | `#94A3B8` (Slate 400) | `#71717A` (Zinc 500) |

### 2.3 Semantic Status Colors
| Token | Meaning | Light HEX (Text / Bg) | Dark HEX (Text / Bg) |
| :--- | :--- | :--- | :--- |
| `--success` | Verified Skill, Strong Score (>=80), Offer | `#15803D` / `#DCFCE7` | `#4ADE80` / `#052E16` |
| `--warning` | Moderate Score (55–79), Provisional CRS, Deadline Soon | `#B45309` / `#FEF3C7` | `#FBBF24` / `#451A03` |
| `--danger` | Critical Gap, Low Score (<55), Error, Rejected | `#B91C1C` / `#FEE2E2` | `#F87171` / `#450A0A` |
| `--info` | Resume Extracted, In Progress, Tips | `#1D4ED8` / `#DBEAFE` | `#60A5FA` / `#172554` |

---

## 3. Typography, Spacing, Radius & Elevation

### 3.1 Typography System
- **UI & Headings Font:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- **Monospace Font (Scores, IDs, Code Snippets):** `'JetBrains Mono', ui-monospace, monospace` (`tabular-nums` enabled on all scores, timers, and table numbers).

| Scale Token | Size / Line Height | Weight | Usage |
| :--- | :--- | :---: | :--- |
| `display` | `36px / 44px` (`2.25rem`) | 700 | Landing hero headline |
| `h1` | `24px / 32px` (`1.5rem`) | 600 | Page titles (`letter-spacing: -0.02em`) |
| `h2` | `18px / 28px` (`1.125rem`) | 600 | Card section headers |
| `h3` | `15px / 22px` (`0.9375rem`) | 600 | Sub-cards, Kanban column headers |
| `body` | `14px / 22px` (`0.875rem`) | 400 | Primary UI text & paragraphs |
| `caption` | `12px / 16px` (`0.75rem`) | 500 | Badges, table headers, timestamps |

### 3.2 Spacing & Layout Tokens (4px Base Grid)
- **Spacing Scale:** `4px (1)`, `8px (2)`, `12px (3)`, `16px (4)`, `20px (5)`, `24px (6)`, `32px (8)`, `48px (12)`.
- **Card Padding:** `20px`–`24px` (`p-5` / `p-6`) on desktop, `16px` (`p-4`) on mobile.
- **Section Gap:** `24px` (`gap-6`) between dashboard grid rows.

### 3.3 Border Radius & Shadows
- **Radius:** `sm: 6px` (badges/chips), `md: 8px` (buttons/inputs), `lg: 12px` (cards/panels), `xl: 16px` (modals/drawers), `full: 9999px` (pills/avatars).
- **Elevation (Minimal Shadows + 1px Borders):**
  - Default Cards: `1px solid var(--border-default)` + `0 1px 2px rgba(15, 23, 42, 0.04)` (no heavy drop shadows in dark mode; rely on surface contrast + border).
  - Modals/Dropdowns: `0 10px 30px -5px rgba(15, 23, 42, 0.12)`.

---

## 4. Grid System, Breakpoints & Responsive Shell

| Breakpoint | Width | Layout Behavior |
| :--- | :--- | :--- |
| **Mobile (`base`)** | `320px–767px` | Single-column stack; collapsible drawer sidebar; sticky bottom action bar where needed. |
| **Tablet (`md`)** | `768px–1023px` | 2-column metric grids; icon-only collapsed sidebar (64px) expandable on click. |
| **Desktop (`lg` / `xl`)** | `1024px–1440px+` | Fixed `240px` left sidebar + `max-w-[1360px]` centered fluid content container; 12-column responsive grid. |

---

## 5. Component & Interaction Guidelines (Shadcn UI)

- **Iconography:** Lucide React (`16px` inside buttons/inputs, `20px` in sidebar/nav, `24px` in empty-state headers; stroke width `1.75`).
- **Buttons:**
  - `Primary`: Solid Indigo (`--primary`), white text, focus ring `2px solid #6366F1` with `2px` offset.
  - `Secondary`: `--bg-elevated` with `1px` border.
  - `Ghost`: Transparent background, subtle hover tint (table actions, icon triggers).
  - `Destructive`: Red (`#DC2626`) reserved exclusively for delete/withdraw confirmations.
  - All async submit buttons show an inline spinner and `disabled` state while mutating.
- **Inputs & Forms:** Explicit `<label>` above input (never placeholder-only), clear inline validation error text below field in `--danger`, `aria-invalid="true"` + `aria-describedby`.
- **Cards:** Header (title + optional action), clean content body, optional subtle footer link (e.g., *"View full breakdown →"*).
- **Navigation & Sidebar:** Grouped into 4 logical sections:
  1. **Overview:** Dashboard, Career Readiness
  2. **Analyze & Match:** Resumes & ATS, Skill Gaps, Job Matches
  3. **Prepare:** Mock Interviews, Assessments, Learning Roadmap, AI Assistant
  4. **Track & Account:** Application Tracker, Profile & Settings (+ Admin link visible only to `role === 'admin'`).
- **Charts (Recharts):** Use cohesive Indigo (`#4F46E5`), Violet (`#7C3AED`), Emerald (`#10B981`), and Amber (`#F59E0B`) palette; always include accessible tooltips and tabular data summaries for screen readers.
- **Modals & Drawers:** Focus-trapped via Radix Dialog; `Escape` closes; destructive actions require explicit confirmation dialog.
- **Toasts:** Top-right (desktop) / bottom-center (mobile), auto-dismiss after 4s (errors persist until dismissed).
- **State Patterns:**
  - **Loading Skeletons:** Match card/table geometry with subtle pulse (disabled when `prefers-reduced-motion`).
  - **Empty States:** Clear icon + 1-sentence explanation + single primary CTA (e.g., *"No resumes uploaded yet — Upload your PDF or DOCX to get your ATS analysis"*).
  - **Error States:** Actionable message + *"Retry"* button; never raw JSON or stack traces.
  - **Success States:** Inline confirmation banner or score-delta pill (e.g., `+9 pts vs v1`).

---

## 6. Accessibility (WCAG 2.2 AA) & Motion

1. **Contrast:** >= 4.5:1 for normal text, >= 3:1 for large text and UI borders/icons across both Light and Dark themes.
2. **Keyboard Navigation:** Complete `Tab` order, visible `:focus-visible` outlines, Skip-to-Main-Content link, arrow-key support inside tabs/menus, accessible drag-alternative dropdown for Kanban status changes (critical for keyboard/screen-reader users!).
3. **Reduced Motion:** Wrap Framer Motion variants with `useReducedMotion()`; fall back to instant opacity changes when enabled.

---

## 7. Major Pages & Dashboard Wireframe

### 7.1 Page Inventory
1. **Public Landing Page (`/`)**: Hero ("Analyse. Learn. Prepare. Get Hired."), 7-step journey visualizer, feature pillars, honest methodology note, CTA to Register/Demo.
2. **Auth Pages (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`)**: Centered clean card layout, inline Zod validation, password strength meter.
3. **Onboarding Wizard (`/onboarding`)**: 3-step stepper (Career Type & Role → Experience & Preferences → Weekly Learning Budget).
4. **Main Dashboard (`/dashboard`)**: CRS summary ring, 4 KPI cards (ATS, Skill Match, Assessments, Interviews), CRS trend chart, Next Best Actions list, Top Matched Jobs preview, Recent Activity.
5. **Resume & ATS Center (`/resumes`)**: Drag-and-drop uploader, optional JD paste box, score gauge + 5-pillar horizontal bars, missing keywords chips, weak bullet rewrite comparisons, version diff selector.
6. **Skill Gap Analyzer (`/skills`)**: Target role switcher, Radar chart (User vs Role Target), Mandatory vs Optional gap table, provenance badges (`Self-Reported`, `Resume`, `Verified`), recommended projects.
7. **Job & Internship Discovery (`/jobs`)**: Left filter rail (Type, Work Mode, Location, Experience, Stipend), Demo/Live source badge, job cards with compatibility %, missing skills pills, Save & Apply triggers.
8. **AI Mock Interview Studio (`/interviews`)**: Setup configurator, split-pane runner (Question + Timer + Practice disclaimer on top/left; Answer editor + Live rubric feedback drawer), Session History tab.
9. **Assessment Center (`/assessments`)**: Category/difficulty filter cards, full-screen distraction-free timed quiz runner with question palette, post-submit topic mastery breakdown & explanations.
10. **Learning Roadmap (`/roadmap`)**: 30/60/90-day selector, milestone progress bar, expandable weekly accordion with daily checkboxes, project cards, "Recalibrate Roadmap" button.
11. **AI Career Assistant (`/assistant` + Global Slide-over Drawer)**: Conversational thread with context chips (e.g., *"Using your Backend Dev gap report"*), prompt starter pills, clear disclaimer banner.
12. **Application Tracker (`/applications`)**: View toggle (`Kanban Board` | `List Table`), 7 status columns, keyboard-accessible status selector, slide-over detail drawer for notes & deadlines.
13. **Profile, Settings & Notifications (`/settings`, `/notifications`)**: Profile editor, theme toggle, AI data consent toggle, JSON data export, Account Deletion modal.
14. **Admin Console (`/admin/*`)**: Overview health/AI cost charts, User Management table, Job & Assessment CMS editors, Feedback inbox, Audit Log viewer.

### 7.2 Primary Dashboard Wireframe

```
+-----------------------------------------------------------------------------------+
| [CareerPilot AI]                        [Search / Cmd+K]  [AI Chat] [Bell] [User] |
+------------------+----------------------------------------------------------------+
|                  |  Welcome back, Aarav   | Target: Backend Developer   [Upload]  |
|  Overview        |----------------------------------------------------------------|
|  - Dashboard *   |  +--------------------------+  +------------+  +------------+  |
|  - Readiness     |  | Career Readiness: 68/100 |  | Est. ATS   |  | Skill Match|  |
|                  |  | [Provisional - 4/5]      |  | 74 / 100   |  | 62%        |  |
|  Analyze & Match |  | Portfolio: Not Evaluated |  | +6 vs v1   |  | 3 Mandatory|  |
|  - Resumes/ATS   |  +--------------------------+  +------------+  +------------+  |
|  - Skill Gaps    |                                +------------+  +------------+  |
|  - Jobs/Intern   |  +--------------------------+  | Assessment |  | Mock Int.  |  |
|                  |  | Readiness Trend (Rechart)|  | Avg: 78%   |  | Avg: 7.2/10|  |
|  Prepare         |  | [Line/Area Chart 30d]    |  +------------+  +------------+  |
|  - Mock Interv.  |  +--------------------------+                                  |
|  - Assessments   |  +----------------------------------------------------------+  |
|  - Roadmap       |  | Next Best Actions                                        |  |
|  - AI Assistant  |  | 1. [High] Pass Docker & SQL Assessment (+8% Skill Score) |  |
|                  |  | 2. [Med]  Add 3 missing keywords to Resume v2            |  |
|  Track           |  +----------------------------------------------------------+  |
|  - Applications  |  +--------------------------+  +----------------------------+  |
|  - Settings      |  | Top Matched Internships  |  | Recent Activity            |  |
|                  |  | - Backend Intern (84%)   |  | - Completed Node Quiz      |  |
+------------------+--+--------------------------+--+----------------------------+--+
```
