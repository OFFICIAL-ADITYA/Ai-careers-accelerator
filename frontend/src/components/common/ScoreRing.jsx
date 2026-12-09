import { cn } from '../../lib/utils.js';

export function ScoreRing({ score, label, size = 96, className }) {
  const isEvaluated = typeof score === 'number' && !Number.isNaN(score);
  const clamped = isEvaluated ? Math.max(0, Math.min(100, score)) : 0;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor = !isEvaluated
    ? 'var(--text-muted)'
    : clamped >= 80
      ? 'var(--success-text)'
      : clamped >= 55
        ? 'var(--primary)'
        : 'var(--warning-text)';

  return (
    <div className={cn('inline-flex flex-col items-center gap-1.5', className)}>
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--border-default)"
            strokeWidth={strokeWidth}
          />
          {isEvaluated ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
            />
          ) : null}
        </svg>
        <span className="font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)]">
          {isEvaluated ? Math.round(clamped) : '—'}
        </span>
      </div>
      {label ? (
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      ) : null}
    </div>
  );
}
