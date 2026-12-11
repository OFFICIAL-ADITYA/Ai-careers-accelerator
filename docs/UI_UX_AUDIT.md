# NextOfSkill — UI/UX Baseline Audit

**Date:** 2026-12-10  
**Scope:** Existing `frontend/` React + Vite + Tailwind + shadcn/ui application prior to React Bits redesign  
**Inspection Method:** Playwright headless Chromium screenshots (`1440x900` desktop & `390x844` mobile), DOM measurements, and component source inspection across 14 routes.

---

## 1. Baseline Measurements (Measured in Live Browser)

| Surface / Route | Viewport | Scroll Height | Horizontal Overflow | Elements Observed |
| :--- | :---: | :---: | :---: | :--- |
| Landing (`/`) | `1440x900` | `1190px` | `0px` | `5` headings, basic single-column hero + 4 flat cards |
| Login (`/login`) | `1440x900` | `900px` | `0px` | `1` centered card (`400px` wide) over blank canvas |
| Register (`/register`) | `1440x900` | `900px` | `0px` | `1` centered card over blank canvas |
| Dashboard (`/dashboard`) | `1440x900` | — | `0px` | `11` rounded cards, broken `ScoreRing` number alignment |
| Resumes (`/resumes`) | `1440x900` | — | `0px` | `7` rounded cards, clipped `ScoreRing` value (`93`) |
| Skills (`/skills`) | `1440x900` | — | `0px` | `5` cards, clipped `ScoreRing` value (`0`) + Recharts radar |
| Jobs (`/jobs`) | `1440x900` | — | `0px` | `26` stacked uniform cards; no desktop split-pane detail panel |
| Mock Interviews (`/interviews`) | `1440x900` | — | `0px` | `3` cards, clipped `ScoreRing` value (`47`) |
| Mobile Check (`/`, `/dashboard`, `/jobs`) | `390x844` | — | `0px` | Clean mobile drawer; long filter bars stack tightly |

---

## 2. Critical & High-Priority UI/UX Findings

### Finding 1 (Critical Visual Defect): `ScoreRing` Numeric Text Clipping
- **Affected Files:** `frontend/src/components/common/ScoreRing.jsx` (impacts `/dashboard`, `/readiness`, `/resumes`, `/skills`, `/interviews`, `/assessments`).
- **Observed Defect:** In baseline screenshots (`dashboard_1440.png`, `resumes_1440.png`, `interviews_1440.png`, `skills_1440.png`), the score number sits outside the SVG ring to the right edge (`"1"` of `71`, `"3"` of `93`, `"7"` of `47`, `"0"` clipped against the circle rim).
- **Root Cause:** The SVG and score `<span>` were rendered as flex siblings inside a fixed `width: size` box instead of centering the numeric overlay via `absolute inset-0`.
- **Planned Fix:** Center the numeric label via `absolute inset-0 flex items-center justify-center` and integrate `CountUp` cleanly for completed numeric readouts.

### Finding 2 (High): Underpowered Public Landing Page
- **Observed Gap:** Landing page (`1190px` tall) lacks anchor navigation links (`Features`, `How it works`, `About`), dynamic typography, product UI preview, workflow visualization, FAQ, and footer.
- **Planned Fix:** Redesign using verified React Bits (`BlurText`, `GradientText`, `RotatingText`, `Aurora`, `SpotlightCard`, `StarBorder`) + authentic dashboard showcase preview (explicitly labeled illustrative metrics / genuine product UI structure, zero fake testimonials).

### Finding 3 (High): Bare Centered Authentication Layout & Password UX
- **Observed Gap:** `/login`, `/register`, `/verify-email`, `/forgot-password`, and `/reset-password` render a single `max-w-md` card surrounded by blank canvas on desktop viewports, and password fields lack show/hide toggle controls.
- **Planned Fix:** Implement a distraction-free desktop split-screen `AuthLayout` (clean form column on left + subtle `Aurora` / product trust column on right) and add accessible password visibility toggles (`aria-label`).

### Finding 4 (Medium): Generic AppShell Header & Missing Shared UI Primitives
- **Observed Gap:** `TopNavbar` displays static `"NextOfSkill Workbench"` copy without route-aware breadcrumbs; pages hand-code inconsistent headers, progress bars, and feedback alerts.
- **Planned Fix:** Upgrade `TopNavbar` with route breadcrumbs + quick-nav polish, refine `Sidebar` hierarchy & collapsed tooltips, and introduce shared `PageHeader`, `ProgressBar`, `StatCard`, and `ToastProvider`.

### Finding 5 (Medium): Flat Job Discovery Grid Without Desktop Detail Panel
- **Observed Gap:** `JobsPage` displays 26 two-column cards where descriptions are truncated to 2 lines (`line-clamp-2`), forcing external navigation just to read full job requirements or skills.
- **Planned Fix:** Introduce a LinkedIn-inspired desktop master-detail split pane (`listing list + AnimatedList` left rail | full `Selected Job Detail` inspector right panel) with seamless mobile drawer/card fallback while keeping `JSearch` vs `Demo Data` distinction prominent.

---

## 3. Baseline Evaluation Rubric (Pre-Redesign, 1–5 Scale)

| Dimension | Baseline Score (1–5) | Notes |
| :--- | :---: | :--- |
| Visual Polish & Hierarchy | 2.5 | Functional cards, broken `ScoreRing` geometry, minimalist landing |
| Brand Identity & AI Aesthetic | 2.5 | Consistent indigo/slate tokens, little visual character on public surfaces |
| Information Density & Scannability | 3.0 | Clean dashboards; Jobs list truncates descriptions without detail pane |
| Interaction & Motion Quality | 2.5 | Static state changes; no `CountUp`, `SpotlightCard`, or reveal choreography |
| Accessibility & Responsive Baseline | 3.5 | Zero horizontal overflow at `390px`/`1440px`, semantic headings, AA focus rings |
