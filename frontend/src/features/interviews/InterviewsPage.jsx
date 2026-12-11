import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  Pause,
  Play,
  Send,
  Sparkles,
} from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState.jsx';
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
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import {
  completeInterview,
  createInterview,
  fetchInterviewDetail,
  fetchInterviews,
  pauseInterview,
  resumeInterview,
  submitInterviewAnswer,
} from './interviewsApi.js';

const RUBRIC_DIMENSIONS = [
  { key: 'technicalCorrectness', label: 'Technical Correctness' },
  { key: 'relevance', label: 'Relevance' },
  { key: 'completeness', label: 'Completeness' },
  { key: 'clarity', label: 'Clarity' },
  { key: 'problemSolving', label: 'Problem Solving' },
  { key: 'communication', label: 'Communication' },
];

export default function InterviewsPage() {
  const queryClient = useQueryClient();
  const [activeInterviewId, setActiveInterviewId] = useState(null);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [draftsByQid, setDraftsByQid] = useState({});
  const [submitError, setSubmitError] = useState('');

  // Setup state
  const [targetRoleTitle, setTargetRoleTitle] = useState('Backend Developer');
  const [interviewType, setInterviewType] = useState('technical');
  const [difficulty, setDifficulty] = useState('medium');
  const [questionCount, setQuestionCount] = useState(4);
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [companyName, setCompanyName] = useState('');

  const historyQuery = useQuery({
    queryKey: ['interviews'],
    queryFn: fetchInterviews,
  });

  const selectedId = activeInterviewId || historyQuery.data?.[0]?.id || null;

  const detailQuery = useQuery({
    queryKey: ['interview-detail', selectedId],
    queryFn: () => fetchInterviewDetail(selectedId),
    enabled: Boolean(selectedId),
  });

  const startMutation = useMutation({
    mutationFn: createInterview,
    onSuccess: (data) => {
      setActiveInterviewId(data.interview.id);
      setActiveQuestionIdx(0);
      setSubmitError('');
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['interview-detail', data.interview.id] });
    },
    onError: (err) => {
      setSubmitError(err?.response?.data?.error?.message || 'Could not start mock interview.');
    },
  });

  const answerMutation = useMutation({
    mutationFn: ({ interviewId, questionId, answerText }) =>
      submitInterviewAnswer(interviewId, { questionId, answerText }),
    onSuccess: () => {
      setSubmitError('');
      queryClient.invalidateQueries({ queryKey: ['interview-detail', selectedId] });
    },
    onError: (err) => {
      // Draft text stays intact in `draftsByQid` so candidate never loses written work
      setSubmitError(
        err?.response?.data?.error?.message ||
          'Answer evaluation failed transiently. Your draft was preserved—please retry.'
      );
    },
  });

  const pauseResumeMutation = useMutation({
    mutationFn: ({ id, nextAction }) =>
      nextAction === 'pause' ? pauseInterview(id) : resumeInterview(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['interview-detail', selectedId] });
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: completeInterview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['interview-detail', selectedId] });
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
    },
  });

  const history = historyQuery.data || [];
  const detail = detailQuery.data;
  const activeSession = detail?.interview;
  const questions = detail?.questions || [];
  const currentQ = questions[Math.min(activeQuestionIdx, Math.max(0, questions.length - 1))];

  const currentDraft = currentQ ? (draftsByQid[currentQ.id] ?? currentQ.userAnswerText ?? '') : '';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI Practice Studio"
        title="AI Mock Interviews"
        description="Practice role-specific technical, behavioral, and simulation interviews scored across a transparent 6-dimension rubric."
      />

      {/* Configurator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            Configure New Practice Session
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 md:grid-cols-3 lg:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              startMutation.mutate({
                targetRoleTitle,
                interviewType,
                difficulty,
                questionCount: Number(questionCount),
                durationMinutes: Number(durationMinutes),
                ...(interviewType === 'company_practice' && companyName.trim()
                  ? { companyName: companyName.trim() }
                  : {}),
              });
            }}
          >
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="iv-role-input" className="text-xs">
                Target Role
              </Label>
              <Input
                id="iv-role-input"
                value={targetRoleTitle}
                onChange={(e) => setTargetRoleTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="iv-type-select" className="text-xs">
                Interview Type
              </Label>
              <select
                id="iv-type-select"
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="technical">Technical</option>
                <option value="behavioral">Behavioral</option>
                <option value="hr">HR</option>
                <option value="resume_based">Resume-Based</option>
                <option value="jd_based">JD-Based</option>
                <option value="company_practice">Company Practice</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="iv-difficulty-select" className="text-xs">
                Difficulty
              </Label>
              <select
                id="iv-difficulty-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="iv-count-input" className="text-xs">
                Questions (3–15)
              </Label>
              <Input
                id="iv-count-input"
                type="number"
                min={3}
                max={15}
                value={questionCount}
                onChange={(e) => setQuestionCount(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="iv-duration-input" className="text-xs">
                Duration (min)
              </Label>
              <Input
                id="iv-duration-input"
                type="number"
                min={5}
                max={90}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </div>

            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={startMutation.isPending}>
                {startMutation.isPending ? 'Starting...' : 'Start Interview'}
              </Button>
            </div>

            {interviewType === 'company_practice' ? (
              <div className="space-y-1 md:col-span-3">
                <Label htmlFor="iv-company-input" className="text-xs">
                  Company Focus (Simulation Label Applied)
                </Label>
                <Input
                  id="iv-company-input"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g., Acme Cloud"
                />
              </div>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {submitError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[10px] border border-[var(--danger-text)]/40 bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-text)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Session History Sidebar */}
        <div className="space-y-3 lg:col-span-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Interview History ({history.length})
          </h2>
          {historyQuery.isLoading ? (
            <SkeletonCard lines={3} />
          ) : history.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No mock interviews yet"
              description="Configure and launch your first practice session above."
            />
          ) : (
            history.map((session) => (
              <Card
                key={session.id}
                className={`cursor-pointer transition-colors ${
                  selectedId === session.id
                    ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]'
                    : ''
                }`}
              >
                <button
                  type="button"
                  className="w-full p-4 text-left"
                  onClick={() => {
                    setActiveInterviewId(session.id);
                    setActiveQuestionIdx(0);
                    setSubmitError('');
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {session.targetRoleTitle}
                    </span>
                    {typeof session.overallScore === 'number' ? (
                      <Badge variant={session.overallScore >= 75 ? 'success' : 'accent'}>
                        {session.overallScore}/100
                      </Badge>
                    ) : (
                      <Badge variant="outline">{session.status}</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs capitalize text-[var(--text-secondary)]">
                    {session.interviewType.replace('_', ' ')} · {session.difficulty}
                  </p>
                </button>
              </Card>
            ))
          )}
        </div>

        {/* Active Runner & Rubric View */}
        <div className="space-y-6 lg:col-span-8">
          {detailQuery.isLoading ? (
            <SkeletonCard lines={5} />
          ) : activeSession ? (
            <>
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{activeSession.targetRoleTitle}</CardTitle>
                      <Badge
                        variant={
                          activeSession.status === 'completed'
                            ? 'success'
                            : activeSession.status === 'paused'
                              ? 'warning'
                              : 'accent'
                        }
                      >
                        {activeSession.status}
                      </Badge>
                      {activeSession.companyPracticeLabel ? (
                        <Badge variant="info">{activeSession.companyPracticeLabel}</Badge>
                      ) : null}
                    </div>
                    <CardDescription className="mt-1 capitalize">
                      {activeSession.interviewType.replace('_', ' ')} · {activeSession.difficulty}
                    </CardDescription>
                  </div>

                  {activeSession.status !== 'completed' ? (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          pauseResumeMutation.mutate({
                            id: activeSession.id,
                            nextAction: activeSession.status === 'paused' ? 'resume' : 'pause',
                          })
                        }
                      >
                        {activeSession.status === 'paused' ? (
                          <>
                            <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            Resume
                          </>
                        ) : (
                          <>
                            <Pause className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            Pause
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={completeMutation.isPending}
                        onClick={() => completeMutation.mutate(activeSession.id)}
                      >
                        Complete Session
                      </Button>
                    </div>
                  ) : (
                    <ScoreRing score={activeSession.overallScore} label="Overall" size={76} />
                  )}
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Question Navigator */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>
                        Question {activeQuestionIdx + 1} of {questions.length}
                      </span>
                      <span>
                        {questions.filter((q) => q.questionScore !== null).length} evaluated
                      </span>
                    </div>
                    <ProgressBar
                      value={Math.round(
                        ((activeQuestionIdx + 1) / Math.max(1, questions.length)) * 100
                      )}
                      size="sm"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {questions.map((q, idx) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setActiveQuestionIdx(idx)}
                        className={cn(
                          'rounded-[6px] border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                          idx === activeQuestionIdx
                            ? 'border-[var(--primary)] bg-[var(--accent-soft)] text-[var(--primary-text)]'
                            : q.questionScore !== null
                              ? 'border-[var(--success-text)]/40 text-[var(--success-text)]'
                              : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                        )}
                      >
                        Q{q.orderIndex}
                        {q.isFollowUp ? ' (Follow-up)' : ''}
                      </button>
                    ))}
                  </div>

                  {currentQ ? (
                    <div className="space-y-4 rounded-[10px] border border-[var(--border-default)] p-4">
                      <div>
                        <span className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                          Prompt {currentQ.orderIndex}
                        </span>
                        <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                          {currentQ.questionText}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="interview-answer-editor" className="text-xs">
                          Your Answer
                        </Label>
                        <textarea
                          id="interview-answer-editor"
                          rows={4}
                          disabled={
                            activeSession.status === 'completed' ||
                            activeSession.status === 'paused'
                          }
                          value={currentDraft}
                          onChange={(e) =>
                            setDraftsByQid((prev) => ({
                              ...prev,
                              [currentQ.id]: e.target.value,
                            }))
                          }
                          placeholder={
                            activeSession.status === 'paused'
                              ? 'Interview paused. Click Resume to continue.'
                              : 'Write a structured explanation with trade-offs and concrete examples...'
                          }
                          className="w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                        {activeSession.status === 'in_progress' ? (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            {answerMutation.isPending ? (
                              <span
                                role="status"
                                className="inline-flex items-center gap-2 text-xs font-medium text-[var(--primary-text)]"
                              >
                                <Sparkles
                                  className="h-3.5 w-3.5 animate-pulse"
                                  aria-hidden="true"
                                />
                                Evaluating answer against the 6-axis rubric...
                              </span>
                            ) : (
                              <span />
                            )}
                            <Button
                              type="button"
                              size="sm"
                              disabled={!currentDraft.trim() || answerMutation.isPending}
                              onClick={() =>
                                answerMutation.mutate({
                                  interviewId: activeSession.id,
                                  questionId: currentQ.id,
                                  answerText: currentDraft.trim(),
                                })
                              }
                            >
                              <Send className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                              {answerMutation.isPending ? 'Evaluating...' : 'Submit Answer'}
                            </Button>
                          </div>
                        ) : null}
                      </div>

                      {/* 6-Dimension Rubric Feedback */}
                      {currentQ.rubricScores ? (
                        <div className="space-y-3 border-t border-[var(--border-default)] pt-4">
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                              <CheckCircle2
                                className="h-4 w-4 text-[var(--success-text)]"
                                aria-hidden="true"
                              />
                              6-Axis Rubric Evaluation
                            </span>
                            <Badge variant="accent">
                              Question Score: {currentQ.questionScore}/100
                            </Badge>
                          </div>

                          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                            {RUBRIC_DIMENSIONS.map(({ key, label }) => {
                              const dimScore = currentQ.rubricScores[key] ?? 0;
                              const dimPct = Math.min(100, Math.max(0, Math.round(dimScore * 10)));
                              const tone =
                                dimPct >= 75 ? 'success' : dimPct >= 50 ? 'primary' : 'warning';
                              return (
                                <div
                                  key={key}
                                  className="space-y-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-elevated)]/40 p-2.5 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[var(--text-secondary)]">{label}</span>
                                    <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                                      {dimScore} / 10
                                    </span>
                                  </div>
                                  <ProgressBar value={dimPct} tone={tone} size="sm" />
                                </div>
                              );
                            })}
                          </div>

                          <div className="rounded-[8px] bg-[var(--bg-elevated)]/50 p-3 text-xs">
                            <p className="font-semibold text-[var(--text-primary)]">Feedback</p>
                            <p className="mt-1 text-[var(--text-secondary)]">{currentQ.feedback}</p>
                            {currentQ.suggestedAnswer ? (
                              <>
                                <p className="mt-2 font-semibold text-[var(--text-primary)]">
                                  Suggested Practice Framework
                                </p>
                                <p className="mt-1 text-[var(--text-secondary)]">
                                  {currentQ.suggestedAnswer}
                                </p>
                              </>
                            ) : null}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
