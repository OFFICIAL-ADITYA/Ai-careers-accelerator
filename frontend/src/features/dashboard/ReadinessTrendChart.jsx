import {
  CartesianGrid,
  Line,
  LineChart,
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
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Readiness Progression Trend</CardTitle>
        <CardDescription>
          Chronological Career Preparation Readiness score snapshots across completed milestones.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No historical readiness snapshots recorded yet.
          </p>
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height={240} minWidth={200}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="label" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
