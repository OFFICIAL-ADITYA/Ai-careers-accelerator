# React Bits Integration Reference — NextOfSkill

**Source Repository:** https://github.com/DavidHDev/react-bits  
**Official Catalogue:** https://reactbits.dev/get-started/index  
**Selected Variant Across All Components:** `src/tailwind/` (JavaScript JSX + Tailwind CSS)  
**License:** `MIT + Commons Clause License Condition v1.0` — Copyright (c) 2026 David Haz (see `THIRD_PARTY_NOTICES.md`).

---

## Dependency Compatibility Verification

Inspection of `frontend/package.json` confirmed `framer-motion` (`^15.0.2`), `lucide-react` (`^1.89.0`), `tailwindcss` (`^4.3.5`), and `react` (`^19.3.1`) are already installed. Verification confirmed `framer-motion` exports `motion`, `MotionConfig`, `AnimatePresence`, `animate`, `cubicBezier`, and `useInView` cleanly, allowing Motion-based React Bits components (`BlurText`, `RotatingText`, `CountUp`) to run with **zero duplicate animation libraries** (avoiding installing `motion`, `gsap`, `ogl`, or `@hugeicons/react`).

---

## Integrated React Bits Component Matrix

| Component | Official Source Path | Dependencies Used | Customizations Applied | Target Pages / Modules | Accessibility & Perf Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BlurText** | `src/tailwind/TextAnimations/BlurText/BlurText.jsx` | `framer-motion` | Mapped `'motion/react'` import to `'framer-motion'` | Landing Hero headline, AI Assistant initial welcome greeting | Respects `MotionConfig reducedMotion="user"` and `prefers-reduced-motion`; zero scroll blocking |
| **RotatingText** | `src/tailwind/TextAnimations/RotatingText/RotatingText.jsx` | `framer-motion` | Mapped `'motion/react'` import to `'framer-motion'` | Landing Hero dynamic role switcher (`Software Developer`, `Data Analyst`, `AI Engineer`, etc.) | Includes `aria-hidden` animated spans or clean live readability; pauses on hover if enabled; respects `useReducedMotion()` |
| **GradientText** | `src/tailwind/TextAnimations/GradientText/GradientText.jsx` | None (pure React + CSS) | None beyond Tailwind v4 integration | Landing Hero highlighted AI phrase (`Supercharged by AI`) | Pauses RAF via `IntersectionObserver` off-screen & `prefers-reduced-motion` |
| **CountUp** | `src/tailwind/TextAnimations/CountUp/CountUp.jsx` | `framer-motion` | Mapped `'motion/react'` import to `'framer-motion'` | Dashboard KPI metrics, ScoreRing (`ATS`, `CRS`), Assessment score readout | Renders accessible `sr-only` final text immediately; skips animation for `Not Evaluated` states |
| **SpotlightCard** | `src/tailwind/Components/SpotlightCard/SpotlightCard.jsx` | None (pure React + CSS radial spotlight) | Exposed auto light/dark theme alignment via `useTheme()` | Landing Bento feature showcase, selective Dashboard primary command card | Uses pointer events only when visible (`IntersectionObserver`), disabled under `prefers-reduced-motion` |
| **StarBorder** | `src/tailwind/Animations/StarBorder/StarBorder.jsx` | None (pure React + 2D Canvas) | Styled defaults mapped to `--primary` Indigo palette | Landing Hero CTA (`"Start Your Career Journey"`), Final CTA | Native `<Link>`/`<button>` semantics + `:focus-visible` ring preserved |
| **Aurora** | `src/tailwind/Backgrounds/Aurora/Aurora.jsx` | None (native WebGL2 shader) | Added WebGL2 support check + `prefers-reduced-motion` static radial fallback; lazy-loaded on public pages | Public Landing Hero background, Auth split-screen decorative visual panel | Strictly excluded from authenticated workspace pages; zero crash in software/headless/jsdom environments |
| **AnimatedList** | `src/tailwind/Components/AnimatedList/AnimatedList.jsx` | `lucide-react` | Replaced `@hugeicons/react` demo defaults with `lucide-react`; mapped light/dark surface variables | Skill Gap recommendations list, Jobs listing selection rail | Full `role="listbox"`, `aria-activedescendant`, ArrowUp/ArrowDown/Enter keyboard nav, reduced-motion snap |

---

## Motion Engineering Guardrails
1. **No Heavy WebGL Inside Authenticated Workbench:** `Aurora` runs solely inside public `LandingPage` and desktop decorative half of `AuthLayout`, lazy-loaded behind `React.Suspense` with a CSS gradient fallback.
2. **Reduced Motion Everywhere:** Wrapped in `<MotionConfig reducedMotion="user">` and checked in `window.matchMedia('(prefers-reduced-motion: reduce)')` hooks across all 8 components.
3. **Never Delay Reading or Form Submission:** Mock interview prompts and active assessment questions render immediately without blur/typing delays.
