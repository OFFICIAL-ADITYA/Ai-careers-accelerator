import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Kanban, List, Plus, Trash2 } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { useToast } from '../../components/common/ToastContext.jsx';
import { cn } from '../../lib/utils.js';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import {
  createApplication,
  deleteApplication,
  fetchApplications,
  updateApplication,
} from './applicationsApi.js';

export const STATUS_COLUMNS = [
  { id: 'saved', label: 'Saved' },
  { id: 'applied', label: 'Applied' },
  { id: 'interview_scheduled', label: 'Interview' },
  { id: 'shortlisted', label: 'Shortlisted' },
  { id: 'offer_received', label: 'Offer' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'withdrawn', label: 'Withdrawn' },
];

export default function ApplicationsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState('kanban');
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [initialStatus, setInitialStatus] = useState('applied');
  const [notes, setNotes] = useState('');

  const appsQuery = useQuery({
    queryKey: ['applications'],
    queryFn: () => fetchApplications(),
  });

  const createMutation = useMutation({
    mutationFn: createApplication,
    onSuccess: () => {
      setCompanyName('');
      setRoleTitle('');
      setNotes('');
      toast({ title: 'Application tracked', variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateApplication(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteApplication,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
  });

  const apps = appsQuery.data || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pipeline Management"
        title="Application Tracker"
        description="Manage job and internship applications across all 7 stages with keyboard-accessible status updates and transition history."
        actions={
          <div className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                viewMode === 'kanban'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              <Kanban className="h-4 w-4" aria-hidden="true" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              <List className="h-4 w-4" aria-hidden="true" />
              List
            </button>
          </div>
        }
      />

      {/* Add Application Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            Track New Application
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 md:grid-cols-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!companyName.trim() || !roleTitle.trim()) return;
              createMutation.mutate({
                companyName: companyName.trim(),
                roleTitle: roleTitle.trim(),
                status: initialStatus,
                notes: notes.trim() || undefined,
              });
            }}
          >
            <div className="space-y-1">
              <Label htmlFor="app-company-input" className="text-xs">
                Company
              </Label>
              <Input
                id="app-company-input"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g., Northstar Labs"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-role-input" className="text-xs">
                Role Title
              </Label>
              <Input
                id="app-role-input"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g., Backend Intern"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-status-select" className="text-xs">
                Stage
              </Label>
              <select
                id="app-status-select"
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-sm text-[var(--text-primary)]"
              >
                {STATUS_COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-notes-input" className="text-xs">
                Notes (Optional)
              </Label>
              <Input
                id="app-notes-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Referral, OA date..."
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                Add Card
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {appsQuery.isLoading ? (
        <SkeletonCard lines={4} />
      ) : appsQuery.isError ? (
        <ErrorState title="Could not load applications" onRetry={() => appsQuery.refetch()} />
      ) : apps.length === 0 ? (
        <EmptyState
          title="No tracked applications yet"
          description="Add your first internship or job application above to monitor stages on the Kanban board."
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {STATUS_COLUMNS.map((col) => {
            const colItems = apps.filter((a) => a.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const droppedId = e.dataTransfer.getData('text/plain');
                  if (droppedId) {
                    updateMutation.mutate({ id: droppedId, payload: { status: col.id } });
                  }
                }}
                className="min-w-[210px] rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-elevated)]/40 p-3"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
                    {col.label}
                  </span>
                  <Badge variant="outline">{colItems.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {colItems.map((item) => (
                    <Card
                      key={item.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', item.id)}
                    >
                      <CardContent className="space-y-2 p-3 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[var(--text-primary)]">
                              {item.roleTitle}
                            </p>
                            <p className="text-[var(--text-secondary)]">{item.companyName}</p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${item.companyName}`}
                            onClick={() => deleteMutation.mutate(item.id)}
                            className="text-[var(--danger-text)] hover:opacity-80"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        {item.notes ? (
                          <p className="line-clamp-2 text-[var(--text-muted)]">{item.notes}</p>
                        ) : null}

                        <select
                          aria-label={`Change stage for ${item.companyName}`}
                          value={item.status}
                          onChange={(e) =>
                            updateMutation.mutate({
                              id: item.id,
                              payload: { status: e.target.value },
                            })
                          }
                          className="h-7 w-full rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 text-[11px] text-[var(--text-primary)]"
                        >
                          {STATUS_COLUMNS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="divide-y divide-[var(--border-default)] p-0">
            {apps.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{item.roleTitle}</p>
                  <p className="text-xs text-[var(--text-secondary)]">{item.companyName}</p>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    aria-label={`List stage for ${item.companyName}`}
                    value={item.status}
                    onChange={(e) =>
                      updateMutation.mutate({
                        id: item.id,
                        payload: { status: e.target.value },
                      })
                    }
                    className="h-8 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs"
                  >
                    {STATUS_COLUMNS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteMutation.mutate(item.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--danger-text)]" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
