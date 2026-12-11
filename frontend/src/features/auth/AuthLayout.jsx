import { Suspense, lazy } from 'react';
import { CheckCircle2, Moon, ShieldCheck, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import { useTheme } from '../../hooks/useTheme.js';

const Aurora = lazy(() => import('../../components/react-bits/Aurora.jsx'));

const AUTH_HIGHLIGHTS = [
  'Deterministic 5-pillar resume & ATS compatibility diagnostics',
  'Assessment-verified skill provenance vs. resume-extracted tags',
  'Rubric-evaluated mock interviews & 30/60/90-day learning plans',
  'Distinguished Live JSearch listings & Kanban application tracking',
];

export function AuthLayout({ title, description, children, footer }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid lg:grid-cols-12">
      {/* Left Form Pane */}
      <div className="flex min-h-screen flex-col lg:col-span-6">
        <header className="flex h-16 items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-4 sm:px-8">
          <Link to="/" className="inline-flex items-center rounded-[8px]">
            <img
              src={isDark ? '/nextofskill-logo-dark.png' : '/nextofskill-logo-light.png'}
              alt="NextOfSkill — Your Skills. Your Future."
              className="h-8 w-auto object-contain sm:h-9"
            />
          </Link>

          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/">Back to overview</Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md space-y-5">
            <Card className="shadow-[var(--shadow-card)]">
              <CardHeader className="space-y-1.5">
                <CardTitle className="text-xl font-bold tracking-tight">{title}</CardTitle>
                {description ? <CardDescription>{description}</CardDescription> : null}
              </CardHeader>
              <CardContent>{children}</CardContent>
            </Card>
            {footer ? (
              <div className="text-center text-sm text-[var(--text-secondary)]">{footer}</div>
            ) : null}
          </div>
        </main>
      </div>

      {/* Right Decorative Brand Showcase (Desktop Only) */}
      <aside
        aria-label="NextOfSkill overview"
        className="relative hidden overflow-hidden border-l border-[#27272A] bg-[#09090B] p-10 text-[#FAFAFA] lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:p-14"
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <Suspense
            fallback={
              <div
                className="h-full w-full"
                style={{
                  background:
                    'radial-gradient(ellipse 80% 60% at 35% 15%, rgba(16, 185, 129, 0.25), transparent 70%)',
                }}
              />
            }
          >
            <Aurora
              colorStops={['#22C55E', '#10B981', '#0EA5E9']}
              lightMode={false}
              opacity={0.38}
              amplitude={0.75}
              mouseInteraction={false}
            />
          </Suspense>
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <Badge className="border-[#334155] bg-[#0F172A]/90 text-[#34D399]">
            Career Readiness Ecosystem
          </Badge>
          <span className="font-mono text-xs text-[#94A3B8]">ATS · Skills · Interviews · Jobs</span>
        </div>

        <div className="relative z-10 my-auto max-w-lg space-y-6 py-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#34D399]">
              Analyse. Learn. Prepare. Get Hired.
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white xl:text-4xl">
              Evidence-based career preparation in one workspace.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#D4D4D8]">
              Move from scattered spreadsheets and guesswork to structured skill verification,
              realistic mock interviews, and transparent Career Readiness tracking.
            </p>
          </div>

          <ul className="space-y-3 rounded-[14px] border border-[#27272A] bg-[#18181B]/85 p-5 text-sm">
            {AUTH_HIGHLIGHTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-[#E4E4E7]">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-[#94A3B8]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
          <span>
            Private MinIO storage for uploaded resumes. Unevaluated readiness pillars remain marked
            &ldquo;Not Evaluated&rdquo;.
          </span>
        </div>
      </aside>
    </div>
  );
}
