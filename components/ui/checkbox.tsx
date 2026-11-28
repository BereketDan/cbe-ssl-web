'use client';

import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { RiCheckLine } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Checkbox Label [1.1]: 16px box, 4px radius, soft ring; purple
   with a white tick when checked. The tick pops in. */
export function Checkbox({ label, className, id, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode }) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <label htmlFor={inputId} className={cn('group flex cursor-pointer items-center gap-2 text-paragraph-sm text-text-strong-950', className)}>
      <span className="relative flex size-4 shrink-0">
        <input id={inputId} type="checkbox" className="peer absolute inset-0 cursor-pointer opacity-0" {...props} />
        <span
          aria-hidden
          className={cn(
            'flex size-4 items-center justify-center rounded bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-sub-300 transition duration-200 ease-out',
            'group-hover:ring-stroke-strong-950/40 peer-checked:bg-primary-base peer-checked:ring-primary-base peer-focus-visible:ring-2 peer-focus-visible:ring-primary-base/40',
            'peer-disabled:bg-bg-weak-50 peer-disabled:ring-stroke-soft-200 [&>svg]:scale-0 peer-checked:[&>svg]:scale-100',
          )}
        >
          <RiCheckLine className="size-3 text-text-white-0 transition-transform duration-200 ease-out" />
        </span>
      </span>
      <span className="min-w-0">{label}</span>
    </label>
  );
}
