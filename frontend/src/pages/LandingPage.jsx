import {
  ArrowRight,
  Compass,
  FileSearch,
  Gauge,
  MessageSquareCode,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/badge.jsx';
import { Button } from '../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card.jsx';
import { selectIsAuthenticated } from '../features/auth/authSlice.js';
import { useTheme } from '../hooks/useTheme.js';

const JOURNEY_STEPS = [
  'Analyze',
  'Identify Gaps',
  'Learn',
  'Assess',
  'Practice Interviews',
  'Apply',
  'Improve',
];

const FEATURE_PILLARS = [
  {
    icon: FileSearch,
    title: 'Explainable ATS Diagnostics',
    description:
      'Deterministic 0–100 resume scoring across keywords, skills, parseability, experience, and completeness.',
  },
  {
    icon: Target,
    title: 'Skill Provenance & Gap Analysis',
    description:
      'Separates self-reported, resume-extracted, and assessment-verified skills against target role blueprints.',
  },
  {
    icon: MessageSquareCode,
    title: 'Rubric-Driven Mock Interviews',
    description:
      'Structured 6-dimension evaluation for technical, behavioral, and resume-based practice sessions.',
  },
  {
    icon: Compass,
    title: '30/60/90 Learning Roadmaps',
    description:
      'Weekly milestones and practical project briefs adapted to your skill gaps and weekly study hours.',
  },
];

export function LandingPage() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-1.5 px-3 sm:gap-2 sm:px-6">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-1.5 font-semibold tracking-tight sm:gap-2"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--primary)] text-white sm:h-8 sm:w-8">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="truncate text-xs sm:text-base">CareerPilot AI</span>
          </Link>

          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-8 w-8 sm:h-9 sm:w-9"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>

            {isAuthenticated ? (
              <Button asChild size="sm" className="px-2.5 text-xs sm:px-3 sm:text-sm">
                <Link to="/dashboard">
                  Dashboard
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="px-2 text-xs sm:px-3 sm:text-sm"
                >
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm" className="px-2 text-xs sm:px-3 sm:text-sm">
                  <Link to="/register">Get started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <section className="mx-auto max-w-3xl text-center">
          <Badge variant="accent" className="mb-4">
            <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
            Career Readiness Ecosystem
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Analyse. Learn. Prepare. Get Hired.
          </h1>
          <p className="mt-4 text-base text-[var(--text-secondary)] sm:text-lg">
            CareerPilot AI connects resume ATS scoring, role skill-gap mapping, verified
            assessments, mock interviews, and application tracking into one measurable preparation
            workflow.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <Button asChild size="lg">
                <Link to="/dashboard">
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link to="/register">
                    Start Career Check
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/login">Sign in to Workspace</Link>
                </Button>
              </>
            )}
          </div>
        </section>

        <section aria-label="Core career workflow" className="mt-12">
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            {JOURNEY_STEPS.map((step, index) => (
              <div key={step} className="flex items-center gap-2 text-xs font-medium sm:text-sm">
                <span className="rounded-[6px] bg-[var(--accent-soft)] px-2.5 py-1 text-[var(--primary-text)]">
                  {index + 1}. {step}
                </span>
                {index < JOURNEY_STEPS.length - 1 ? (
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Platform capabilities" className="mt-12 grid gap-5 sm:grid-cols-2">
          {FEATURE_PILLARS.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title}>
                <CardHeader>
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--accent-soft)] text-[var(--primary)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-base">{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </section>

        <section aria-label="Methodology and transparency" className="mt-10">
          <Card>
            <CardContent className="flex items-start gap-3 p-5 sm:p-6">
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <div className="space-y-1 text-sm text-[var(--text-secondary)]">
                <p className="font-medium text-[var(--text-primary)]">
                  Transparent Scoring & Zero Fabricated Credentials
                </p>
                <p>
                  ATS and Career Readiness scores measure preparation using deterministic weights
                  and clearly label unevaluated pillars as &ldquo;Not Evaluated&rdquo;. They are
                  preparation benchmarks, not employer guarantees.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

export default LandingPage;
