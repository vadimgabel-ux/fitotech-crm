import { cn } from '@/lib/cn';
import { forwardRef, type ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

// White on brand-700 is 5.02:1 — it passes AA for the 15 px semibold label.
// The old brand-600 → emerald-500 gradient was 3.30:1 falling to 2.54:1 and
// failed on every screen; the gradient survives only as a decorative fill
// (`.brand-gradient`), never behind text.
const variants: Record<Variant, string> = {
  primary:
    'bg-brand-700 text-white shadow-lg shadow-brand-700/20 hover:bg-brand-800 hover:shadow-brand-700/30 motion-safe:hover:scale-[1.02] motion-reduce:transform-none disabled:opacity-60 disabled:hover:bg-brand-700 disabled:hover:scale-100 disabled:shadow-none',
  secondary:
    'bg-white text-gray-700 border border-gray-200 hover:border-brand-400 hover:text-brand-700 disabled:text-gray-500',
  ghost: 'text-gray-700 hover:bg-brand-50/60',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:opacity-60',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-12 px-6 text-base',
};

export const Button = forwardRef<HTMLButtonElement, Props>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold',
        'motion-safe:transition-all disabled:cursor-not-allowed',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
