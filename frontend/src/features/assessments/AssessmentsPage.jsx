import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  XCircle,
} from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { ProgressBar } from '../../components/common/ProgressBar.jsx';
import { ScoreRing } from '../../components/common/ScoreRing.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { cn } from '../../lib/utils.js';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import { Label } from '../../components/ui/label.jsx';
import {
  fetchAssessmentAttemptDetail,
  fetchAssessmentHistory,
  fetchAssessments,
  startAssessment,
  submitAssessmentAttempt,
} from './assessmentsApi.js';

function formatCountdown(expiresAtIso, nowMs) {
  if (!expiresAtIso) return null;
  const diffSec = Math.max(0, Math.floor((new Date(expiresAtIso).getTime() - nowMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function AssessmentsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('catalog');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');

  const [activeAttempt, setActiveAttempt] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!activeAttempt || submittedResult) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeAttempt, submittedResult]);

  const catalogQuery = useQuery({
    queryKey: ['assessments-catalog', categoryFilter, difficultyFilter],
    queryFn: () =>
      fetchAssessments({
        ...(categoryFilter ? { category: categoryFilter } : {}),
        ...(difficultyFilter ? { difficulty: difficultyFilter } : {}),
      }),
    enabled: activeTab === 'catalog' && !activeAttempt && !submittedResult,
  });

  const historyQuery = useQuery({
    queryKey: ['assessments-history'],
    queryFn: fetchAssessmentHistory,
    enabled: activeTab === 'history',
  });

  const startMutation = useMutation({
    mutationFn: startAssessment,
    onSuccess: (attemptData) => {
      setErrorMsg('');
      setSubmittedResult(null);
      setSelectedAnswers({});
      setCurrentIdx(0);
      setNowMs(Date.now());
      setActiveAttempt(attemptData);
    },
    onError: (err) => {
      setErrorMsg(err?.response?.data?.error?.message || 'Could not start assessment.');
    },
  });

  const submitMutation = useMutation({
    mutationFn: ({ attemptId, answers }) => submitAssessmentAttempt(attemptId, { answers }),
    onSuccess: (result) => {
      setErrorMsg('');
      setSubmittedResult(result);
      setActiveAttempt(null);
      queryClient.invalidateQueries({ queryKey: ['assessments-history'] });
      queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    },
    onError: (err) => {
      setErrorMsg(err?.response?.data?.error?.message || 'Submission failed.');
    },
  });

  async function handleInspectHistoryAttempt(attemptId) {
    const detail = await fetchAssessmentAttemptDetail(attemptId);
    setSubmittedResult({
      attemptId: detail.attemptId,
      scorePercent: detail.scorePercent,
      correctCount: (detail.questions || []).filter((q) => q.isCorrect).length,
      totalQuestions: (detail.questions || []).length,
      weakTopics: detail.weakTopics || [],
      gradedAnswers: (detail.questions || []).map((q) => ({
        questionId: q.questionId,
        prompt: q.prompt,
        topic: q.topic,
        options: q.options,
        selectedOptionIndex: q.selectedOptionIndex,
        correctOptionIndex: q.correctOptionIndex,
        isCorrect: q.isCorrect,
        explanation: q.explanation,
      })),
    });
    setActiveTab('catalog');
  }

  const assessments = catalogQuery.data || [];
  const history = historyQuery.data || [];

  // Active Timed Runner Screen
  if (activeAttempt) {
    const questions = activeAttempt.questions || [];
    const currentQ = questions[currentIdx];
    const countdown = formatCountdown(activeAttempt.expiresAt, nowMs);

    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-default)] pb-4">
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              {activeAttempt.title}
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Question {currentIdx + 1} of {questions.length} ·{' '}
              {Object.keys(selectedAnswers).length} answered
            </p>
          </div>
          <div className="flex items-center gap-3">
            {countdown ? (
              <Badge variant="accent" className="px-3 py-1 font-mono text-sm">
                <Clock className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                {countdown}
              </Badge>
            ) : null}
            <Button
              type="button"
              disabled={submitMutation.isPending}
              onClick={() => {
                const payload = questions.map((q) => ({
                  questionId: q.questionId,
                  selectedOptionIndex:
                    selectedAnswers[q.questionId] !== undefined
                      ? selectedAnswers[q.questionId]
                      : null,
                }));
                submitMutation.mutate({
                  attemptId: activeAttempt.attemptId,
                  answers: payload,
                });
              }}
            >
              {submitMutation.isPending ? 'Grading...' : 'Submit Assessment'}
            </Button>
          </div>
        </div>

        <div className="space-y-2.5">
          <ProgressBar
            value={Math.round(((currentIdx + 1) / Math.max(1, questions.length)) * 100)}
            size="sm"
          />
          <div className="flex flex-wrap gap-1.5" aria-label="Question navigator">
            {questions.map((q, idx) => {
              const isAnswered = selectedAnswers[q.questionId] !== undefined;
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Jump to question ${idx + 1}`}
                  className={cn(
                    'h-8 min-w-[34px] rounded-[6px] border px-2 font-mono text-xs font-medium cursor-pointer transition-colors',
                    isCurrent
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
                      : isAnswered
                        ? 'border-[var(--success-text)]/40 bg-[var(--success-bg)]/50 text-[var(--success-text)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  )}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {errorMsg ? (
          <p role="alert" className="text-sm text-[var(--danger-text)]">
            {errorMsg}
          </p>
        ) : null}

        {currentQ ? (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{currentQ.topic}</Badge>
                <Badge variant="default" className="capitalize">
                  {currentQ.difficultyTier}
                </Badge>
              </div>
              <CardTitle className="pt-2 text-base leading-snug">{currentQ.prompt}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {currentQ.options.map((opt, optIdx) => {
                const chosen = selectedAnswers[currentQ.questionId] === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() =>
                      setSelectedAnswers((prev) => ({ ...prev, [currentQ.questionId]: optIdx }))
                    }
                    className={`flex w-full items-center gap-3 rounded-[10px] border p-3.5 text-left text-sm transition-colors ${
                      chosen
                        ? 'border-[var(--primary)] bg-[var(--accent-soft)] font-medium text-[var(--primary-text)]'
                        : 'border-[var(--border-default)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-semibold">
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}

              <div className="flex items-center justify-between pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentIdx >= questions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                >
                  Next
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    );
  }

  // Graded Results View
  if (submittedResult) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Graded Summary"
          title="Assessment Results & Explanations"
          description="Detailed answer key explanations and topic-wise verification outcomes."
          actions={
            <Button type="button" variant="outline" onClick={() => setSubmittedResult(null)}>
              Back to Catalog
            </Button>
          }
        />

        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-6 p-6">
            <div className="flex items-center gap-5">
              <ScoreRing score={submittedResult.scorePercent} label="Score %" size={104} />
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  {submittedResult.correctCount} / {submittedResult.totalQuestions} Correct
                </h2>
                {submittedResult.upgradedSkillsCount > 0 ? (
                  <Badge variant="success" className="mt-2">
                    <Award className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {submittedResult.upgradedSkillsCount} Skill(s) Upgraded to Assessment Verified
                  </Badge>
                ) : null}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                Weak Topics (&lt; 60% Accuracy)
              </p>
              {(submittedResult.weakTopics || []).length === 0 ? (
                <Badge variant="success">No weak topics detected</Badge>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {submittedResult.weakTopics.map((wt) => (
                    <Badge key={wt.topic} variant="danger">
                      <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                      {wt.topic} ({wt.accuracyPercent}%)
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          {(submittedResult.gradedAnswers || []).map((item, idx) => (
            <Card key={item.questionId}>
              <CardContent className="space-y-2 p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Q{idx + 1} · {item.topic}
                  </span>
                  {item.isCorrect ? (
                    <Badge variant="success">
                      <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                      Correct
                    </Badge>
                  ) : (
                    <Badge variant="danger">
                      <XCircle className="mr-1 h-3 w-3" aria-hidden="true" />
                      Incorrect
                    </Badge>
                  )}
                </div>
                {item.prompt ? <p className="text-[var(--text-primary)]">{item.prompt}</p> : null}
                <p className="text-xs text-[var(--text-secondary)]">{item.explanation}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // Catalog + History Screen
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Skill Verification"
        title="Assessment Center"
        description="Complete timed technical and aptitude quizzes to earn Assessment-Verified skill badges and surface weak study topics."
        actions={
          <div className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={cn(
                'rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                activeTab === 'catalog'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                activeTab === 'history'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              Attempt History
            </button>
          </div>
        }
      />

      {activeTab === 'catalog' ? (
        <>
          <Card>
            <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="assess-cat-filter" className="text-xs">
                  Category
                </Label>
                <select
                  id="assess-cat-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
                >
                  <option value="">All Categories</option>
                  <option value="technical_mcq">Technical MCQ</option>
                  <option value="topic_quiz">Topic Quiz</option>
                  <option value="aptitude">Aptitude</option>
                  <option value="logical_reasoning">Logical Reasoning</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="assess-diff-filter" className="text-xs">
                  Difficulty
                </Label>
                <select
                  id="assess-diff-filter"
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value)}
                  className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
                >
                  <option value="">All Difficulties</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {catalogQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <SkeletonCard lines={3} />
              <SkeletonCard lines={3} />
            </div>
          ) : catalogQuery.isError ? (
            <ErrorState title="Could not load assessments" onRetry={() => catalogQuery.refetch()} />
          ) : assessments.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No published assessments match"
              description="Clear your filters to browse all verified technical quizzes."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {assessments.map((a) => (
                <Card key={a.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base">{a.title}</CardTitle>
                      <Badge variant="accent" className="capitalize">
                        {a.difficulty}
                      </Badge>
                    </div>
                    <CardDescription className="capitalize">
                      {a.category.replace('_', ' ')} · {a.questionCount} questions ·{' '}
                      {a.durationMinutes} min
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {a.skills?.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {a.skills.map((s) => (
                          <Badge key={s.id} variant="outline">
                            Verifies: {s.canonicalName}
                          </Badge>
                        ))}
                      </div>
                    ) : null}

                    <Button
                      type="button"
                      className="w-full"
                      disabled={startMutation.isPending}
                      onClick={() => startMutation.mutate(a.id)}
                    >
                      Start Timed Assessment
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : historyQuery.isLoading ? (
        <SkeletonCard lines={4} />
      ) : history.length === 0 ? (
        <EmptyState
          icon={History}
          title="No completed attempts yet"
          description="Complete a published assessment to review topic analytics and skill upgrades."
        />
      ) : (
        <div className="space-y-3">
          {history.map((h) => (
            <Card key={h.attemptId}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div>
                  <h3 className="font-semibold text-[var(--text-primary)]">{h.assessmentTitle}</h3>
                  <p className="text-xs capitalize text-[var(--text-secondary)]">
                    {h.status} · {h.difficulty}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {typeof h.scorePercent === 'number' ? (
                    <Badge variant={h.scorePercent >= 60 ? 'success' : 'danger'}>
                      {h.scorePercent}%
                    </Badge>
                  ) : null}
                  {h.status === 'submitted' ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleInspectHistoryAttempt(h.attemptId)}
                    >
                      Review Answers
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
