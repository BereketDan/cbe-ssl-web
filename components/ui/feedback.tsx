import Link from 'next/link';
import type { ComponentProps, HTMLAttributes, ReactNode } from 'react';
import { RiErrorWarningFill } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Badge [1.1]. Medium is 20px; the sidebar count is 16px. */
const tones = {
  'green-lighter': 'bg-state-success-lighter text-state-success',
  'primary-lighter': 'bg-primary-base/10 text-primary-base',
  primary: 'bg-primary-base text-text-white-0',
} as const;

export function Badge({
  tone = 'green-lighter',
  size = 'md',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones; size?: 'md' | 'sm' }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full',
        size === 'md' ? 'h-5 gap-0.5 px-2 text-label-xs' : 'h-4 min-w-4 px-1.5 text-subheading-2xs',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

/* Align UI Link Buttons [1.1], Gray, underlined */
export function LinkButton({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        'text-label-sm text-text-sub-600 underline decoration-text-sub-600/40 underline-offset-[3px] transition duration-200 ease-out',
        'hover:text-text-strong-950 hover:decoration-text-strong-950',
        className,
      )}
      {...props}
    />
  );
}

/* Align UI Alert [1.1], Error · Stroke · XSmall (32) */
export function Alert({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      role="alert"
      className={cn(
        'flex min-h-8 items-center gap-2 rounded-lg bg-bg-white-0 px-2 py-1.5 text-paragraph-xs text-text-strong-950 shadow-custom-md ring-1 ring-inset ring-stroke-soft-200',
        className,
      )}
    >
      <RiErrorWarningFill className="size-4 shrink-0 text-state-error" />
      {children}
    </div>
  );
}
