import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  MessageSquare,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { ProgressBar } from '../../components/common/ProgressBar.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import CountUp from '../../components/react-bits/CountUp.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { ReadinessBreakdown } from './ReadinessBreakdown.jsx';
import { ReadinessTrendChart } from './ReadinessTrendChart.jsx';
import { fetchDashboardOverview } from './readinessApi.js';

export default function DashboardPage() {
  const dashQuery = useQuery({
    queryKey: ['user-dashboard'],
    queryFn: fetchDashboardOverview,
  });

  if (dashQuery.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={5} />
      </div>
    );
  }

  if (dashQuery.isError) {
    return (
      <ErrorState title="Could not load career dashboard" onRetry={() => dashQuery.refetch()} />
    );
  }

  const data = dashQuery.data || {};
  const kpis = data.kpis || {};

  const kpiCards = [
    {
      label: 'Estimated ATS',
      numericValue: kpis.estimatedAtsScore,
      suffix: '/100',
      icon: FileText,
      to: '/resumes',
    },
    {
      label: 'Skill Compatibility',
      numericValue: kpis.skillCompatibilityPercent,
      suffix: '%',
      icon: Layers,
      to: '/skills',
    },
    {
      label: 'Latest Assessment',
      numericValue: kpis.latestAssessmentScore,
      suffix: '%',
      icon: ClipboardCheck,
      to: '/assessments',
    },
    {
      label: 'Latest Interview',
      numericValue: kpis.latestInterviewScore,
      suffix: '/100',
      icon: MessageSquare,
      to: '/interviews',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Career Command Center"
        title="Career Dashboard"
        description={
          <span>
            Target Role:{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {data.targetRole?.title || 'Select in Settings'}
            </span>
          </span>
        }
        actions={
          <>
            <Link
              to="/applications"
              className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
            >
              <Briefcase className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
              <span>Tracked Applications: {kpis.totalApplications || 0}</span>
            </Link>
            <Button asChild size="sm">
              <Link to="/resumes">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload Resume
              </Link>
            </Button>
          </>
        }
      />

      {/* Bento KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const hasValue = card.numericValue !== null && card.numericValue !== undefined;

          return (
            <Link key={card.label} to={card.to} className="group">
              <Card hoverable className="transition-colors group-hover:border-[var(--primary)]/60">
                <CardContent className="flex items-center justify-between p-4 sm:p-5">
                  <div>
                    <p className="text-xs font-medium text-[var(--text-secondary)]">{card.label}</p>
                    <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                      {hasValue ? (
                        <CountUp
                          to={Number(card.numericValue)}
                          duration={0.55}
                          trigger="load"
                          suffix={card.suffix}
                        />
                      ) : (
                        <span className="text-sm font-semibold text-[var(--text-muted)]">
                          Not Evaluated
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--primary-text)]">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <ReadinessBreakdown readiness={data.readiness} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <ReadinessTrendChart history={data.readinessHistory || []} />
        </div>

        <div className="min-w-0 space-y-6 lg:col-span-5">
          {/* Next Best Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Next Best Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(data.readiness?.nextBestActions || []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  Upload a resume or select a target role to generate tailored next steps.
                </p>
              ) : (
                (data.readiness?.nextBestActions || []).map((act) => (
                  <Link
                    key={act.id}
                    to={act.actionPath}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--border-default)] p-3 text-xs transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--text-primary)]">{act.title}</p>
                      <p className="mt-0.5 text-[var(--text-secondary)]">{act.reason}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* Learning Progress */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span>Learning Progress</span>
                <Link
                  to="/roadmap"
                  className="text-xs font-medium text-[var(--primary-text)] hover:underline"
                >
                  View Roadmap
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.learningProgress ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      {data.learningProgress.durationDays}-day roadmap
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                      {data.learningProgress.completedTasksCount}/
                      {data.learningProgress.totalTasksCount} (
                      {data.learningProgress.percentComplete}%)
                    </span>
                  </div>
                  <ProgressBar
                    value={data.learningProgress.percentComplete}
                    tone="primary"
                    size="md"
                  />
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  Generate a 30/60/90-day roadmap to track daily study progress.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Matched Jobs & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>Top Opportunities</span>
              <Link
                to="/jobs"
                className="text-xs font-medium text-[var(--primary-text)] hover:underline"
              >
                Explore All
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data.matchedJobs || []).length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Browse internships and jobs to view role-matched opportunities.
              </p>
            ) : (
              (data.matchedJobs || []).map((job) => (
                <Link
                  key={job.id}
                  to="/jobs"
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border-default)] p-3 text-xs transition-colors hover:bg-[var(--bg-elevated)]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--text-primary)]">{job.title}</p>
                    <p className="text-[var(--text-secondary)]">
                      {job.companyName} · {job.workMode}
                    </p>
                  </div>
                  {typeof job.compatibilityScore === 'number' ? (
                    <Badge variant="accent" className="shrink-0 font-mono">
                      {job.compatibilityScore}% Match
                    </Badge>
                  ) : job.isDemoData ? (
                    <Badge variant="info" className="shrink-0">
                      Demo Data
                    </Badge>
                  ) : null}
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data.recentActivity || []).length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No recent notifications yet.</p>
            ) : (
              data.recentActivity.map((item) => (
                <Link
                  key={item.id}
                  to={item.actionUrl}
                  className="flex items-start gap-2.5 rounded-[10px] border border-[var(--border-default)] p-3 text-xs transition-colors hover:bg-[var(--bg-elevated)]"
                >
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">{item.title}</p>
                    <p className="text-[var(--text-secondary)]">{item.message}</p>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
