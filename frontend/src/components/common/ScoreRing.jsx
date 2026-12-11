import { cn } from '../../lib/utils.js';
import CountUp from '../react-bits/CountUp.jsx';

export function ScoreRing({ score, label, size = 96, animated = true, className }) {
  const isEvaluated = typeof score === 'number' && !Number.isNaN(score);
  const clamped = isEvaluated ? Math.max(0, Math.min(100, score)) : 0;
  const rounded = Math.round(clamped);
  const strokeWidth = size >= 110 ? 9 : 8;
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

  const textSizeClass = size >= 112 ? 'text-2xl' : size >= 88 ? 'text-lg' : 'text-sm';

  return (
    <div className={cn('inline-flex flex-col items-center gap-1.5', className)}>
      <div
        className="relative shrink-0"
        style={{ width: size, height: size }}
        role="img"
        aria-label={
          label ? `${label}: ${isEvaluated ? `${rounded} out of 100` : 'Not evaluated'}` : undefined
        }
      >
        <svg width={size} height={size} className="block -rotate-90" aria-hidden="true">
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
              className="transition-[stroke-dashoffset] duration-700 ease-out"
            />
          ) : null}
        </svg>
        <span
          className={cn(
            'pointer-events-none absolute inset-0 flex items-center justify-center font-mono tabular-nums font-semibold text-[var(--text-primary)]',
            textSizeClass
          )}
        >
          {isEvaluated ? (
            animated ? (
              <CountUp to={rounded} duration={0.9} trigger="load" />
            ) : (
              rounded
            )
          ) : (
            '—'
          )}
        </span>
      </div>
      {label ? (
        <span className="text-center text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </span>
      ) : null}
    </div>
  );
}
