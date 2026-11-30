'use client';

import Link from 'next/link';
import { startTransition, useActionState, useState } from 'react';
import type { InputHTMLAttributes } from 'react';

type Option = { id: string; label: string };
export type OnboardingOptions = {
  subsidiaries: Option[];
  branches: (Option & { parentId: string })[];
  positions: Option[];
  grades: Option[];
};
export type OnboardingState = { values: Record<string, string>; error?: string };

const fieldClass = 'mt-1 block min-h-11 w-full rounded-lg border border-stroke-soft-200 bg-bg-white-0 px-3 text-paragraph-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-base';
const employment = ['permanent', 'contract', 'probation', 'secondment'].map(id => ({ id, label: id[0].toUpperCase() + id.slice(1) }));
const sex = ['female', 'male', 'other', 'unspecified'].map(id => ({ id, label: id[0].toUpperCase() + id.slice(1) }));

export function LiveOnboardingForm({ options, action }: {
  options: OnboardingOptions;
  action: (previous: OnboardingState, form: FormData) => Promise<OnboardingState>;
}) {
  const [state, submit, pending] = useActionState<OnboardingState, FormData>(action, { values: {} });
  const [values, setValues] = useState(state.values);
  const subsidiary = values.subsidiary ?? '';
  const employmentType = values.employmentType ?? '';
  const branches = options.branches.filter(item => item.parentId === subsidiary);
  const ready = options.branches.length > 0 && options.positions.length > 0 && options.grades.length > 0;

  function change(name: string, value: string) {
    setValues(previous => ({ ...previous, [name]: value, ...(name === 'subsidiary' ? { branch: '' } : {}) }));
  }

  function input(name: string, label: string, props?: InputHTMLAttributes<HTMLInputElement>) {
    return (
      <label className="block text-label-sm">
        {label}
        <input className={fieldClass} name={name} value={values[name] ?? ''} required
          onChange={event => change(name, event.target.value)} {...props} />
      </label>
    );
  }

  function select(name: string, label: string, items: Option[], disabled = false) {
    return (
      <div className="text-label-sm">
        <label htmlFor={`onboarding-${name}`}>{label}</label>
        <select id={`onboarding-${name}`} className={fieldClass} name={name} required disabled={disabled}
          value={values[name] ?? ''} onChange={event => change(name, event.target.value)}>
          <option value="">{disabled ? 'Select a subsidiary first' : 'Select an option'}</option>
          {items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </div>
    );
  }

  return (
    <section aria-labelledby="onboarding-heading" className="max-w-4xl px-4 pb-10 sm:px-8">
      <h2 id="onboarding-heading" className="text-title-h5">New employee</h2>
      {!ready && <p className="mt-3 text-paragraph-sm">Set up a subsidiary with a branch, a position, and a grade before adding employees.</p>}
      {ready && (
        <form action={submit} onSubmit={event => {
          event.preventDefault();
          // Keep the form populated when the server returns a validation or conflict error.
          const data = new FormData(event.currentTarget);
          startTransition(() => submit(data));
        }} aria-busy={pending} className="mt-5 space-y-6">
          <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-label-lg">Employee details</legend>
            {input('staffId', 'Staff ID', { placeholder: 'EMP-015', pattern: '[Ee][Mm][Pp]-[0-9]{3,6}', maxLength: 10 })}
            {input('workEmail', 'Work email', { type: 'email', maxLength: 254 })}
            {input('firstName', 'First name', { maxLength: 100 })}
            {input('middleName', 'Middle name (optional)', { maxLength: 100, required: false })}
            {input('lastName', 'Last name', { maxLength: 100 })}
            {select('sex', 'Sex / gender', sex)}
          </fieldset>
          <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-label-lg">Initial assignment</legend>
            {select('subsidiary', 'Subsidiary', options.subsidiaries)}
            {select('branch', 'Branch', branches, !subsidiary)}
            {select('position', 'Position', options.positions)}
            {select('grade', 'Grade', options.grades)}
            {select('employmentType', 'Employment type', employment)}
            {input('startDate', 'Start date', { type: 'date' })}
            {employmentType === 'contract' && input('contractEnd', 'Contract end date', { type: 'date' })}
          </fieldset>
          {state.error && <p role="alert" className="text-paragraph-sm text-state-error">{state.error}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={pending}
              className="min-h-11 rounded-lg bg-primary-base px-4 text-label-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base disabled:opacity-60">
              {pending ? 'Saving…' : 'Create employee'}
            </button>
            <Link href="/employee" className="inline-flex min-h-11 items-center text-label-sm text-primary-base underline">Cancel</Link>
          </div>
        </form>
      )}
    </section>
  );
}
