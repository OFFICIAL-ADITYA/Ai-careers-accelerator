import { ProgressBar } from '../../components/common/ProgressBar.jsx';
import { ScoreRing } from '../../components/common/ScoreRing.jsx';
import SpotlightCard from '../../components/react-bits/SpotlightCard.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import { useTheme } from '../../hooks/useTheme.js';

const PILLAR_META = [
  { key: 'ats', label: 'ATS Resume Compatibility', weightPct: '25%' },
  { key: 'skillCompatibility', label: 'Skill Compatibility', weightPct: '30%' },
  { key: 'assessment', label: 'Assessment Performance', weightPct: '20%' },
  { key: 'interview', label: 'Mock Interview Score', weightPct: '15%' },
  { key: 'portfolio', label: 'Portfolio / GitHub Score', weightPct: '10%' },
];

export function ReadinessBreakdown({ readiness }) {
  const { isDark } = useTheme();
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
        <SpotlightCard
          theme={isDark ? 'dark' : 'light'}
          spotlightColor={isDark ? 'rgba(129, 140, 248, 0.22)' : 'rgba(79, 70, 229, 0.12)'}
          borderGlow={0.35}
          className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-elevated)]/45 p-5 md:col-span-4"
        >
          <ScoreRing score={readiness?.readinessScore} label="Readiness Index" size={124} />
          <p className="mt-3 text-center text-xs text-[var(--text-secondary)]">
            {readiness?.evaluatedWeightSum
              ? `Calculated from ${Math.round(readiness.evaluatedWeightSum * 100)}% evaluated weights`
              : 'Complete at least one pillar to compute provisional score'}
          </p>
        </SpotlightCard>

        <div className="space-y-3 md:col-span-8">
          {PILLAR_META.map(({ key, label, weightPct }) => {
            const p = pillars[key] || { evaluated: false, score: null };
            const isEvaluated = Boolean(p.evaluated && p.score !== null);
            const tone = p.score >= 80 ? 'success' : p.score >= 55 ? 'primary' : 'warning';

            return (
              <div
                key={key}
                className="space-y-2 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-[var(--text-primary)]">
                    {label}{' '}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      ({weightPct})
                    </span>
                  </span>
                  {isEvaluated ? (
                    <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                      {p.score} / 100
                    </span>
                  ) : (
                    <Badge variant="outline">Not Evaluated</Badge>
                  )}
                </div>

                {isEvaluated ? <ProgressBar value={p.score} tone={tone} size="sm" /> : null}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
