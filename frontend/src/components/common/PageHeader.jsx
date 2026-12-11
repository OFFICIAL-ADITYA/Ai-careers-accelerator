import { cn } from '../../lib/utils.js';

/**
 * Consistent page-level header matching Linear/Vercel workspace hierarchy.
 */
export function PageHeader({ eyebrow, title, description, badge, actions, className = '' }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-b border-[var(--border-default)] pb-5 sm:flex-row sm:items-end sm:justify-between',
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="text-xs font-medium tracking-wide text-[var(--primary-text)] uppercase">
            {eyebrow}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          {badge}
        </div>
        {description ? (
          <p className="max-w-2xl text-sm text-[var(--text-secondary)]">{description}</p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">{actions}</div>
      ) : null}
    </div>
  );
}
