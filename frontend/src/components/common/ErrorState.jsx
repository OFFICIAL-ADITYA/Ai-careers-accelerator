import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button.jsx';
import { cn } from '../../lib/utils.js';

export function ErrorState({
  title = 'Something went wrong',
  message = 'Unable to load this section right now. Please try again.',
  onRetry,
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-[12px] border border-[var(--danger-text)]/30 bg-[var(--danger-bg)]/40 px-6 py-8 text-center',
        className
      )}
    >
      <AlertCircle className="mb-2.5 h-6 w-6 text-[var(--danger-text)]" aria-hidden="true" />
      <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </Button>
      ) : null}
    </div>
  );
}
