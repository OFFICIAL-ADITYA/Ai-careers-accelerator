import { cn } from '../../lib/utils.js';

const TONE_MAP = {
  primary: 'bg-[var(--primary)]',
  accent: 'bg-[var(--accent)]',
  success: 'bg-[var(--success-text)]',
  warning: 'bg-[var(--warning-text)]',
  danger: 'bg-[var(--danger-text)]',
};

export function ProgressBar({
  value = 0,
  max = 100,
  tone = 'primary',
  label,
  size = 'md',
  className = '',
}) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(100, (Number(value || 0) / safeMax) * 100));

  return (
    <div
      role="progressbar"
      aria-label={label || 'Completion progress'}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        'w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]',
        size === 'sm' ? 'h-1.5' : 'h-2',
        className
      )}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500 ease-out',
          TONE_MAP[tone] || TONE_MAP.primary
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
