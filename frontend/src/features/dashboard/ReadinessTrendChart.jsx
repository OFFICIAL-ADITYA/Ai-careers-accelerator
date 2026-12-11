import { TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';

export function ReadinessTrendChart({ history = [] }) {
  const chartData = history.map((item, idx) => ({
    label: item.recordedAt
      ? new Date(item.recordedAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        })
      : `#${idx + 1}`,
    score: item.readinessScore,
  }));

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          Readiness Progression Trend
        </CardTitle>
        <CardDescription>
          Chronological Career Preparation Readiness score snapshots across completed milestones.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-[var(--border-default)] bg-[var(--bg-elevated)]/30 px-4 py-12 text-center">
            <TrendingUp className="h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
              No historical readiness snapshots recorded yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              Run a resume ATS check or finish an assessment to record your initial readiness trend.
            </p>
          </div>
        ) : (
          <div className="h-[240px] w-full min-w-0 overflow-hidden">
            <ResponsiveContainer width="100%" height={240} minWidth={0}>
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="crsTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="label" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#crsTrendFill)"
                  dot={{ r: 3, fill: '#059669' }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
