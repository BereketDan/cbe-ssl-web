'use client';

import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { RiArrowDownSLine, RiErrorWarningFill } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Select [1.1] as a form field: label with the purple required
   mark, 40px box with a leading icon, chevron on the right, hint or error
   below. Matches Text Input [1.1] so the two sit side by side in a form. */
export function FieldSelect({
  label,
  required,
  icon,
  placeholder,
  options,
  invalid = false,
  hint,
  className,
  id,
  value,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  label: string;
  icon?: ReactNode;
  placeholder: string;
  options: readonly string[];
  invalid?: boolean;
  hint?: ReactNode;
}) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const hintId = `${selectId}-hint`;
  const empty = value === '' || value === undefined;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={selectId} className="flex gap-px text-label-sm text-text-strong-950">
        {label}
        {required && <span className="text-primary-base">*</span>}
      </label>
      <div
        className={cn(
          'group relative flex h-10 w-full items-center rounded-10 bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out',
          'hover:bg-bg-weak-50 hover:shadow-none hover:ring-transparent focus-within:bg-bg-white-0 focus-within:ring-stroke-strong-950',
          'has-[:disabled]:pointer-events-none has-[:disabled]:bg-bg-weak-50 has-[:disabled]:shadow-none has-[:disabled]:ring-transparent',
          invalid && 'ring-state-error hover:ring-state-error focus-within:ring-state-error',
        )}
      >
        {icon && (
          <span
            className={cn(
              'pointer-events-none absolute left-3 flex text-text-soft-400 group-focus-within:text-text-sub-600 [&>svg]:size-5',
              invalid && 'text-state-error',
            )}
          >
            {icon}
          </span>
        )}
        <select
          id={selectId}
          required={required}
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? hintId : undefined}
          className={cn(
            'h-full w-full cursor-pointer appearance-none bg-transparent pr-9 text-paragraph-sm outline-none disabled:cursor-not-allowed',
            icon ? 'pl-10' : 'pl-3',
            empty ? 'text-text-soft-400' : 'text-text-strong-950',
          )}
          {...props}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((o) => (
            <option key={o} value={o} className="text-text-strong-950">
              {o}
            </option>
          ))}
        </select>
        <RiArrowDownSLine aria-hidden className="pointer-events-none absolute right-2.5 size-5 text-text-sub-600" />
      </div>
      {hint && (
        <p id={hintId} className={cn('flex items-center gap-1 text-paragraph-xs', invalid ? 'text-state-error' : 'text-text-sub-600')}>
          {invalid && <RiErrorWarningFill className="size-4 shrink-0" />}
          {hint}
        </p>
      )}
    </div>
  );
}
