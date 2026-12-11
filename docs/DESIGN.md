# UI/UX Design Guidelines — NextOfSkill

> **Document Status:** Updated Design System & UI/UX Specification (Synced with Ocean Breeze Theme & UI/UX Pro Max Redesign)  
> **Target Standard:** WCAG 2.2 Level AA | Light & Dark Themes | Mobile-First Responsive (`360px`–`1920px`)  
> **Design System Foundation:** 21st.dev **Ocean Breeze** (`@serafimcloud/themes/ocean-breeze`) + **UI/UX Pro Max** (`Product Demo + Features`, `Minimalism & Swiss Style`, `AI-Native UI`)

---

## 1. Design Philosophy & Brand Identity

NextOfSkill is designed as a **focused, verifiable career readiness workbench**—avoiding generic AI slop (purple neon gradients, glowing pill clutter, floating glassmorphism blobs, and fake user metrics).

### Core Principles (UI/UX Pro Max + Ocean Breeze)
1. **Clarity Over Decoration:** Use crisp 1px hairline borders, quiet surface elevation, and clear Swiss grid hierarchy rather than decorative card-on-card repetition.
2. **Explainable Data First:** Every score (ATS, Skill Compatibility, Career Readiness) exposes its deterministic pillar weights, separates self-reported from verified evidence, and explicitly marks incomplete components as `Not evaluated` rather than defaulting to zero.
3. **Swiss Editorial Hierarchy (Public Landing Page):** Pair an interactive hero showcase (`LightRays`) with clean hairline-separated editorial grids (`01 Analyse` → `04 Get Hired`), zero mock preview boxes, and honest transparency specifications.
4. **Restrained Motion & WCAG AA Contrast:** Preserve subtle animated atmosphere on the public hero (`LightRays` with static radial fallback), while keeping authenticated workspaces fast, calm, keyboard-accessible, and faithful to `prefers-reduced-motion`.

### Brand Identity
- **Product Name:** NextOfSkill
- **Tagline:** *Analyse. Learn. Prepare. Get Hired.*
- **Tone of Voice:** Objective, constructive, and honest about AI boundaries (e.g., *"Deterministic ATS benchmark only—never presented as a proprietary employer score"*).

---

## 2. Color System — Ocean Breeze (Light & Dark Themes)

All application tokens live in [globals.css](../frontend/src/styles/globals.css) and are mapped into Tailwind CSS utilities in [tailwind.config.js](../frontend/tailwind.config.js). Public landing tokens (`--lp-*`) are scoped in [LandingPage.jsx](../frontend/src/pages/LandingPage.jsx) to align seamlessly with the Ocean Breeze palette in both themes.

### 2.1 Primary, Accent & Chart Palette
| Token | Role | Light Mode HEX | Dark Mode HEX | Contrast & Usage Notes |
| :--- | :--- | :--- | :--- | :--- |
| `--primary` | Primary CTA Fill (`--primary-foreground` text) | `#047857` (Emerald 700) | `#34D399` (Emerald 400) | Darkened in Light mode (`#FFFFFF` text) and paired with `#0F172A` text in Dark mode for >= 4.5:1 AA |
| `--primary-hover` | Button Hover Fill | `#065F46` (Emerald 800) | `#2DD4BF` (Teal 400) | Clear interactive hover contrast |
| `--primary-text` | Active Links, Eyebrows & Primary Ink | `#047857` (Emerald 700) | `#34D399` (Emerald 400) | >= 4.5:1 contrast on canvas and card surfaces |
| `--accent` / `--accent-soft` | Active Nav & Soft Highlight Surface | `#D1FAE5` (`#065F46` fg) | `#374151` / `rgba(52, 211, 153, 0.16)` | Used sparingly for verified tiers and active navigation items |
| `--ring` | Keyboard `:focus-visible` Ring | `#22C55E` | `#34D399` | High-visibility `2px` outline with `2px` offset |
| `--chart-1` .. `--chart-5` | Recharts & Readiness Visualization | `#22C55E`, `#10B981`, `#059669`, `#047857`, `#065F46` | `#34D399`, `#2DD4BF`, `#22C55E`, `#10B981`, `#059669` | Cohesive Emerald–Teal ramp; highlight active series without rainbow clutter |

### 2.2 Neutral Surface & Text Tokens
| Token | Role | Light Mode HEX | Dark Mode HEX |
| :--- | :--- | :--- | :--- |
| `--background` (`--bg-canvas`) | Page Canvas | `#F0F8FF` (Ocean Ice) | `#0F172A` (Slate 900) |
| `--card` (`--bg-surface`) | Cards, Modals, Panels | `#FFFFFF` | `#1E293B` (Slate 800) |
| `--secondary` (`--bg-elevated`) | Elevated Controls, Pills, Subtle Wells | `#E0F2FE` (Sky 100) | `#2D3748` |
| `--sidebar` | Authenticated Left Navigation | `#E0F2FE` (`--sidebar-border: #BAE6FD`) | `#1E293B` (`--sidebar-border: #334155`) |
| `--border` (`--border-default`) | 1px Hairline Dividers & Card Borders | `#E5E7EB` | `#334155` |
| `--foreground` (`--text-primary`) | Primary Headings & Body Copy | `#374151` (`#1F2937` on landing headings) | `#E2E8F0` |
| `--text-secondary` | Supporting Body Copy | `#4B5563` | `#CBD5E1` |
| `--text-muted` | Captions, Metadata, Timestamps | `#525D6D` | `#94A3B8` |

### 2.3 Semantic Status Colors (WCAG AA Pairs)
| Role | Light HEX (`Text` / `Bg`) | Dark HEX (`Text` / `Bg`) | Usage |
| :--- | :--- | :--- | :--- |
| **Success (`--success-*`)** | `#047857` / `#D1FAE5` | `#34D399` / `#052E16` | Verified Skills, Strong Scores (>=80), Offer Stage |
| **Warning (`--warning-*`)** | `#B45309` / `#FEF3C7` | `#FBBF24` / `#451A03` | Provisional Readiness, `Not evaluated` Status, Moderate Scores |
| **Danger (`--danger-*`)** | `#B91C1C` / `#FEE2E2` | `#F87171` / `#450A0A` | Critical Mandatory Gaps, Errors, Account Deletion |
| **Info (`--info-*`)** | `#0369A1` / `#E0F2FE` | `#38BDF8` / `#0C4A6E` | Resume Extracted, Timed Assessment Tips |

---

## 3. Typography, Spacing, Radius & Elevation

### 3.1 Typography System
Loaded in [index.html](../frontend/index.html) and registered in [tailwind.config.js](../frontend/tailwind.config.js):
- **Primary Sans (`--font-sans`):** `'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- **Editorial Serif (`--font-serif`):** `'Lora', Georgia, serif`
- **Monospace (`--font-mono`):** `'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace` (`tabular-nums` on all scores, weights, timers, and numbered indices)

| Token / Level | Desktop Size / Line Height | Weight | Usage |
| :--- | :--- | :---: | :--- |
| `Hero Display` | `48px–60px` (`3rem`–`3.75rem`) / `1.06` | `600` | Public hero `<h1>` (`tracking-[-0.035em]`) |
| `Section Heading` | `30px–36px` (`1.875rem`–`2.25rem`) / `1.15` | `600` | Landing `<h2>` section anchors (`tracking-[-0.025em]`) |
| `App Page H1` | `24px / 32px` (`1.5rem`) | `600` | Authenticated module titles |
| `Card / Row H3` | `16px–20px` (`1rem`–`1.25rem`) | `500–600` | Workflow stages, module headings, guardrail titles |
| `Body` | `14px–16px` (`0.875rem`–`1rem`) / `1.5–1.6` | `400` | Descriptions (`max-w` <= `65ch` for long prose, unitless line height) |
| `Mono / Caption` | `12px` (`0.75rem`) | `400–500` | Step numbers (`01`–`04`), rubric scales (`0–10`), weight percentages |

**UI/UX Pro Max Typography Rules:**
- Avoid weights `800–900` on headings and avoid negative letter-spacing on small body/caption text (`<= 14px`).
- Prefer **sentence case** for section labels and headings (`How it works`, `Platform modules`, `Transparency & privacy`) rather than wide-tracked all-caps labels.
- Never clip copy inside fixed-height boxes (`Text Reflow and Spacing`: fluid `height: auto`, readable across zoom levels and narrow mobile viewports).

### 3.2 Spacing & Layout Grid (4px Base Scale)
- **Scale:** `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `48px`, `64px`, `80px`, `96px`.
- **Container Max Widths:** `max-w-6xl` (`1152px`) for editorial landing sections; `max-w-5xl` for centered hero and floating navbar; `max-w-[1360px]` fluid container inside the authenticated workspace.
- **Touch Target Spacing:** Interactive controls meet >= `36px–44px` hit dimensions with >= `8px` spacing (`gap-2` / `gap-3.5`) between adjacent buttons.

### 3.3 Border Radius & Elevation
- **Radius Discipline:** Controls/inputs/buttons `8px–10px` (or `rounded-full` specifically on floating pill navbar & primary hero CTA), cards/inspectors `12px–16px`, nested elements subtract container padding cleanly.
- **Elevation:** Minimal shadows in Light mode (`--shadow-card`); rely primarily on surface color stepping (`--bg-canvas` vs. `--bg-surface`) and 1px hairline borders (`--border-default`) in Dark mode.

---

## 4. Responsive Breakpoints & Application Shell

| Breakpoint | Width | Landing Page Behavior | Authenticated Shell Behavior |
| :--- | :--- | :--- | :--- |
| **Mobile (`base`)** | `360px–767px` | Single-column flow (`px-4`), stacked 4-step workflow & 3x2 capability columns, hamburger overlay menu (`Navbar1`) | Collapsible mobile drawer sidebar, full-width responsive cards |
| **Tablet (`md`)** | `768px–1023px` | 2-column Swiss workflow & spec grids, balanced split headers | Collapsible/adaptive sidebar + 2-column analytics grids |
| **Desktop (`lg` / `xl`)** | `1024px–1920px` | 4-column workflow strip (`lg:grid-cols-4`), 3x2 capability columns (`lg:grid-cols-3`), 12-column standards ledger | Fixed left sidebar (`Sidebar.jsx`, 4 sections + optional Admin section) + sticky `TopNavbar.jsx` |

---

## 5. Component Inventory & External UI Libraries

### 5.1 21st.dev Components (`frontend/src/components/21st/`)
- **[Navbar1.jsx](../frontend/src/components/21st/Navbar1.jsx)** (adapted from `preetsuthar17/navbar-1` `#2046`): Floating pill navigation (`Workflow`, `Platform`, `Standards`, `FAQ`), crisp borderless Light/Dark theme icon toggle, conditional Workspace CTA when authenticated, and Escape-accessible mobile menu overlay.
- **[HeroSectionDark.jsx](../frontend/src/components/21st/HeroSectionDark.jsx)** (adapted from `kinfe123/hero-section-dark` `#19`): Full-width hero with lazy-loaded WebGL `LightRays` backdrop, reduced-motion-safe `RetroGrid`, semantic `<h1>`, and spinning conic border primary CTA.

### 5.2 React Bits (`frontend/src/components/react-bits/` — `MIT + Commons Clause v1.0`)
Verified components present in the codebase (see `REACT_BITS_INTEGRATION.md` and `THIRD_PARTY_NOTICES.md`):
- **`LightRays.jsx`:** WebGL animated volumetric rays on the public hero only (dark `#34D399` emerald rays / light `#0EA5E9` ocean-sky rays), guarded by `prefers-reduced-motion` and WebGL Suspense radial fallback.
- **Workspace Components:** `CountUp.jsx` (calculated score displays), `AnimatedList.jsx`, `SpotlightCard.jsx`, `Aurora.jsx`, `BlurText.jsx`, `RotatingText.jsx`, `GradientText.jsx`, `StarBorder.jsx` (retained cleanly where workspace/common views reference them).

### 5.3 Shared Workspace Primitives (`ui/`, `common/`, `layout/`)
- **Core UI (`ui/`):** `badge.jsx`, `button.jsx`, `card.jsx`, `dialog.jsx`, `dropdown-menu.jsx`, `input.jsx`, `label.jsx`, `skeleton.jsx`.
- **Common Feedback (`common/`):** `PageHeader.jsx`, `ScoreRing.jsx`, `ProgressBar.jsx`, `SkeletonCard.jsx`, `EmptyState.jsx`, `ErrorState.jsx`, `ErrorBoundary.jsx`, `ConfirmDialog.jsx`, `ToastContext.jsx`.
- **Navigation Hierarchy (`navigationConfig.js`):**
  1. **Overview:** `Dashboard` (`/dashboard`), `Career Readiness` (`/readiness`)
  2. **Analyze & Match:** `Resumes & ATS` (`/resumes`), `Skill Gaps` (`/skills`), `Job Matches` (`/jobs`)
  3. **Prepare:** `Mock Interviews` (`/interviews`), `Assessments` (`/assessments`), `Learning Roadmap` (`/roadmap`), `AI Assistant` (`/assistant`)
  4. **Track & Account:** `Application Tracker` (`/applications`), `Profile & Settings` (`/settings`)
  5. **Administration (role-gated):** `Admin Console` (`/admin`), `AI & Platform Metrics` (`/admin/analytics`)

---

## 6. UI/UX Pro Max Implementation & Accessibility Guardrails (WCAG 2.2 AA)

1. **Interactive Semantics:** Every clickable item uses native `<button>` or `<Link>`/`<a>` with `cursor-pointer`, exposed state (`aria-expanded`, `aria-controls`, and `role="region"` on FAQ accordions), and matching accessible names. Never use clickable `<div>` triggers.
2. **Icon Discipline:** Lucide React (`lucide-react`) SVG icons exclusively—never use emoji (`✨`, `🚀`) as UI icons or labels. Pair decorative icons beside visible text with `aria-hidden="true"`; provide `aria-label` on standalone icon controls (like theme switcher and mobile menu trigger).
3. **Keyboard & Focus Visibility:** Every control retains an explicit `:focus-visible` `2px` ring (`--ring` / `--lp-primary`) unobscured by sticky headers (`scroll-mt-20` on section anchors, `Skip to main content` link at top of landing page).
4. **Reduced Motion:** `<MotionConfig reducedMotion="user">` wraps the landing page; CSS keyframes in `HeroSectionDark.jsx` and `globals.css` disable animations/scroll smoothing when `(prefers-reduced-motion: reduce)` matches.
5. **Tailwind v3 Token Safety:** Avoid `/opacity` modifiers on hex-backed CSS custom properties (e.g., use solid `var(--lp-bg)` or separate `opacity-*` classes rather than `bg-[var(--lp-bg)]/80`) so utility output always stays valid.

---

## 7. Public Landing Page Architecture & Authenticated Views

### 7.1 Public Landing Page Section Order ([LandingPage.jsx](../frontend/src/pages/LandingPage.jsx))
Grounded in the **UI/UX Pro Max** `Product Demo + Features` & `Minimalism & Swiss Style` structure (with zero fabricated metrics or testimonials):
1. **Floating Header (`Navbar1`):** Brand mark (`NextOfSkill`), scroll-spy anchor links (`How It Works`, `Modules`, `Who It’s For`, `FAQ`), borderless theme switcher, `Sign in`, `Get Started` / `Workspace`.
2. **Hero (`HeroSectionDark` + `LightRays`):** `"Accelerate your career with verified readiness"`, concise value proposition, spinning-border primary CTA (`Start Career Check` / `Go to Dashboard`), secondary CTA (`See How It Works`).
3. **4-Stage Career Workflow (`#how-it-works`):** Tagline heading `"Analyse. Learn. Prepare. Get Hired."` above a light-contrast 4-column Swiss hairline strip (`01 Analyse`, `02 Learn`, `03 Prepare`, `04 Get Hired`) with direct module links—without mock UI inspector panels or nested widget boxes.
4. **Platform Modules (`#features`):** Six connected engine specifications (`Resume & ATS Analyzer`, `Skill Gap Analyzer`, `Live & Demo Job Finder`, `AI Mock Interviews`, `Timed Assessments`, `Learning Roadmaps & Tracker`) laid out in a 3×2 Swiss hairline grid.
5. **Career Stages (`#about`):** 3-column audience specification (`Students & interns`, `Fresh graduates`, `Working professionals`) showing recommended starting workflows and private-by-default resume handling.
6. **Common Questions (`#faq`):** 12-column editorial split accordion answering readiness scoring honesty, ATS benchmark limits, deterministic/AI division, Live vs. Demo openings, and data deletion controls.
7. **Closing Conversion Band & Footer:** Full-width subtle radial CTA band (`bg-[var(--lp-surface)]`) with pill actions matching the hero, followed by a 4-column navigation footer (`Pages`, `Workspace`, `Preparation`, `Account`) and oversized gradient-faded `NextOfSkill` wordmark silhouette.

### 7.2 Authenticated Workspace Views (Preserved Core Layout)
1. **Auth & Onboarding (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/onboarding`):** Clean Ocean Breeze split/centered auth shell, inline Zod validation, 3-step onboarding.
2. **Dashboard (`/dashboard`) & Career Readiness (`/readiness`):** Readiness summary ring, KPI cards, trend Recharts (`--chart-1..5`), actionable recommendations, matched opportunities preview, recent activity.
3. **Analyze & Match (`/resumes`, `/skills`, `/jobs`):** Drag-and-drop PDF/DOCX upload + 5-pillar ATS diff, provenance-tiered skill gap matrix, and filterable Live vs. Demo job finder.
4. **Prepare (`/interviews`, `/assessments`, `/roadmap`, `/assistant`):** 6-axis mock interview runner, timed MCQ assessment center with explanations, 30/60/90-day learning roadmap, and contextual AI assistant.
5. **Track, Account & Admin (`/applications`, `/settings`, `/notifications`, `/admin/*`):** 7-stage Kanban/list tracker, privacy export/deletion controls, notification center, and audited admin console.
