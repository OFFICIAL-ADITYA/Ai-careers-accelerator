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
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { Badge } from '../../components/ui/badge.jsx';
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
      value: kpis.estimatedAtsScore != null ? `${kpis.estimatedAtsScore}/100` : 'Not Evaluated',
      icon: FileText,
      to: '/resumes',
    },
    {
      label: 'Skill Compatibility',
      value:
        kpis.skillCompatibilityPercent != null
          ? `${kpis.skillCompatibilityPercent}%`
          : 'Not Evaluated',
      icon: Layers,
      to: '/skills',
    },
    {
      label: 'Latest Assessment',
      value:
        kpis.latestAssessmentScore != null ? `${kpis.latestAssessmentScore}%` : 'Not Evaluated',
      icon: ClipboardCheck,
      to: '/assessments',
    },
    {
      label: 'Latest Interview',
      value:
        kpis.latestInterviewScore != null ? `${kpis.latestInterviewScore}/100` : 'Not Evaluated',
      icon: MessageSquare,
      to: '/interviews',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Career Dashboard
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Target Role:{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {data.targetRole?.title || 'Select in Settings'}
            </span>
          </p>
        </div>

        <Link
          to="/applications"
          className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
        >
          <Briefcase className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
          Tracked Applications: {kpis.totalApplications || 0}
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.to}>
              <Card className="transition-colors hover:border-[var(--primary)]">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-[var(--text-secondary)]">{card.label}</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[var(--text-primary)]">
                      {card.value}
                    </p>
                  </div>
                  <Icon className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <ReadinessBreakdown readiness={data.readiness} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ReadinessTrendChart history={data.readinessHistory || []} />
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Next Best Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Next Best Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(data.readiness?.nextBestActions || []).map((act) => (
                <Link
                  key={act.id}
                  to={act.actionPath}
                  className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] p-2.5 text-xs hover:bg-[var(--bg-elevated)]"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{act.title}</p>
                    <p className="text-[var(--text-secondary)]">{act.reason}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                </Link>
              ))}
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
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      {data.learningProgress.durationDays}-day roadmap
                    </span>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {data.learningProgress.completedTasksCount}/
                      {data.learningProgress.totalTasksCount} (
                      {data.learningProgress.percentComplete}
                      %)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full bg-[var(--primary)]"
                      style={{ width: `${data.learningProgress.percentComplete}%` }}
                    />
                  </div>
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
        <Card>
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
            {(data.matchedJobs || []).map((job) => (
              <div
                key={job.id}
                className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--border-default)] p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{job.title}</p>
                  <p className="text-[var(--text-secondary)]">
                    {job.companyName} · {job.workMode}
                  </p>
                </div>
                {typeof job.compatibilityScore === 'number' ? (
                  <Badge variant="accent">{job.compatibilityScore}% Match</Badge>
                ) : job.isDemoData ? (
                  <Badge variant="info">Demo Data</Badge>
                ) : null}
              </div>
            ))}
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
                  className="flex items-start gap-2.5 rounded-[8px] border border-[var(--border-default)] p-2.5 text-xs hover:bg-[var(--bg-elevated)]"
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
