import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-xs font-medium leading-4 transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
        accent: 'bg-[var(--accent-soft)] text-[var(--primary-text)]',
        success: 'bg-[var(--success-bg)] text-[var(--success-text)]',
        warning: 'bg-[var(--warning-bg)] text-[var(--warning-text)]',
        danger: 'bg-[var(--danger-bg)] text-[var(--danger-text)]',
        info: 'bg-[var(--info-bg)] text-[var(--info-text)]',
        outline: 'border border-[var(--border-default)] text-[var(--text-secondary)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
