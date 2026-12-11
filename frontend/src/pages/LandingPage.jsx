import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  Briefcase,
  ClipboardCheck,
  FileSearch,
  Lock,
  MessageSquareCode,
  Plus,
  Route,
  Target,
} from 'lucide-react';
import { HeroSectionDark } from '../components/21st/HeroSectionDark.jsx';
import { Navbar1 } from '../components/21st/Navbar1.jsx';
import { WaveDivider3D } from '../components/animations/WaveDivider3D.jsx';
import { selectIsAuthenticated } from '../features/auth/authSlice.js';
import { useTheme } from '../hooks/useTheme.js';
import { cn } from '../lib/utils.js';

const EASE = [0.22, 1, 0.36, 1];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lp-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--lp-bg)]';

const NAV_ITEMS = [
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#features', label: 'Modules' },
  { href: '#about', label: 'Who It’s For' },
  { href: '#faq', label: 'FAQ' },
];

const WORKFLOW_STAGES = [
  {
    id: 'analyse',
    step: '01',
    phase: 'Analyse',
    title: 'Scan your resume across five ATS pillars',
    summary:
      'Upload a PDF or DOCX resume to parse sections cleanly, spot weak bullet points, and audit keywords, skills, formatting, experience, and completeness.',
    moduleLabel: 'Open Resume Analyzer',
    modulePath: '/resumes',
  },
  {
    id: 'learn',
    step: '02',
    phase: 'Learn',
    title: 'Prioritize role gaps and build a study plan',
    summary:
      'Separate resume-listed keywords from verified capability, rank mandatory missing skills first, and generate a 30-, 60-, or 90-day learning schedule.',
    moduleLabel: 'Open Skill Gap & Roadmap',
    modulePath: '/skills',
  },
  {
    id: 'prepare',
    step: '03',
    phase: 'Prepare',
    title: 'Verify knowledge and rehearse interviews',
    summary:
      'Take timed technical and aptitude quizzes with answer explanations, then practice role-aware or HR interviews graded across six structured criteria.',
    moduleLabel: 'Open Interview Practice',
    modulePath: '/interviews',
  },
  {
    id: 'apply',
    step: '04',
    phase: 'Get Hired',
    title: 'Match live openings and track applications',
    summary:
      'Compare compatible Live and Demo jobs with missing-skill previews, monitor Career Readiness, and manage applications from Saved through Offer.',
    moduleLabel: 'Open Opportunity Finder',
    modulePath: '/jobs',
  },
];

const MODULES_SPEC = [
  {
    id: 'ats',
    icon: FileSearch,
    title: 'Resume & ATS Analyzer',
    detail:
      '5-pillar deterministic compatibility checks, section detection, and side-by-side version comparisons for PDF and DOCX files.',
  },
  {
    id: 'skills',
    icon: Target,
    title: 'Skill Gap Analyzer',
    detail:
      'Separate self-reported keywords from assessment-verified proficiency and rank mandatory vs. optional gaps by target role.',
  },
  {
    id: 'jobs',
    icon: Briefcase,
    title: 'Live & Demo Job Finder',
    detail:
      'Compatibility-ranked openings showing exact missing skills per listing, with Live JSearch feeds distinguished from Demo roles.',
  },
  {
    id: 'interviews',
    icon: MessageSquareCode,
    title: 'AI Mock Interviews',
    detail:
      'Technical, HR, behavioral, and resume-aware interview sessions scored across six written criteria with actionable improvements.',
  },
  {
    id: 'assessments',
    icon: ClipboardCheck,
    title: 'Timed Assessments',
    detail:
      'Topic-focused MCQs and reasoning quizzes with post-submit answer explanations that feed weak topics back into your roadmap.',
  },
  {
    id: 'roadmap',
    icon: Route,
    title: 'Learning Roadmaps & Tracker',
    detail:
      '30-, 60-, and 90-day milestone study schedules paired with a 7-stage application board from Saved through Offer.',
  },
];

const CAREER_STAGES = [
  {
    step: '01',
    audience: 'Students & interns',
    title: 'Turn projects into internship proof',
    summary:
      'Convert coursework and side projects into ATS-readable bullets, verify fundamentals through timed quizzes, and filter open internships by role fit.',
    startHint: 'Best start: Resume scan + Skill gaps',
  },
  {
    step: '02',
    audience: 'Fresh graduates',
    title: 'Close role gaps before you apply',
    summary:
      'Compare your current profile against entry-level job requirements, follow a 30- or 60-day study schedule, and rehearse technical and HR interviews.',
    startHint: 'Best start: Skill gaps + Mock interviews',
  },
  {
    step: '03',
    audience: 'Working professionals',
    title: 'Switch roles with targeted prep',
    summary:
      'Benchmark transferable experience against Backend, Full Stack, Data, or Cloud roles, tailor resumes honestly, and manage active applications in one place.',
    startHint: 'Best start: Role audit + 90-day roadmap',
  },
];

const FAQ_LIST = [
  {
    q: 'How is the Career Readiness Score calculated?',
    a: 'Five components combine into one score: Skill Compatibility (30%), Resume ATS (25%), Assessments (20%), Mock Interviews (15%), and Portfolio (10%). Unfinished modules stay marked "Not evaluated" rather than defaulting to zero, and the overall index stays labeled Provisional until all pillars are complete.',
  },
  {
    q: 'Is the ATS score an official score used by employers?',
    a: 'No. Every ATS report is an explainable benchmark built across five structural and keyword pillars—meant to surface missing role terms and weak bullets, never presented as a guaranteed recruiter outcome.',
  },
  {
    q: 'What does AI handle versus deterministic scoring?',
    a: 'Weighted calculations, skill normalization, quiz grading, and rubric totals run in deterministic code so scores remain reproducible. Generative AI handles bullet suggestions, contextual interview prompts, feedback, and study roadmap guidance.',
  },
  {
    q: 'How are live jobs distinguished from practice openings?',
    a: 'Real openings synced from authorized feeds carry a Live badge and link directly to the external application page, while bundled sample roles remain visibly labeled Demo.',
  },
  {
    q: 'Can I export or permanently delete my resumes and account?',
    a: 'Yes. Uploaded resumes are stored privately under your account, personal headers are stripped before AI coaching requests, and Settings includes one-click JSON export and permanent account deletion.',
  },
];

const FOOTER_LINK_GROUPS = [
  {
    title: 'Pages',
    links: [
      { label: 'How It Works', href: '#how-it-works' },
      { label: 'Modules', href: '#features' },
      { label: 'Who It’s For', href: '#about' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
  {
    title: 'Workspace',
    links: [
      { label: 'Resume & ATS', to: '/resumes' },
      { label: 'Skill Gaps', to: '/skills' },
      { label: 'Job Finder', to: '/jobs' },
      { label: 'Readiness', to: '/readiness' },
    ],
  },
  {
    title: 'Preparation',
    links: [
      { label: 'Mock Interviews', to: '/interviews' },
      { label: 'Assessments', to: '/assessments' },
      { label: 'Learning Roadmap', to: '/roadmap' },
      { label: 'AI Assistant', to: '/assistant' },
    ],
  },
];

const WORKFLOW_LIGHT_VARS = {
  '--lp-bg': '#FFFFFF',
  '--lp-surface': '#FFFFFF',
  '--lp-border': '#E2E8F0',
  '--lp-ink': '#0F172A',
  '--lp-body': '#334155',
  '--lp-muted': '#475569',
  '--lp-primary': '#047857',
  '--lp-primary-ink': '#047857',
};

/**
 * Clean 4-column Swiss workflow aligned with "Analyse. Learn. Prepare. Get Hired."
 */
function CareerJourneySection({ isAuthenticated }) {
  return (
    <section
      id="how-it-works"
      aria-label="Career development workflow"
      style={WORKFLOW_LIGHT_VARS}
      className="scroll-mt-24 border-t border-[var(--lp-border)] bg-[var(--lp-surface)] pb-8 pt-20 sm:pb-10 sm:pt-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="border-b border-[var(--lp-border)] pb-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[var(--lp-primary-ink)]">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[var(--lp-ink)] sm:text-4xl">
              Analyse. Learn. Prepare. Get Hired.
            </h2>
          </div>
        </div>

        <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STAGES.map((stage) => (
            <li
              key={stage.id}
              className="flex flex-col justify-between border-t border-[var(--lp-border)] pt-5"
            >
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-medium tabular-nums text-[var(--lp-primary-ink)]">
                    {stage.step}
                  </span>
                  <span className="text-xs font-medium text-[var(--lp-muted)]">{stage.phase}</span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-[var(--lp-ink)]">{stage.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--lp-body)]">
                  {stage.summary}
                </p>
              </div>

              <div className="mt-5">
                <Link
                  to={isAuthenticated ? stage.modulePath : '/register'}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-[6px] py-1 text-xs font-medium text-[var(--lp-primary-ink)] hover:underline',
                    FOCUS_RING
                  )}
                >
                  {stage.moduleLabel}
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-12 border-t border-[var(--lp-border)] pt-5 text-xs leading-relaxed text-[var(--lp-muted)]">
          Uploading a revised resume or passing an assessment recalculates Career Readiness
          automatically while keeping earlier verified proof intact.
        </p>
      </div>
    </section>
  );
}

/**
 * Clean Swiss 3x2 feature index covering NextOfSkill's six connected modules.
 */
function PlatformShowcaseSection({ isAuthenticated }) {
  return (
    <section
      id="features"
      aria-label="Platform capabilities"
      className="scroll-mt-24 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--lp-border)] pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[var(--lp-primary-ink)]">Platform modules</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[var(--lp-ink)] sm:text-4xl">
              Six connected engines, one shared skill record
            </h2>
          </div>
          <Link
            to={isAuthenticated ? '/dashboard' : '/register'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[8px] px-1 py-1 text-sm font-medium text-[var(--lp-primary-ink)] hover:underline',
              FOCUS_RING
            )}
          >
            {isAuthenticated ? 'Open workspace' : 'Start your assessment'}
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        {/* Swiss 3x2 Hairline Feature Specification Grid */}
        <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES_SPEC.map((mod) => {
            const Icon = mod.icon;
            return (
              <div key={mod.id} className="border-t border-[var(--lp-border)] pt-5">
                <div className="flex items-center gap-2.5">
                  <Icon
                    className="h-4.5 w-4.5 shrink-0 text-[var(--lp-primary-ink)]"
                    strokeWidth={1.65}
                    aria-hidden="true"
                  />
                  <h3 className="text-base font-semibold text-[var(--lp-ink)]">{mod.title}</h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--lp-body)]">{mod.detail}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Career stages & target audiences section replacing internal technical guardrails.
 */
function AudienceSection({ isAuthenticated }) {
  return (
    <section
      id="about"
      aria-label="Who NextOfSkill is built for"
      className="scroll-mt-24 border-y border-[var(--lp-border)] bg-[var(--lp-surface)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 border-b border-[var(--lp-border)] pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[var(--lp-primary-ink)]">Who it’s for</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[var(--lp-ink)] sm:text-4xl">
              Practical guidance from first internship to next role
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[var(--lp-body)]">
            Every workspace tool adapts to your experience level, target role, and weekly study
            schedule.
          </p>
        </div>

        <ol className="mt-12 grid gap-x-8 gap-y-10 md:grid-cols-3">
          {CAREER_STAGES.map((item) => (
            <li
              key={item.step}
              className="flex flex-col justify-between border-t border-[var(--lp-border)] pt-5"
            >
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-medium tabular-nums text-[var(--lp-primary-ink)]">
                    {item.step}
                  </span>
                  <span className="text-xs font-medium text-[var(--lp-muted)]">
                    {item.audience}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-[var(--lp-ink)]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--lp-body)]">
                  {item.summary}
                </p>
              </div>
              <p className="mt-5 text-xs font-medium text-[var(--lp-muted)]">{item.startHint}</p>
            </li>
          ))}
        </ol>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[var(--lp-border)] pt-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-xs text-[var(--lp-muted)]">
            <Lock className="h-4 w-4 shrink-0 text-[var(--lp-ok)]" strokeWidth={1.6} aria-hidden="true" />
            <span>
              Your uploaded resumes remain private by default—export or permanently delete your
              data anytime.
            </span>
          </div>

          <Link
            to={isAuthenticated ? '/dashboard' : '/register'}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-[6px] py-1 text-xs font-medium text-[var(--lp-primary-ink)] hover:underline',
              FOCUS_RING
            )}
          >
            {isAuthenticated ? 'Continue in workspace' : 'Choose your career track'}
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * 12-column editorial FAQ split aligned to page grid with accessible accordion rows.
 */
function FaqSection({ isAuthenticated }) {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section
      id="faq"
      aria-label="Frequently asked questions"
      className="scroll-mt-24 py-20 sm:py-24"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-5">
          <p className="text-sm font-medium text-[var(--lp-primary-ink)]">Questions &amp; answers</p>
          <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--lp-ink)] sm:text-4xl">
            Common questions
          </h2>
          <p className="max-w-sm text-sm leading-relaxed text-[var(--lp-body)]">
            Clear details on how readiness scores work, what AI coaching covers, and how your
            uploaded documents are protected.
          </p>
          <div className="pt-2">
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] py-1 text-xs font-medium text-[var(--lp-primary-ink)] hover:underline',
                FOCUS_RING
              )}
            >
              {isAuthenticated ? 'Open your workspace' : 'Start your career audit'}
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="divide-y divide-[var(--lp-border)] border-y border-[var(--lp-border)] lg:col-span-7">
          {FAQ_LIST.map((item, idx) => {
            const isOpen = openIdx === idx;
            const triggerId = `faq-btn-${idx}`;
            const panelId = `faq-content-${idx}`;
            return (
              <div key={item.q}>
                <h3>
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                    className={cn(
                      'group flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 py-5 text-left transition-colors duration-150',
                      FOCUS_RING
                    )}
                  >
                    <span className="flex items-baseline gap-4 pr-2">
                      <span className="w-5 shrink-0 font-mono text-xs tabular-nums text-[var(--lp-muted)]">
                        0{idx + 1}
                      </span>
                      <span
                        className={cn(
                          'text-sm font-semibold transition-colors duration-150 sm:text-[15px]',
                          isOpen
                            ? 'text-[var(--lp-primary-ink)]'
                            : 'text-[var(--lp-ink)] group-hover:text-[var(--lp-primary-ink)]'
                        )}
                      >
                        {item.q}
                      </span>
                    </span>
                    <Plus
                      className={cn(
                        'h-4 w-4 shrink-0 transition-transform duration-200',
                        isOpen
                          ? 'rotate-45 text-[var(--lp-primary-ink)]'
                          : 'text-[var(--lp-muted)] group-hover:text-[var(--lp-ink)]'
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={triggerId}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <p className="pb-5 pl-9 pr-8 text-sm leading-relaxed text-[var(--lp-body)]">
                        {item.a}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * NextOfSkill landing page integrating 21st.dev `Navbar1` (#2046) and `HeroSectionDark` (#19)
 * with connected workflow, asymmetric bento capabilities, engineering guardrails, and FAQ.
 */
export function LandingPage() {
  const { isDark, toggleTheme } = useTheme();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  const primaryHref = isAuthenticated ? '/dashboard' : '/register';

  const themeVars = isDark
    ? {
        '--lp-bg': '#0F172A',
        '--lp-surface': '#1E293B',
        '--lp-surface-blur': 'rgba(30, 41, 59, 0.92)',
        '--lp-subtle': '#2D3748',
        '--lp-border': '#334155',
        '--lp-grid-line': '#1E3A5F',
        '--lp-hero-glow': 'rgba(52, 211, 153, 0.2)',
        '--lp-ink': '#E2E8F0',
        '--lp-body': '#CBD5E1',
        '--lp-muted': '#94A3B8',
        '--lp-primary': '#34D399',
        '--lp-primary-fg': '#0F172A',
        '--lp-primary-ink': '#34D399',
        '--lp-primary-soft': 'rgba(52, 211, 153, 0.16)',
        '--lp-ok': '#34D399',
        '--lp-ok-soft': 'rgba(52, 211, 153, 0.14)',
        '--lp-warn': '#FBBF24',
        '--lp-warn-soft': 'rgba(251, 191, 36, 0.14)',
      }
    : {
        '--lp-bg': '#F0F8FF',
        '--lp-surface': '#FFFFFF',
        '--lp-surface-blur': 'rgba(255, 255, 255, 0.92)',
        '--lp-subtle': '#E0F2FE',
        '--lp-border': '#E2E8F0',
        '--lp-grid-line': '#BAE6FD',
        '--lp-hero-glow': 'rgba(34, 197, 94, 0.16)',
        '--lp-ink': '#1F2937',
        '--lp-body': '#374151',
        '--lp-muted': '#4B5563',
        '--lp-primary': '#047857',
        '--lp-primary-fg': '#FFFFFF',
        '--lp-primary-ink': '#047857',
        '--lp-primary-soft': '#D1FAE5',
        '--lp-ok': '#047857',
        '--lp-ok-soft': '#D1FAE5',
        '--lp-warn': '#B45309',
        '--lp-warn-soft': '#FEF3C7',
      };

  return (
    <MotionConfig reducedMotion="user">
      <div
        style={themeVars}
        className="min-h-screen bg-[var(--lp-bg)] text-[var(--lp-ink)] antialiased"
      >
        <a
          href="#main-content"
          className={cn(
            'sr-only rounded-[8px] bg-[var(--lp-primary)] px-4 py-2 text-sm font-medium text-[var(--lp-primary-fg)] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50',
            FOCUS_RING
          )}
        >
          Skip to main content
        </a>

        <Navbar1
          navItems={NAV_ITEMS}
          isDark={isDark}
          toggleTheme={toggleTheme}
          isAuthenticated={isAuthenticated}
        />

        <main id="main-content" tabIndex={-1}>
          <HeroSectionDark
            isDark={isDark}
            headlineLead="Accelerate your career with"
            headlineAccent="verified readiness"
            description="Pinpoint ATS and skill gaps, validate your strengths through timed assessments, master interviews with structured feedback, and apply to matched opportunities from one unified workspace."
            primaryCtaText={isAuthenticated ? 'Go to Dashboard' : 'Start Career Check'}
            primaryCtaTo={primaryHref}
            secondaryCtaText="See How It Works"
            secondaryCtaHref="#how-it-works"
          />

          <CareerJourneySection isAuthenticated={isAuthenticated} />
          <WaveDivider3D isDark={isDark} />
          <PlatformShowcaseSection isAuthenticated={isAuthenticated} />
          <AudienceSection isAuthenticated={isAuthenticated} />
          <FaqSection isAuthenticated={isAuthenticated} />

          {/* Closing Conversion Band */}
          <section
            aria-label="Create account"
            className="relative overflow-hidden border-t border-[var(--lp-border)] bg-[var(--lp-surface)] py-20 sm:py-24"
          >
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 65% 80% at 50% 0%, var(--lp-hero-glow), transparent 72%)',
              }}
              aria-hidden="true"
            />
            <div className="relative mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center">
              <div className="max-w-2xl space-y-3 lg:col-span-7">
                <p className="text-sm font-medium text-[var(--lp-primary-ink)]">
                  Start with your real baseline
                </p>
                <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--lp-ink)] sm:text-4xl">
                  Ready to measure where you stand and close the gaps
                </h2>
                <p className="text-sm leading-relaxed text-[var(--lp-body)] sm:text-base">
                  Upload a resume, audit your target role, and build verified readiness before you
                  submit your next application.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 lg:col-span-5 lg:justify-end">
                <Link
                  to={primaryHref}
                  className={cn(
                    'inline-flex h-12 items-center gap-2 rounded-full bg-[var(--lp-primary)] px-7 text-sm font-semibold text-[var(--lp-primary-fg)] transition-opacity duration-150 hover:opacity-90',
                    FOCUS_RING
                  )}
                >
                  {isAuthenticated ? 'Open Dashboard' : 'Create Free Account'}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                {!isAuthenticated ? (
                  <Link
                    to="/login"
                    className={cn(
                      'inline-flex h-12 items-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-bg)] px-7 text-sm font-semibold text-[var(--lp-ink)] transition-colors duration-150 hover:bg-[var(--lp-subtle)]',
                      FOCUS_RING
                    )}
                  >
                    Sign in
                  </Link>
                ) : null}
              </div>
            </div>
          </section>
        </main>

        {/* Editorial Multi-Column Footer with Oversized Brand Watermark */}
        <footer className="overflow-hidden border-t border-[var(--lp-border)] bg-[var(--lp-bg)] pt-16 sm:pt-20">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-12 px-4 sm:px-6 lg:flex-row lg:items-start">
            {/* Left Brand + Copyright */}
            <div className="max-w-xs space-y-4">
              <Link
                to="/"
                className={cn('inline-flex items-center rounded-[8px] py-0.5', FOCUS_RING)}
              >
                <img
                  src={isDark ? '/nextofskill-logo-dark.png' : '/nextofskill-logo-light.png'}
                  alt="NextOfSkill — Your Skills. Your Future."
                  className="h-9 w-auto object-contain sm:h-10"
                />
              </Link>

              <p className="text-xs leading-relaxed text-[var(--lp-muted)]">
                © 2026 NextOfSkill. All rights reserved.
              </p>
              <p className="text-xs leading-relaxed text-[var(--lp-muted)]">
                Analyse. Learn. Prepare. Get Hired.
              </p>
            </div>

            {/* Right Multi-Column Links */}
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 sm:gap-10 lg:gap-12">
              {FOOTER_LINK_GROUPS.map((group) => (
                <nav key={group.title} aria-label={group.title} className="space-y-4">
                  <p className="text-xs font-semibold text-[var(--lp-ink)]">{group.title}</p>
                  <ul className="space-y-2.5 text-xs text-[var(--lp-muted)]">
                    {group.links.map((item) => (
                      <li key={item.label}>
                        {item.href ? (
                          <a
                            href={item.href}
                            className={cn(
                              'inline-block rounded-[4px] py-0.5 transition-colors duration-150 hover:text-[var(--lp-ink)]',
                              FOCUS_RING
                            )}
                          >
                            {item.label}
                          </a>
                        ) : (
                          <Link
                            to={item.to}
                            className={cn(
                              'inline-block rounded-[4px] py-0.5 transition-colors duration-150 hover:text-[var(--lp-ink)]',
                              FOCUS_RING
                            )}
                          >
                            {item.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}

              <nav aria-label="Account" className="space-y-4">
                <p className="text-xs font-semibold text-[var(--lp-ink)]">Account</p>
                <ul className="space-y-2.5 text-xs text-[var(--lp-muted)]">
                  {isAuthenticated ? (
                    <>
                      <li>
                        <Link
                          to="/dashboard"
                          className={cn(
                            'inline-block rounded-[4px] py-0.5 transition-colors duration-150 hover:text-[var(--lp-ink)]',
                            FOCUS_RING
                          )}
                        >
                          Dashboard
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/applications"
                          className={cn(
                            'inline-block rounded-[4px] py-0.5 transition-colors duration-150 hover:text-[var(--lp-ink)]',
                            FOCUS_RING
                          )}
                        >
                          Applications
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/settings"
                          className={cn(
                            'inline-block rounded-[4px] py-0.5 transition-colors duration-150 hover:text-[var(--lp-ink)]',
                            FOCUS_RING
                          )}
                        >
                          Settings
                        </Link>
                      </li>
                    </>
                  ) : (
                    <>
                      <li>
                        <Link
                          to="/register"
                          className={cn(
                            'inline-block rounded-[4px] py-0.5 transition-colors duration-150 hover:text-[var(--lp-ink)]',
                            FOCUS_RING
                          )}
                        >
                          Sign Up
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/login"
                          className={cn(
                            'inline-block rounded-[4px] py-0.5 transition-colors duration-150 hover:text-[var(--lp-ink)]',
                            FOCUS_RING
                          )}
                        >
                          Login
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/forgot-password"
                          className={cn(
                            'inline-block rounded-[4px] py-0.5 transition-colors duration-150 hover:text-[var(--lp-ink)]',
                            FOCUS_RING
                          )}
                        >
                          Forgot Password
                        </Link>
                      </li>
                    </>
                  )}
                </ul>
              </nav>
            </div>
          </div>

          {/* Oversized Brand Wordmark Watermark */}
          <div className="mt-16 select-none overflow-hidden px-4 text-center sm:mt-20" aria-hidden="true">
            <p
              className="mx-auto whitespace-nowrap bg-clip-text text-[clamp(2.25rem,11.5vw,10.25rem)] font-bold leading-[0.86] tracking-[-0.04em] text-transparent"
              style={{
                backgroundImage: isDark
                  ? 'linear-gradient(180deg, rgba(226, 232, 240, 0.16) 0%, rgba(15, 23, 42, 0) 92%)'
                  : 'linear-gradient(180deg, rgba(15, 23, 42, 0.13) 0%, rgba(240, 248, 255, 0) 92%)',
              }}
            >
              NextOfSkill
            </p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

export default LandingPage;
