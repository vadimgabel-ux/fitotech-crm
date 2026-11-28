import { cn } from '@/lib/cn';
import { forwardRef, type InputHTMLAttributes } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, Props>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full h-11 px-3 rounded-lg border border-neutral-300 bg-white text-[15px]',
      'placeholder:text-neutral-500',
      'focus:outline-none focus:border-brand-500',
      'focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1',
      'disabled:bg-neutral-50 disabled:text-neutral-500',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';
