import { forwardRef } from 'react';
import { cn } from '../../lib/utils.js';

export const Input = forwardRef(({ className, type = 'text', error, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    aria-invalid={Boolean(error) || undefined}
    className={cn(
      'flex h-9 w-full rounded-[8px] border bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50',
      error ? 'border-[var(--danger-text)]' : 'border-[var(--border-default)]',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = forwardRef(({ className, error, ...props }, ref) => (
  <textarea
    ref={ref}
    aria-invalid={Boolean(error) || undefined}
    className={cn(
      'flex min-h-[96px] w-full rounded-[8px] border bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50',
      error ? 'border-[var(--danger-text)]' : 'border-[var(--border-default)]',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
