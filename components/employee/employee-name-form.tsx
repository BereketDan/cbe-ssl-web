'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import type { EmployeeName } from '@/lib/employee-record';

type FormState = EmployeeName & { error?: string };

export function EmployeeNameForm({ initialName, action, cancelHref }: {
  initialName: EmployeeName;
  action: (previous: FormState, form: FormData) => Promise<FormState>;
  cancelHref: string;
}) {
  const [state, submit, pending] = useActionState<FormState, FormData>(action, initialName);

  return (
    <form action={submit} className="mt-5 space-y-4" aria-busy={pending}>
      <input type="hidden" name="revision" value={state.revision} />
      {([
        ['firstName', 'First name', 'given-name', true],
        ['middleName', 'Middle name (optional)', 'additional-name', false],
        ['lastName', 'Last name', 'family-name', true],
      ] as const).map(([field, label, autocomplete, required]) => (
        <label key={field} className="block text-label-sm">
          {label}
          <input name={field} defaultValue={state[field] ?? ''} autoComplete={autocomplete} required={required}
            maxLength={100} readOnly={pending}
            className="mt-1 block min-h-11 w-full rounded-lg border border-stroke-soft-200 bg-bg-white-0 px-3 text-paragraph-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-base" />
        </label>
      ))}
      {state.error && <p role="alert" className="text-paragraph-sm text-state-error">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending}
          className="min-h-11 rounded-lg bg-primary-base px-4 text-label-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base disabled:opacity-60">
          {pending ? 'Saving…' : 'Save name'}
        </button>
        <Link href={cancelHref} className="inline-flex min-h-11 items-center text-label-sm text-primary-base underline">Cancel</Link>
      </div>
    </form>
  );
}
