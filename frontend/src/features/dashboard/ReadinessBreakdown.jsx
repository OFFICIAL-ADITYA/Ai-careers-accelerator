import { ScoreRing } from '../../components/common/ScoreRing.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';

const PILLAR_META = [
  { key: 'ats', label: 'ATS Resume Compatibility', weightPct: '25%' },
  { key: 'skillCompatibility', label: 'Skill Compatibility', weightPct: '30%' },
  { key: 'assessment', label: 'Assessment Performance', weightPct: '20%' },
  { key: 'interview', label: 'Mock Interview Score', weightPct: '15%' },
  { key: 'portfolio', label: 'Portfolio / GitHub Score', weightPct: '10%' },
];

export function ReadinessBreakdown({ readiness }) {
  const pillars = readiness?.pillars || {};
  const isComplete = readiness?.readinessStatus === 'complete';

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Career Preparation Readiness Score</CardTitle>
            <CardDescription className="mt-1">
              {readiness?.disclaimer ||
                'Measures structured career preparation progress across evaluated pillars — not hiring probability.'}
            </CardDescription>
          </div>
          <Badge variant={isComplete ? 'success' : 'warning'}>
            {isComplete ? 'Complete Score' : 'Provisional Readiness'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="grid gap-6 md:grid-cols-12">
        <div className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-elevated)]/40 p-5 md:col-span-4">
          <ScoreRing score={readiness?.readinessScore} label="Readiness Index" size={116} />
          <p className="mt-2 text-center text-xs text-[var(--text-secondary)]">
            {readiness?.evaluatedWeightSum
              ? `Calculated from ${Math.round(readiness.evaluatedWeightSum * 100)}% evaluated weights`
              : 'Complete at least one pillar to compute provisional score'}
          </p>
        </div>

        <div className="space-y-3 md:col-span-8">
          {PILLAR_META.map(({ key, label, weightPct }) => {
            const p = pillars[key] || { evaluated: false, score: null };
            const isEvaluated = Boolean(p.evaluated && p.score !== null);

            return (
              <div
                key={key}
                className="space-y-1.5 rounded-[8px] border border-[var(--border-default)] px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-[var(--text-primary)]">
                    {label} <span className="text-xs text-[var(--text-muted)]">({weightPct})</span>
                  </span>
                  {isEvaluated ? (
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {p.score} / 100
                    </span>
                  ) : (
                    <Badge variant="outline">Not Evaluated</Badge>
                  )}
                </div>

                {isEvaluated ? (
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full bg-[var(--primary)]"
                      style={{ width: `${Math.min(100, Math.max(0, p.score))}%` }}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
