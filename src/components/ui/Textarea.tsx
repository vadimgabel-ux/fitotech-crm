import { cn } from '@/lib/cn';
import { forwardRef, type TextareaHTMLAttributes } from 'react';

type Props = TextareaHTMLAttributes<HTMLTextAreaElement>;

// Free text over one line gets a real textarea, never an <Input> squeezed to
// one line (ui-guidelines §6). Same border, radius, focus ring and 15 px text
// as Input, so a form does not change texture half way down.
export const Textarea = forwardRef<HTMLTextAreaElement, Props>(
  ({ className, rows = 3, ...props }, ref) => (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        'w-full px-3 py-2.5 rounded-lg border border-neutral-300 bg-white text-[15px] leading-relaxed',
        'placeholder:text-neutral-500',
        'focus:outline-none focus:border-brand-500',
        'focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1',
        'disabled:bg-neutral-50 disabled:text-neutral-500',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
