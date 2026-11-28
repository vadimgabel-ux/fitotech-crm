import { cn } from '@/lib/cn';
import { forwardRef, type SelectHTMLAttributes } from 'react';

type Props = SelectHTMLAttributes<HTMLSelectElement>;

export const Select = forwardRef<HTMLSelectElement, Props>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'w-full h-11 px-3 pr-8 rounded-lg border border-neutral-300 bg-white text-[15px]',
      'focus:outline-none focus:border-brand-500',
      'focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1',
      'disabled:bg-neutral-50 disabled:text-neutral-500',
      className,
    )}
    {...props}
  />
));
Select.displayName = 'Select';
