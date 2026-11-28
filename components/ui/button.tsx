import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/* Align UI Buttons [1.1]. Heights and padding are the library's:
   Medium 40 · Small 36 · XSmall 32 · 2XSmall 28. */
const sizes = {
  md: 'h-10 gap-1 rounded-10 px-2.5',
  sm: 'h-9 gap-1 rounded-lg px-2',
  xs: 'h-8 gap-0.5 rounded-lg px-1.5',
  '2xs': 'h-7 gap-0.5 rounded-lg px-1.5',
} as const;

const variants = {
  primary: 'bg-primary-base text-text-white-0 hover:bg-primary-darker',
  'neutral-stroke':
    'bg-bg-white-0 text-text-sub-600 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 hover:bg-bg-weak-50 hover:text-text-strong-950 hover:shadow-none hover:ring-transparent',
  'neutral-ghost': 'bg-transparent text-text-sub-600 hover:bg-bg-weak-50 hover:text-text-strong-950',
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export function buttonClass({
  variant = 'primary',
  size = 'md',
  iconOnly = false,
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; iconOnly?: boolean; className?: string } = {}) {
  return cn(
    'inline-flex shrink-0 items-center justify-center whitespace-nowrap text-label-sm outline-none transition duration-200 ease-out active:scale-[0.98]',
    'focus-visible:ring-2 focus-visible:ring-primary-base/40',
    'disabled:pointer-events-none disabled:bg-bg-weak-50 disabled:text-text-disabled-300 disabled:shadow-none disabled:ring-transparent',
    '[&>svg]:size-5 [&>svg]:shrink-0',
    sizes[size],
    iconOnly && 'aspect-square px-0',
    variants[variant],
    className,
  );
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, iconOnly, className, type = 'button', ...props },
  ref,
) {
  return <button ref={ref} type={type} className={buttonClass({ variant, size, iconOnly, className })} {...props} />;
});
