'use client';

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { RiErrorWarningFill } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Text Input [1.1]: label, 40px field (36px small), hint below.
   invalid turns the ring red; a hint shown while invalid becomes the error. */
type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  label?: string;
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
  hint?: ReactNode;
  invalid?: boolean;
  size?: 'md' | 'sm';
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, required, leadingIcon, trailing, hint, invalid = false, size = 'md', className, id, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {label && (
        <label htmlFor={inputId} className="flex gap-px text-label-sm text-text-strong-950">
          {label}
          {required && <span className="text-primary-base">*</span>}
        </label>
      )}
      <div
        className={cn(
          'group flex w-full items-center gap-2 bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out',
          'hover:bg-bg-weak-50 hover:shadow-none hover:ring-transparent',
          'focus-within:bg-bg-white-0 focus-within:ring-stroke-strong-950',
          'has-[:disabled]:pointer-events-none has-[:disabled]:bg-bg-weak-50 has-[:disabled]:shadow-none has-[:disabled]:ring-transparent',
          size === 'md' ? 'h-10 rounded-10 px-3' : 'h-9 rounded-lg px-2.5',
          invalid && 'ring-state-error hover:ring-state-error focus-within:ring-state-error',
        )}
      >
        {leadingIcon && (
          <span
            className={cn(
              'flex shrink-0 text-text-soft-400 group-focus-within:text-text-sub-600 [&>svg]:size-5',
              invalid && 'text-state-error group-focus-within:text-state-error',
            )}
          >
            {leadingIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? hintId : undefined}
          className="h-full w-full min-w-0 bg-transparent text-paragraph-sm text-text-strong-950 outline-none placeholder:text-text-soft-400"
          {...props}
        />
        {trailing}
      </div>
      {hint && (
        <p
          id={hintId}
          className={cn('flex items-center gap-1 text-paragraph-xs', invalid ? 'text-state-error' : 'text-text-sub-600')}
        >
          {invalid && <RiErrorWarningFill className="size-4 shrink-0" />}
          {hint}
        </p>
      )}
    </div>
  );
});
