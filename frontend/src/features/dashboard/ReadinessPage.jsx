import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { ReadinessBreakdown } from './ReadinessBreakdown.jsx';
import { ReadinessTrendChart } from './ReadinessTrendChart.jsx';
import {
  fetchCareerReadiness,
  fetchReadinessHistory,
  recalculateCareerReadiness,
} from './readinessApi.js';

export default function ReadinessPage() {
  const queryClient = useQueryClient();

  const crsQuery = useQuery({
    queryKey: ['career-readiness'],
    queryFn: fetchCareerReadiness,
  });

  const historyQuery = useQuery({
    queryKey: ['career-readiness-history'],
    queryFn: () => fetchReadinessHistory(30),
  });

  const recalcMutation = useMutation({
    mutationFn: recalculateCareerReadiness,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career-readiness'] });
      queryClient.invalidateQueries({ queryKey: ['career-readiness-history'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Career Readiness Score
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Transparent weighted preparation index across resume, skills, assessments, and mock
            interviews.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={recalcMutation.isPending}
          onClick={() => recalcMutation.mutate()}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${recalcMutation.isPending ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Recalculate Now
        </Button>
      </div>

      {crsQuery.isLoading ? (
        <SkeletonCard lines={5} />
      ) : crsQuery.isError ? (
        <ErrorState title="Could not load readiness report" onRetry={() => crsQuery.refetch()} />
      ) : (
        <>
          <ReadinessBreakdown readiness={crsQuery.data} />
          <ReadinessTrendChart history={historyQuery.data || []} />

          {(crsQuery.data?.nextBestActions || []).length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recommended Next Best Actions</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                {crsQuery.data.nextBestActions.map((act) => (
                  <Link
                    key={act.id}
                    to={act.actionPath}
                    className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border-default)] p-3.5 transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {act.title}
                        </span>
                        <Badge variant={act.priority === 'high' ? 'danger' : 'accent'}>
                          {act.priority}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">{act.reason}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
