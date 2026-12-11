import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Square,
} from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { ProgressBar } from '../../components/common/ProgressBar.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import CountUp from '../../components/react-bits/CountUp.jsx';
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
import { fetchCareerRoles } from '../onboarding/onboardingApi.js';
import {
  fetchActiveRoadmap,
  generateRoadmap,
  recalibrateRoadmap,
  toggleRoadmapTask,
} from './roadmapsApi.js';

export default function RoadmapPage() {
  const queryClient = useQueryClient();
  const [durationDays, setDurationDays] = useState(30);
  const [weeklyHoursBudget, setWeeklyHoursBudget] = useState(10);
  const [careerRoleId, setCareerRoleId] = useState('');
  const [expandedWeek, setExpandedWeek] = useState(1);
  const [toggleError, setToggleError] = useState('');

  const rolesQuery = useQuery({
    queryKey: ['career-roles'],
    queryFn: fetchCareerRoles,
  });

  const roadmapQuery = useQuery({
    queryKey: ['roadmap-active'],
    queryFn: fetchActiveRoadmap,
    refetchInterval: (query) => {
      const status = query.state.data?.roadmap?.status;
      return status === 'processing' || status === 'pending' ? 2000 : false;
    },
  });

  const generateMutation = useMutation({
    mutationFn: generateRoadmap,
    onSuccess: () => {
      setToggleError('');
      queryClient.invalidateQueries({ queryKey: ['roadmap-active'] });
    },
  });

  const recalibrateMutation = useMutation({
    mutationFn: recalibrateRoadmap,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roadmap-active'] });
    },
  });

  const toggleTaskMutation = useMutation({
    mutationFn: ({ roadmapId, taskId, isCompleted }) =>
      toggleRoadmapTask(roadmapId, taskId, isCompleted),
    onMutate: async ({ taskId, isCompleted }) => {
      setToggleError('');
      await queryClient.cancelQueries({ queryKey: ['roadmap-active'] });
      const previous = queryClient.getQueryData(['roadmap-active']);

      queryClient.setQueryData(['roadmap-active'], (old) => {
        if (!old?.roadmap) return old;
        const delta = isCompleted ? 1 : -1;
        return {
          ...old,
          roadmap: {
            ...old.roadmap,
            completedTasksCount: Math.max(0, (old.roadmap.completedTasksCount || 0) + delta),
          },
          tasks: (old.tasks || []).map((t) => (t.id === taskId ? { ...t, isCompleted } : t)),
        };
      });

      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(['roadmap-active'], ctx.previous);
      }
      setToggleError('Failed to save task status. Your checkbox state was reverted cleanly.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['roadmap-active'] });
    },
  });

  const roles = rolesQuery.data || [];
  const activeData = roadmapQuery.data;
  const roadmap = activeData?.roadmap;
  const tasks = activeData?.tasks || [];

  const percent =
    roadmap?.totalTasksCount > 0
      ? Math.round((roadmap.completedTasksCount / roadmap.totalTasksCount) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Adaptive Study Plan"
        title="Personalized Learning Roadmap"
        description="Structured 30/60/90-day milestones tailored to your skill gaps and weak assessment topics."
        actions={
          roadmap?.status === 'active' ? (
            <Button
              type="button"
              variant="outline"
              disabled={recalibrateMutation.isPending}
              onClick={() => recalibrateMutation.mutate(roadmap.id)}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${recalibrateMutation.isPending ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Recalibrate Plan
            </Button>
          ) : null
        }
      />

      {/* Generator Bar */}
      <Card>
        <CardContent className="p-4">
          <form
            className="grid gap-4 md:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              generateMutation.mutate({
                ...(careerRoleId ? { careerRoleId } : {}),
                durationDays: Number(durationDays),
                weeklyHoursBudget: Number(weeklyHoursBudget),
              });
            }}
          >
            <div className="space-y-1">
              <Label htmlFor="rm-role-select" className="text-xs">
                Target Role (Optional Override)
              </Label>
              <select
                id="rm-role-select"
                value={careerRoleId}
                onChange={(e) => setCareerRoleId(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="">Use Primary Onboarding Role</option>
                {roles.map((r) => {
                  const rid = r._id || r.id;
                  return (
                    <option key={rid} value={rid}>
                      {r.title}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="rm-duration-select" className="text-xs">
                Duration
              </Label>
              <select
                id="rm-duration-select"
                aria-label="Roadmap Duration"
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value={30}>30 Days (Focused Sprint)</option>
                <option value={60}>60 Days (Balanced Track)</option>
                <option value={90}>90 Days (Deep Mastery)</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="rm-hours-input" className="text-xs">
                Weekly Study Hours
              </Label>
              <Input
                id="rm-hours-input"
                type="number"
                min={1}
                max={80}
                value={weeklyHoursBudget}
                onChange={(e) => setWeeklyHoursBudget(e.target.value)}
              />
            </div>

            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={generateMutation.isPending}>
                {generateMutation.isPending ? 'Generating...' : 'Generate Roadmap'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {toggleError ? (
        <p role="alert" className="text-sm font-medium text-[var(--danger-text)]">
          {toggleError}
        </p>
      ) : null}

      {roadmapQuery.isLoading ? (
        <SkeletonCard lines={4} />
      ) : roadmapQuery.isError ? (
        <ErrorState title="Could not load roadmap" onRetry={() => roadmapQuery.refetch()} />
      ) : !roadmap ? (
        <EmptyState
          icon={Calendar}
          title="No active learning roadmap yet"
          description="Choose a 30, 60, or 90-day duration above to generate structured weekly milestones."
        />
      ) : roadmap.status === 'processing' || roadmap.status === 'pending' ? (
        <Card>
          <CardContent className="flex items-center gap-3 p-6">
            <RefreshCw className="h-5 w-5 animate-spin text-[var(--primary)]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Building your {roadmap.durationDays}-day roadmap...
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Aligning weekly milestones with skill gaps and weak assessment areas.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    {roadmap.careerRole?.title || 'Career'} · {roadmap.durationDays}-Day Track
                  </h2>
                  <Badge variant="accent">{roadmap.weeklyHoursBudget} hrs/wk</Badge>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Completed {roadmap.completedTasksCount} of {roadmap.totalTasksCount} tasks (
                  <CountUp to={percent} duration={0.5} trigger="load" suffix="%" />)
                </p>
              </div>
              <div className="w-full max-w-xs">
                <ProgressBar
                  value={percent}
                  tone={percent === 100 ? 'success' : 'primary'}
                  size="md"
                />
              </div>
            </CardContent>
          </Card>

          <div className="relative space-y-4 border-l-2 border-[var(--primary)]/25 pl-5">
            {(roadmap.milestones || []).map((milestone) => {
              const isOpen = expandedWeek === milestone.weekNumber;
              const weekTasks = tasks.filter((t) => t.weekNumber === milestone.weekNumber);
              const doneCount = weekTasks.filter((t) => t.isCompleted).length;
              const isWeekDone = doneCount === weekTasks.length && weekTasks.length > 0;

              return (
                <div key={milestone.weekNumber} className="relative">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute -left-[27px] top-5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-[var(--bg-canvas)]',
                      isWeekDone ? 'bg-[var(--success-text)]' : 'bg-[var(--primary)]'
                    )}
                  />
                  <Card>
                    <CardHeader className="p-4">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setExpandedWeek(isOpen ? 0 : milestone.weekNumber)}
                        className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          {isOpen ? (
                            <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
                          )}
                          <div>
                            <CardTitle className="text-sm">{milestone.title}</CardTitle>
                            <CardDescription className="text-xs">
                              Focus: {(milestone.focusSkills || []).join(', ')}
                            </CardDescription>
                          </div>
                        </div>
                        <Badge variant={isWeekDone ? 'success' : 'outline'}>
                          {doneCount}/{weekTasks.length} Done
                        </Badge>
                      </button>
                    </CardHeader>

                    {isOpen ? (
                      <CardContent className="space-y-4 border-t border-[var(--border-default)] p-4">
                        <p className="text-xs text-[var(--text-secondary)]">
                          <span className="font-semibold text-[var(--text-primary)]">
                            Mini Project Brief:
                          </span>{' '}
                          {milestone.projectBrief}
                        </p>

                        {milestone.resources?.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {milestone.resources.map((res, rIdx) => {
                              const isHttp = (res.searchQueryOrVerifiedUrl || '').startsWith(
                                'http'
                              );
                              return isHttp ? (
                                <a
                                  key={rIdx}
                                  href={res.searchQueryOrVerifiedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-default)] px-2.5 py-1 text-xs text-[var(--primary-text)] hover:bg-[var(--accent-soft)]"
                                >
                                  <BookOpen className="h-3 w-3" aria-hidden="true" />
                                  {res.title}
                                </a>
                              ) : (
                                <Badge key={rIdx} variant="default">
                                  {res.searchQueryOrVerifiedUrl}
                                </Badge>
                              );
                            })}
                          </div>
                        ) : null}

                        <div className="space-y-2">
                          {weekTasks.map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              role="checkbox"
                              aria-checked={task.isCompleted}
                              onClick={() =>
                                toggleTaskMutation.mutate({
                                  roadmapId: roadmap.id,
                                  taskId: task.id,
                                  isCompleted: !task.isCompleted,
                                })
                              }
                              className="flex w-full items-center justify-between gap-3 rounded-[8px] border border-[var(--border-default)] px-3 py-2.5 text-left text-sm transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5">
                                {task.isCompleted ? (
                                  <CheckSquare
                                    className="h-4 w-4 shrink-0 text-[var(--success-text)]"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Square
                                    className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                                    aria-hidden="true"
                                  />
                                )}
                                <span
                                  className={
                                    task.isCompleted
                                      ? 'text-[var(--text-muted)] line-through'
                                      : 'text-[var(--text-primary)]'
                                  }
                                >
                                  Day {task.dayNumber}: {task.taskTitle}
                                </span>
                              </div>
                              <Badge variant="outline" className="capitalize">
                                {task.taskType}
                              </Badge>
                            </button>
                          ))}
                        </div>
                      </CardContent>
                    ) : null}
                  </Card>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
