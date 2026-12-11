import { useQuery } from '@tanstack/react-query';
import { Check, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { ProgressBar } from '../../components/common/ProgressBar.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { useTheme } from '../../hooks/useTheme.js';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { cn } from '../../lib/utils.js';
import { extractApiErrorMessage } from '../auth/authApi.js';
import { selectCurrentUser, setUser } from '../auth/authSlice.js';
import { fetchCareerRoles, submitOnboarding } from './onboardingApi.js';

const WORK_MODES = ['remote', 'hybrid', 'onsite'];
const EXPERIENCE_LEVELS = [
  { value: 'fresher', label: 'Student / Fresher' },
  { value: '0_1_years', label: '0–1 Years' },
  { value: '1_3_years', label: '1–3 Years' },
  { value: '3_5_years', label: '3–5 Years' },
  { value: '5_plus_years', label: '5+ Years' },
];

export function OnboardingPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const user = useSelector(selectCurrentUser);

  const [step, setStep] = useState(1);
  const [careerProfileType, setCareerProfileType] = useState(user?.careerProfileType || 'student');
  const [primaryTargetRoleId, setPrimaryTargetRoleId] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('fresher');
  const [preferredWorkModes, setPreferredWorkModes] = useState(['remote', 'hybrid']);
  const [preferredLocationsText, setPreferredLocationsText] = useState('Remote');
  const [weeklyLearningHours, setWeeklyLearningHours] = useState(10);
  const [aiPersonalizationConsent, setAiPersonalizationConsent] = useState(true);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    data: roles = [],
    isLoading: rolesLoading,
    isError: rolesError,
    refetch: refetchRoles,
  } = useQuery({
    queryKey: ['career-roles'],
    queryFn: fetchCareerRoles,
  });

  const toggleWorkMode = (mode) => {
    setPreferredWorkModes((prev) =>
      prev.includes(mode) ? prev.filter((item) => item !== mode) : [...prev, mode]
    );
  };

  const handleNext = () => {
    setSubmitError('');
    if (step === 1 && !primaryTargetRoleId) {
      setSubmitError('Please select a target career role to continue.');
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const handleFinish = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!primaryTargetRoleId) {
      setSubmitError('Target career role is required.');
      setStep(1);
      return;
    }

    const locations = preferredLocationsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    setIsSubmitting(true);
    try {
      await submitOnboarding({
        careerProfileType,
        primaryTargetRoleId,
        experienceLevel,
        preferredWorkModes: preferredWorkModes.length > 0 ? preferredWorkModes : ['remote'],
        preferredLocations: locations,
        weeklyLearningHours: Number(weeklyLearningHours),
        aiPersonalizationConsent,
      });

      dispatch(
        setUser({
          ...user,
          careerProfileType,
          onboardingCompleted: true,
        })
      );
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, 'Could not save onboarding preferences.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepLabels = ['Target Role', 'Experience & Modes', 'Study Plan'];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-10 text-[var(--text-primary)]">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center rounded-[8px]">
            <img
              src={isDark ? '/nextofskill-logo-dark.png' : '/nextofskill-logo-light.png'}
              alt="NextOfSkill — Your Skills. Your Future."
              className="h-8 w-auto object-contain"
            />
          </Link>
          <div className="flex items-center gap-2">
            <Badge variant="accent">Step {step} of 3</Badge>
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
        </div>

        <div className="space-y-3 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)]">
          <div className="grid grid-cols-3 gap-2 text-xs">
            {stepLabels.map((title, idx) => {
              const num = idx + 1;
              const isDone = step > num;
              const isCurrent = step === num;
              return (
                <div
                  key={title}
                  className={cn(
                    'flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 font-medium transition-colors',
                    isCurrent
                      ? 'bg-[var(--accent-soft)] text-[var(--primary-text)]'
                      : isDone
                        ? 'text-[var(--success-text)]'
                        : 'text-[var(--text-muted)]'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                      isCurrent
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                        : isDone
                          ? 'bg-[var(--success-bg)] text-[var(--success-text)]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    )}
                  >
                    {isDone ? <Check className="h-3 w-3" aria-hidden="true" /> : num}
                  </span>
                  <span className="truncate">{title}</span>
                </div>
              );
            })}
          </div>
          <ProgressBar
            value={Math.round((step / 3) * 100)}
            tone="primary"
            size="sm"
            aria-label={`Onboarding progress: step ${step} of 3`}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              {step === 1
                ? 'Choose your target career role'
                : step === 2
                  ? 'Experience & work preferences'
                  : 'Weekly learning budget & AI consent'}
            </CardTitle>
            <CardDescription>
              {step === 1
                ? 'We benchmark your resume and skills against your target role requirements.'
                : step === 2
                  ? 'Tailors internship and full-time opportunity recommendations.'
                  : 'Helps personalize your 30/60/90-day roadmap and career assistant.'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {rolesLoading ? (
              <SkeletonCard lines={4} showHeader={false} />
            ) : rolesError ? (
              <ErrorState
                title="Unable to load career roles"
                message="Could not fetch target career roles."
                onRetry={refetchRoles}
              />
            ) : (
              <form onSubmit={handleFinish} className="space-y-5">
                {submitError ? (
                  <p
                    role="alert"
                    className="rounded-[8px] border border-[var(--danger-text)]/30 bg-[var(--danger-bg)]/50 px-3 py-2 text-sm text-[var(--danger-text)]"
                  >
                    {submitError}
                  </p>
                ) : null}

                {step === 1 ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="onboarding-profile-type">Career stage</Label>
                      <select
                        id="onboarding-profile-type"
                        value={careerProfileType}
                        onChange={(e) => setCareerProfileType(e.target.value)}
                        className="flex h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm"
                      >
                        <option value="student">Student</option>
                        <option value="job_seeker">Job Seeker</option>
                        <option value="professional">Professional</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <span className="text-sm font-medium">Primary target role</span>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {roles.map((role) => {
                          const selected = primaryTargetRoleId === role._id;
                          return (
                            <button
                              key={role._id}
                              type="button"
                              onClick={() => setPrimaryTargetRoleId(role._id)}
                              aria-pressed={selected}
                              className={cn(
                                'flex flex-col rounded-[8px] border p-3 text-left transition-colors cursor-pointer',
                                selected
                                  ? 'border-[var(--primary)] bg-[var(--accent-soft)]'
                                  : 'border-[var(--border-default)] hover:bg-[var(--bg-elevated)]'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold">{role.title}</span>
                                {selected ? (
                                  <Check
                                    className="h-4 w-4 text-[var(--primary-text)]"
                                    aria-hidden="true"
                                  />
                                ) : null}
                              </div>
                              <span className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                                {role.description}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}

                {step === 2 ? (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="onboarding-experience">Experience level</Label>
                      <select
                        id="onboarding-experience"
                        value={experienceLevel}
                        onChange={(e) => setExperienceLevel(e.target.value)}
                        className="flex h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm"
                      >
                        {EXPERIENCE_LEVELS.map((lvl) => (
                          <option key={lvl.value} value={lvl.value}>
                            {lvl.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <span className="text-sm font-medium">Preferred work modes</span>
                      <div className="flex flex-wrap gap-2">
                        {WORK_MODES.map((mode) => {
                          const active = preferredWorkModes.includes(mode);
                          return (
                            <Button
                              key={mode}
                              type="button"
                              size="sm"
                              variant={active ? 'primary' : 'outline'}
                              onClick={() => toggleWorkMode(mode)}
                            >
                              {mode.charAt(0).toUpperCase() + mode.slice(1)}
                            </Button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="onboarding-locations">
                        Preferred locations (comma-separated)
                      </Label>
                      <Input
                        id="onboarding-locations"
                        value={preferredLocationsText}
                        onChange={(e) => setPreferredLocationsText(e.target.value)}
                        placeholder="Remote, Bengaluru, Hyderabad"
                      />
                    </div>
                  </div>
                ) : null}

                {step === 3 ? (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="onboarding-hours">Weekly study hours (1–80)</Label>
                      <Input
                        id="onboarding-hours"
                        type="number"
                        min={1}
                        max={80}
                        value={weeklyLearningHours}
                        onChange={(e) => setWeeklyLearningHours(e.target.value)}
                      />
                    </div>

                    <label className="flex items-start gap-2.5 rounded-[8px] border border-[var(--border-default)] p-3 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={aiPersonalizationConsent}
                        onChange={(e) => setAiPersonalizationConsent(e.target.checked)}
                        className="mt-1"
                      />
                      <span>
                        Allow NextOfSkill to use my non-PII skill gaps, ATS diagnostics, and
                        assessment metrics to personalize roadmaps and career assistant answers.
                      </span>
                    </label>
                  </div>
                ) : null}

                <div className="flex items-center justify-between pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={step === 1 || isSubmitting}
                    onClick={() => setStep((s) => Math.max(1, s - 1))}
                  >
                    Back
                  </Button>

                  {step < 3 ? (
                    <Button type="button" onClick={handleNext}>
                      Continue
                    </Button>
                  ) : (
                    <Button type="submit" isLoading={isSubmitting}>
                      Finish setup
                    </Button>
                  )}
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default OnboardingPage;
