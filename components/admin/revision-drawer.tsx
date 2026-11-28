'use client';

import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { RiArrowRightLine } from '@remixicon/react';
import { useAdmin } from '@/components/admin/admin-shell';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { today, type Change, type Diff, type Patch } from '@/lib/data/admin';
import { cn } from '@/lib/cn';

/* The revision drawer every "Propose …" button opens (Leave Rules,
   Pension, Tax Band, Allowance, Multiplier, Holiday, FX, Session, Backup,
   Approval Route, Add Unit and Account Access drawers in the file). The
   form above is the caller's; this adds what all of them share: the
   changed fields before → after, Effective date, Reason / evidence
   reference (0/200), Cancel and Submit for review. Nothing changes until
   the review is approved. */
const MAX_REASON = 200;

/* what a patch changes, e.g. "policy:tax" or "account:USR-004" */
export function targetOf(p: Patch) {
  if (p.kind === 'policy') return `policy:${p.key}`;
  if (p.kind === 'route') return `route:${p.process}`;
  if (p.kind === 'account') return `account:${p.id}`;
  if (p.kind === 'matrix') return `matrix:${p.role}`;
  return `unit:${p.value.id}`;
}

export function Textarea({
  label,
  value,
  onChange,
  placeholder,
  max = MAX_REASON,
  invalid,
  hint,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: number;
  invalid?: boolean;
  hint?: string;
  required?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex gap-px text-label-sm text-text-strong-950">
        {label}
        {required && <span className="text-primary-base">*</span>}
      </label>
      <div
        className={cn(
          'rounded-10 bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out focus-within:ring-stroke-strong-950',
          invalid && 'ring-state-error focus-within:ring-state-error',
        )}
      >
        <textarea
          id={id}
          value={value}
          maxLength={max}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          aria-invalid={invalid || undefined}
          className="block w-full resize-none bg-transparent px-3 pt-2.5 text-paragraph-sm text-text-strong-950 outline-none placeholder:text-text-soft-400"
        />
        <p className={cn('px-3 pb-2 text-right text-subheading-2xs tabular-nums', value.length >= max ? 'text-state-warning' : 'text-text-soft-400')}>
          {value.length}/{max}
        </p>
      </div>
      {hint && <p className={cn('text-paragraph-xs', invalid ? 'text-state-error' : 'text-text-sub-600')}>{hint}</p>}
    </div>
  );
}

export function DiffList({ diff }: { diff: Diff[] }) {
  if (!diff.length) return <p className="text-paragraph-sm text-text-soft-400">Nothing changed yet. Edit a value above.</p>;
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-inset ring-stroke-soft-200">
      <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] bg-bg-weak-50 px-3 py-2 text-label-xs text-text-sub-600">
        <span>Changed field</span>
        <span>Before</span>
        <span>After</span>
      </div>
      {diff.map((d, i) => (
        <div
          key={d.field}
          className="grid animate-[rise_200ms_ease-out_both] grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-2 border-t border-stroke-soft-200 px-3 py-2 text-paragraph-xs"
          style={{ animationDelay: `${i * 30}ms` }}
        >
          <span className="text-label-xs text-text-strong-950">{d.field}</span>
          <span className="break-words text-text-soft-400 line-through decoration-text-soft-400/50">{d.before || '—'}</span>
          <span className="flex items-start gap-1 break-words text-text-strong-950">
            <RiArrowRightLine aria-hidden className="mt-0.5 size-3 shrink-0 text-primary-base" />
            {d.after || '—'}
          </span>
        </div>
      ))}
    </div>
  );
}

/* compare two flat records using labels; only changed fields are listed */
export function diffOf<T extends Record<string, unknown>>(before: T, after: T, labels: Partial<Record<keyof T, string>>, show: (v: unknown) => string = String): Diff[] {
  return (Object.keys(labels) as (keyof T)[])
    .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map((k) => ({ field: labels[k]!, before: show(before[k]), after: show(after[k]) }));
}

export function RevisionDrawer({
  open,
  onClose,
  title,
  subtitle,
  area,
  changeTitle,
  diff,
  patch,
  validate,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  area: Change['area'];
  changeTitle: string;
  diff: Diff[];
  patch: Patch | null;
  /* return an error message to stop the submit */
  validate?: () => string | null;
  children: ReactNode;
}) {
  const { propose, pending } = useAdmin();
  const [effective, setEffective] = useState(today());
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ effective?: string; reason?: string; form?: string }>({});

  useEffect(() => {
    if (!open) return;
    setEffective(today());
    setReason('');
    setErrors({});
  }, [open]);

  /* one open proposal per target, so two reviews can't overwrite each other (new units never clash) */
  const clash = patch && patch.kind !== 'unit' ? pending.find((c) => targetOf(c.patch) === targetOf(patch)) : undefined;

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const formError = validate?.();
    if (formError) next.form = formError;
    else if (!diff.length) next.form = 'Change at least one value first.';
    if (!effective) next.effective = 'Pick the date it takes effect.';
    else if (effective < today()) next.effective = 'The effective date can’t be in the past.';
    if (reason.trim().length < 10) next.reason = 'Give a reason or evidence reference (at least 10 characters).';
    setErrors(next);
    if (Object.keys(next).length || !patch) return;
    propose({ title: changeTitle, area, effective, reason: reason.trim(), diff, patch });
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      className="w-[440px]"
      footer={
        <>
          <Button variant="neutral-stroke" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="revision-form" disabled={!!clash}>
            Submit for review
          </Button>
        </>
      }
    >
      <form id="revision-form" onSubmit={submit} noValidate>
        <div className="flex flex-col gap-3 p-5">{children}</div>
        <DrawerSection label="Before / after" />
        <div className="p-5">
          <DiffList diff={diff} />
          {errors.form && <p className="mt-2 text-paragraph-xs text-state-error">{errors.form}</p>}
          {clash && <p className="mt-2 text-paragraph-xs text-state-warning">{clash.id} is already waiting for review on this item. Decide it first.</p>}
        </div>
        <DrawerSection label="Review" />
        <div className="flex flex-col gap-3 p-5">
          <div className="flex flex-col gap-1">
            <label htmlFor="effective-date" className="text-label-sm text-text-strong-950">
              Effective date
            </label>
            <input
              id="effective-date"
              type="date"
              min={today()}
              value={effective}
              onChange={(e) => {
                setEffective(e.target.value);
                setErrors((x) => ({ ...x, effective: undefined }));
              }}
              className={cn(
                'h-10 rounded-10 bg-bg-white-0 px-3 text-paragraph-sm text-text-strong-950 shadow-regular-xs outline-none ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out focus:ring-stroke-strong-950',
                errors.effective && 'ring-state-error',
              )}
            />
            {errors.effective && <p className="text-paragraph-xs text-state-error">{errors.effective}</p>}
          </div>
          <Textarea
            label="Reason / evidence reference"
            required
            value={reason}
            onChange={(v) => {
              setReason(v);
              setErrors((x) => ({ ...x, reason: undefined }));
            }}
            placeholder="e.g. NRA circular 03/2026, approved by the board on 4 Nov"
            invalid={!!errors.reason}
            hint={errors.reason}
          />
        </div>
      </form>
    </Drawer>
  );
}

/* a labelled native select that matches the Align UI field */
export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-label-sm text-text-strong-950">
      {label}
      {children}
    </label>
  );
}

export const fieldClass =
  'h-10 w-full rounded-10 bg-bg-white-0 px-3 text-paragraph-sm text-text-strong-950 shadow-regular-xs outline-none ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out hover:bg-bg-weak-50 focus:bg-bg-white-0 focus:ring-stroke-strong-950';
