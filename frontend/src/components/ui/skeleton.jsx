import { cn } from '../../lib/utils.js';

export function Skeleton({ className, ...props }) {
  return (
    <div
      className={cn(
        'animate-pulse motion-reduce:animate-none rounded-[8px] bg-[var(--bg-elevated)]',
        className
      )}
      aria-hidden="true"
      {...props}
    />
  );
}
