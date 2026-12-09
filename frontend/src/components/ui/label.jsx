import { forwardRef } from 'react';
import { cn } from '../../lib/utils.js';

export const Label = forwardRef(({ className, ...props }, ref) => (
  // eslint-disable-next-line jsx-a11y/label-has-associated-control
  <label
    ref={ref}
    className={cn('text-sm font-medium leading-none text-[var(--text-primary)]', className)}
    {...props}
  />
));
Label.displayName = 'Label';
