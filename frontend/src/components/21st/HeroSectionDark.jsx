import { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown } from 'lucide-react';
import { cn } from '../../lib/utils.js';
import RotatingText from '../react-bits/RotatingText.jsx';

const LightRays = lazy(() => import('../react-bits/LightRays.jsx'));

const TARGET_ROLES = [
  'Software Developers',
  'Full Stack Engineers',
  'Data Analysts',
  'AI & ML Engineers',
  'Cloud Engineers',
];

const HERO_ANCHORS = [
  { step: '01', label: 'Resume & ATS Audit', href: '#how-it-works' },
  { step: '02', label: 'Skill Gap Matrix', href: '#features' },
  { step: '03', label: 'Quizzes & Interviews', href: '#features' },
  { step: '04', label: 'Jobs & Career Roadmap', href: '#how-it-works' },
];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lp-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--lp-bg)]';

/**
 * Perspective retro grid backdrop adapted from 21st.dev `kinfe123/hero-section-dark` (#19),
 * driven by explicit `--lp-grid-line` theme tokens and reduced-motion safe CSS animation.
 */
function RetroGrid({ angle = 65, cellSize = 56, opacity = 0.45 }) {
  const gridStyles = {
    '--grid-angle': `${angle}deg`,
    '--cell-size': `${cellSize}px`,
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden [perspective:220px]"
      style={{ ...gridStyles, opacity }}
      aria-hidden="true"
    >
      <style>{`
        @keyframes lpRetroGridScroll {
          0% { transform: translateY(-50%); }
          100% { transform: translateY(0); }
        }
        .lp-retro-grid-track {
          animation: lpRetroGridScroll 18s linear infinite;
          background-image:
            linear-gradient(to right, var(--lp-grid-line) 1px, transparent 0),
            linear-gradient(to bottom, var(--lp-grid-line) 1px, transparent 0);
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-retro-grid-track {
            animation: none;
          }
        }
      `}</style>
      <div className="absolute inset-0 [transform:rotateX(var(--grid-angle))]">
        <div className="lp-retro-grid-track h-[300vh] w-[600vw] -ml-[200%] origin-[100%_0_0] [background-repeat:repeat] [background-size:var(--cell-size)_var(--cell-size)]" />
      </div>
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(to top, var(--lp-bg) 4%, transparent 55%, var(--lp-bg) 100%)',
        }}
      />
    </div>
  );
}

/**
 * Centered SaaS hero adapted from 21st.dev component #19 (`kinfe123/hero-section-dark`),
 * with semantic H1 markup, explicit `--lp-*` light/dark tokens, and conic CTA border.
 */
export function HeroSectionDark({
  isDark = false,
  headlineLead,
  headlineAccent,
  description,
  primaryCtaText,
  primaryCtaTo,
  secondaryCtaText,
  secondaryCtaHref = '#how-it-works',
  gridOptions,
  className,
}) {
  return (
    <section
      className={cn(
        'relative flex min-h-[calc(100svh-4.625rem)] flex-col justify-between overflow-hidden',
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        <Suspense
          fallback={
            <div
              className="h-full w-full"
              style={{
                background:
                  'radial-gradient(ellipse 55% 75% at 50% -10%, var(--lp-hero-glow), transparent)',
              }}
            />
          }
        >
          <LightRays
            raysOrigin="top-center"
            raysColor={isDark ? '#34D399' : '#0EA5E9'}
            lightMode={!isDark}
            raysSpeed={0.95}
            lightSpread={1.08}
            rayLength={3.1}
            rayDensity={1.45}
            glow={0.82}
            haze={0.3}
            pulsating
            followMouse
            mouseInfluence={0.14}
            opacity={isDark ? 0.92 : 0.48}
          />
        </Suspense>
      </div>
      <RetroGrid {...gridOptions} opacity={isDark ? 0.48 : 0.34} />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <h1 className="text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-[var(--lp-ink)] sm:text-6xl lg:text-[4.25rem]">
            {headlineLead} <span className="text-[var(--lp-primary-ink)]">{headlineAccent}</span>
          </h1>

          <p className="mx-auto max-w-2xl text-base leading-relaxed text-[var(--lp-body)] sm:text-lg">
            {description}
          </p>

          <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm text-[var(--lp-muted)]">
            <span>Built for aspiring</span>
            <RotatingText
              texts={TARGET_ROLES}
              splitBy="words"
              rotationInterval={2400}
              pauseOnHover
              mainClassName="inline-flex font-semibold text-[var(--lp-primary-ink)]"
            />
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            {/* Spinning Border Primary CTA adapted from 21st.dev #19 */}
            <span className="relative inline-flex overflow-hidden rounded-full p-[1.5px]">
              <span
                className="motion-safe:animate-[spin_3s_linear_infinite] absolute inset-[-1000%] bg-[conic-gradient(from_90deg_at_50%_50%,#A7F3D0_0%,#10B981_50%,#A7F3D0_100%)]"
                aria-hidden="true"
              />
              <Link
                to={primaryCtaTo}
                className={cn(
                  'relative inline-flex h-12 items-center justify-center rounded-full bg-[var(--lp-primary)] px-7 text-sm font-semibold text-[var(--lp-primary-fg)] transition-opacity duration-150 hover:opacity-95',
                  FOCUS_RING
                )}
              >
                {primaryCtaText}
              </Link>
            </span>

            {secondaryCtaText ? (
              <a
                href={secondaryCtaHref}
                className={cn(
                  'inline-flex h-12 items-center justify-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface)] px-7 text-sm font-semibold text-[var(--lp-ink)] transition-colors duration-150 hover:bg-[var(--lp-subtle)]',
                  FOCUS_RING
                )}
              >
                {secondaryCtaText}
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {/* Bottom Viewport Hairline Navigation Anchor */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6 sm:pb-7">
        <div className="flex flex-col justify-between gap-4 border-t border-[var(--lp-border)] pt-5 lg:flex-row lg:items-center">
          <div className="grid flex-1 grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-4">
            {HERO_ANCHORS.map((item) => (
              <a
                key={item.step}
                href={item.href}
                className={cn(
                  'group inline-flex items-baseline gap-2 rounded-[4px] py-0.5 text-xs text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]',
                  FOCUS_RING
                )}
              >
                <span className="font-mono text-[11px] tabular-nums text-[var(--lp-primary-ink)]">
                  {item.step}
                </span>
                <span className="font-medium">{item.label}</span>
              </a>
            ))}
          </div>

          <a
            href={secondaryCtaHref}
            className={cn(
              'hidden shrink-0 items-center gap-1.5 rounded-[4px] py-0.5 text-xs font-medium text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)] lg:inline-flex',
              FOCUS_RING
            )}
          >
            <span>Scroll to workflow</span>
            <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

export default HeroSectionDark;
