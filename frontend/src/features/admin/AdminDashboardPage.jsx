import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Cpu, MessageSquareWarning, ShieldCheck, Users } from 'lucide-react';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { cn } from '../../lib/utils.js';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import {
  fetchAdminAnalytics,
  fetchAdminAuditLogs,
  fetchAdminFeedback,
  fetchAdminUsers,
  updateAdminFeedback,
  updateAdminUser,
} from './adminApi.js';

export default function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');
  const [auditReason, setAuditReason] = useState('Routine moderation review');
  const [actionMsg, setActionMsg] = useState('');

  const analyticsQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: fetchAdminAnalytics,
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => fetchAdminUsers(),
    enabled: activeTab === 'users',
  });

  const feedbackQuery = useQuery({
    queryKey: ['admin-feedback'],
    queryFn: () => fetchAdminFeedback(),
    enabled: activeTab === 'feedback',
  });

  const auditQuery = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => fetchAdminAuditLogs(),
    enabled: activeTab === 'audit',
  });

  const userMutation = useMutation({
    mutationFn: ({ id, payload }) => updateAdminUser(id, payload),
    onSuccess: () => {
      setActionMsg('User update saved and written to immutable audit_logs.');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: ({ id, payload }) => updateAdminFeedback(id, payload),
    onSuccess: () => {
      setActionMsg('Feedback ticket updated and audited.');
      queryClient.invalidateQueries({ queryKey: ['admin-feedback'] });
    },
  });

  const totals = analyticsQuery.data?.totals || {};
  const aiUsage = analyticsQuery.data?.aiUsage || {};

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Governance"
        title="Admin Console"
        description="Audited user governance, AI token telemetry, feedback triage, and immutable system audit logs."
        actions={
          <div className="inline-flex flex-wrap rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            {[
              { id: 'overview', label: 'Analytics' },
              { id: 'users', label: 'Users' },
              { id: 'feedback', label: 'Feedback' },
              { id: 'audit', label: 'Audit Logs' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActionMsg('');
                  setActiveTab(tab.id);
                }}
                className={cn(
                  'rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                  activeTab === tab.id
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      {actionMsg ? (
        <p role="status" className="text-sm font-medium text-[var(--success-text)]">
          {actionMsg}
        </p>
      ) : null}

      {activeTab === 'overview' ? (
        analyticsQuery.isLoading ? (
          <SkeletonCard lines={4} />
        ) : analyticsQuery.isError ? (
          <ErrorState
            title="Failed to load admin analytics"
            onRetry={() => analyticsQuery.refetch()}
          />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-[var(--text-secondary)]">Active Users</p>
                    <p className="mt-1 font-mono text-xl font-semibold">{totals.users ?? 0}</p>
                  </div>
                  <Users className="h-5 w-5 text-[var(--primary)]" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-[var(--text-secondary)]">Resumes & Interviews</p>
                    <p className="mt-1 font-mono text-xl font-semibold">
                      {(totals.resumes ?? 0) + (totals.interviews ?? 0)}
                    </p>
                  </div>
                  <Activity className="h-5 w-5 text-[var(--primary)]" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-[var(--text-secondary)]">LLM Calls Logged</p>
                    <p className="mt-1 font-mono text-xl font-semibold">
                      {aiUsage.totalCalls ?? 0}
                    </p>
                  </div>
                  <Cpu className="h-5 w-5 text-[var(--primary)]" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-[var(--text-secondary)]">Open Feedback</p>
                    <p className="mt-1 font-mono text-xl font-semibold">
                      {totals.openFeedback ?? 0}
                    </p>
                  </div>
                  <MessageSquareWarning className="h-5 w-5 text-[var(--warning-text)]" />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">AI Token Consumption by Feature</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {(aiUsage.byFeature || []).length === 0 ? (
                  <p className="text-[var(--text-secondary)]">
                    No external LLM telemetry logged yet.
                  </p>
                ) : (
                  aiUsage.byFeature.map((f) => (
                    <div
                      key={f.feature}
                      className="flex items-center justify-between rounded-[8px] border border-[var(--border-default)] px-3 py-2"
                    >
                      <span className="font-semibold">{f.feature}</span>
                      <span className="font-mono">
                        {f.calls} calls · {f.totalTokens} tokens · {f.errors} errors
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )
      ) : activeTab === 'users' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">User Governance (Reason Required)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="admin-audit-reason" className="text-xs">
                Mandatory Audit Reason for Status Changes
              </Label>
              <Input
                id="admin-audit-reason"
                value={auditReason}
                onChange={(e) => setAuditReason(e.target.value)}
              />
            </div>

            {usersQuery.isLoading ? (
              <SkeletonCard lines={4} />
            ) : (
              <div className="space-y-2">
                {(usersQuery.data || []).map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border-default)] p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {u.fullName} ({u.email})
                      </p>
                      <div className="mt-1 flex gap-1.5">
                        <Badge variant="accent">{u.role}</Badge>
                        <Badge variant={u.accountStatus === 'active' ? 'success' : 'danger'}>
                          {u.accountStatus}
                        </Badge>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={auditReason.trim().length < 3 || userMutation.isPending}
                      onClick={() =>
                        userMutation.mutate({
                          id: u.id,
                          payload: {
                            accountStatus: u.accountStatus === 'active' ? 'suspended' : 'active',
                            reason: auditReason.trim(),
                          },
                        })
                      }
                    >
                      {u.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : activeTab === 'feedback' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">User Feedback Inbox</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {feedbackQuery.isLoading ? (
              <SkeletonCard lines={3} />
            ) : (
              (feedbackQuery.data || []).map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border-default)] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold">{f.subject}</p>
                    <p className="text-[var(--text-secondary)]">{f.message}</p>
                    <Badge variant="outline" className="mt-1">
                      {f.status}
                    </Badge>
                  </div>
                  {f.status !== 'resolved' ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        feedbackMutation.mutate({
                          id: f.id,
                          payload: { status: 'resolved', reason: auditReason || 'Resolved ticket' },
                        })
                      }
                    >
                      Mark Resolved
                    </Button>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
              Immutable Admin Audit Trail
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {auditQuery.isLoading ? (
              <SkeletonCard lines={4} />
            ) : (
              (auditQuery.data || []).map((log) => (
                <div
                  key={log.id}
                  className="rounded-[8px] border border-[var(--border-default)] p-2.5"
                >
                  <div className="flex justify-between font-semibold">
                    <span>
                      {log.action} ({log.targetType})
                    </span>
                    <span className="font-mono text-[var(--text-muted)]">
                      {log.actorEmail || log.actorRole}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[var(--text-secondary)]">Reason: {log.reason}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
