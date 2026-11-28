import type { ReactNode, SelectHTMLAttributes } from 'react';
import { RiArrowDownSLine } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Select [1.1] on a native <select>, so keyboard and screen
   readers work without extra code. md 40 · sm 36 · 2xs 28 · inline (no box). */
const sizes = {
  md: 'h-10 rounded-10 text-paragraph-sm text-text-strong-950 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 hover:bg-bg-weak-50',
  sm: 'h-9 rounded-lg text-paragraph-sm text-text-sub-600 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 hover:bg-bg-weak-50',
  '2xs': 'h-7 rounded-lg text-label-sm text-text-sub-600 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 hover:bg-bg-weak-50 hover:text-text-strong-950',
  inline: 'h-5 bg-transparent text-label-xs text-text-sub-600 hover:text-text-strong-950',
} as const;

const iconPad = { md: 'pl-9', sm: 'pl-9', '2xs': 'pl-7', inline: 'pl-5' } as const;
const plainPad = { md: 'pl-3', sm: 'pl-2.5', '2xs': 'pl-2', inline: 'pl-0' } as const;
const rightPad = { md: 'pr-9', sm: 'pr-8', '2xs': 'pr-7', inline: 'pr-5' } as const;

export function Select({
  icon,
  options,
  size = 'md',
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & {
  icon?: ReactNode;
  options: readonly string[];
  size?: keyof typeof sizes;
}) {
  const small = size === '2xs' || size === 'inline';
  return (
    <div className={cn('relative inline-flex', className)}>
      {icon && (
        <span
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-y-1/2 text-text-sub-600',
            size === 'md' ? 'left-2.5 [&>svg]:size-5' : size === 'sm' ? 'left-2 text-text-soft-400 [&>svg]:size-5' : size === '2xs' ? 'left-2 [&>svg]:size-4' : 'left-0 [&>svg]:size-4',
          )}
        >
          {icon}
        </span>
      )}
      <select
        className={cn(
          'w-full cursor-pointer appearance-none bg-bg-white-0 outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40',
          sizes[size],
          icon ? iconPad[size] : plainPad[size],
          rightPad[size],
        )}
        {...props}
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <RiArrowDownSLine
        className={cn(
          'pointer-events-none absolute top-1/2 -translate-y-1/2 text-text-sub-600',
          small ? 'right-1 size-4' : 'right-2 size-5',
        )}
      />
    </div>
  );
}
