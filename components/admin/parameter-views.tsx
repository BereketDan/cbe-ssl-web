'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { RiAddLine, RiDeleteBin6Line, RiErrorWarningFill } from '@remixicon/react';
import { useAdmin } from '@/components/admin/admin-shell';
import { diffOf, fieldClass, FieldRow, RevisionDrawer } from '@/components/admin/revision-drawer';
import { PaySection } from '@/components/payroll/payroll-shell';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { fmt, GRADES, PARAMETER_MENU, type Allowance, type Diff, type Grade, type Holiday, type Policies, type PolicyKey, type TaxBand } from '@/lib/data/admin';
import { cn } from '@/lib/cn';

/* Administration / Parameters: the seven "Current approved snapshot"
   screens and their revision drawers. Each shows Setting / Value, a
   Propose revision button, and Version / change history for that
   parameter (the file shows it empty; it fills as you propose). Values are
   the file's and, as it says, illustrative. */
type Row = { setting: string; value: ReactNode };

function Snapshot({ k, rows, extra, form, diff, value, validate, onOpen }: {
  k: PolicyKey;
  rows: Row[];
  extra?: ReactNode;
  form: () => ReactNode;
  diff: Diff[];
  value: Policies[PolicyKey];
  validate?: () => string | null;
  /* resets the caller's draft to the approved value */
  onOpen: () => void;
}) {
  const { changes, pending } = useAdmin();
  const meta = PARAMETER_MENU.find((m) => m.key === k)!;
  const [open, setOpen] = useState(false);
  const history = changes.filter((c) => c.patch.kind === 'policy' && c.patch.key === k);
  const waiting = pending.find((c) => c.patch.kind === 'policy' && c.patch.key === k);

  return (
    <div className="flex flex-col gap-8">
      <section>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-label-md text-text-strong-950">{meta.title}</h2>
            <p className="text-paragraph-sm text-text-sub-600">Current approved snapshot · changes retain before/after history</p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              onOpen();
              setOpen(true);
            }}
            disabled={!!waiting}
            title={waiting ? `${waiting.id} is waiting for review` : undefined}
          >
            Propose revision
          </Button>
        </div>
        {waiting && (
          <p className="mt-3 flex animate-[rise_250ms_ease-out_both] items-center gap-2 rounded-lg bg-[#FFF3EB] px-3 py-2 text-paragraph-xs text-[#C2540A]">
            <RiErrorWarningFill className="size-4 shrink-0" />
            {waiting.id} is waiting for review · effective {waiting.effective}. The values below stay until it is approved.
          </p>
        )}
        <div className="mt-4">
          <DataTable
            label={`${meta.title} settings`}
            rows={rows}
            rowKey={(r) => r.setting}
            minWidth={560}
            pageSize={12}
            columns={[
              { key: 's', header: 'Setting', width: 400, render: (r) => <span className="text-label-sm text-text-strong-950">{r.setting}</span> },
              { key: 'v', header: 'Value', width: 470, render: (r) => <span className="min-w-0 break-words">{r.value}</span> },
            ]}
          />
        </div>
        {extra}
      </section>

      <PaySection title="Version / change history">
        <DataTable
          label={`${meta.title} history`}
          rows={history}
          rowKey={(c) => c.id}
          empty="No matching records."
          minWidth={640}
          pageSize={5}
          columns={[
            { key: 'r', header: 'Reference', width: 215, render: (c) => <span className="text-label-sm text-text-strong-950">{c.id}</span> },
            { key: 'e', header: 'Effective', width: 215, render: (c) => c.effective },
            { key: 's', header: 'Status', width: 215, render: (c) => <StatusBadge status={c.status} /> },
            { key: 'n', header: 'Reason', width: 300, render: (c) => <span className="truncate" title={c.reason}>{c.reason}</span> },
          ]}
        />
      </PaySection>

      <RevisionDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={`Revise ${meta.label}`}
        subtitle="Nothing changes until an independent reviewer approves it."
        area="parameters"
        changeTitle={meta.label}
        diff={diff}
        patch={{ kind: 'policy', key: k, value }}
        validate={validate}
      >
        {form()}
      </RevisionDrawer>
    </div>
  );
}

/* keeps a draft in step with the approved value */
function useDraft<T>(value: T) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return [draft, setDraft] as const;
}

const num = (v: string) => (v === '' ? NaN : Number(v.replace(/,/g, '')));

export function LeaveRulesView() {
  const { policies } = useAdmin();
  const p = policies.leave;
  const [d, set] = useDraft(p);
  const labels = { types: 'Enabled leave types', accrual: 'Accrual · days per month', joining: 'Joining proration', leaving: 'Leaving proration', evidence: 'Evidence requirement', expiry: 'Expiry rule', cashOut: 'Cash-out scope' };
  return (
    <Snapshot
      k="leave"
      onOpen={() => set(p)}
      value={d}
      diff={diffOf(p, d, labels)}
      validate={() => (!(d.accrual > 0 && d.accrual <= 5) ? 'Accrual must be between 0 and 5 days a month.' : !d.types.trim() ? 'List at least one leave type.' : null)}
      rows={(Object.keys(labels) as (keyof typeof labels)[]).map((k) => ({ setting: labels[k], value: String(p[k]) }))}
      form={() => (
        <>
          <Input label="Enabled leave types" value={d.types} onChange={(e) => set({ ...d, types: e.target.value })} hint="Separate with commas" />
          <Input label="Annual accrual · days/month" type="number" step={0.25} min={0} max={5} value={String(d.accrual)} onChange={(e) => set({ ...d, accrual: Number(e.target.value) })} />
          <div className="grid grid-cols-2 gap-3">
            {(['joining', 'leaving'] as const).map((k) => (
              <FieldRow key={k} label={k === 'joining' ? 'Joining proration' : 'Leaving proration'}>
                <select className={fieldClass} value={d[k]} onChange={(e) => set({ ...d, [k]: e.target.value })}>
                  {['Pro rata', 'Full month', 'None'].map((o) => <option key={o}>{o}</option>)}
                </select>
              </FieldRow>
            ))}
          </div>
          <Input label="Evidence rule" value={d.evidence} onChange={(e) => set({ ...d, evidence: e.target.value })} />
          <FieldRow label="Expiry policy">
            <select className={fieldClass} value={d.expiry} onChange={(e) => set({ ...d, expiry: e.target.value })}>
              {['Unconfirmed', 'Expires at year end', 'Carry over up to 10 days', 'Never expires'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </FieldRow>
          <FieldRow label="Cash-out scope">
            <select className={fieldClass} value={d.cashOut} onChange={(e) => set({ ...d, cashOut: e.target.value })}>
              {['Policy review required', 'On leaving only', 'Not allowed'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </FieldRow>
        </>
      )}
    />
  );
}

function bandText(bands: TaxBand[]) {
  return bands.map((b) => `${fmt(b.lower)}–${b.upper === null ? '∞' : fmt(b.upper)} @ ${b.rate}%`).join(', ');
}

export function TaxView() {
  const { policies } = useAdmin();
  const p = policies.tax;
  const [d, set] = useDraft(p);

  const diff: Diff[] = [
    ...(d.relief !== p.relief ? [{ field: 'Personal relief amount', before: fmt(p.relief), after: Number.isFinite(d.relief) ? fmt(d.relief) : '' }] : []),
    ...(JSON.stringify(d.bands) !== JSON.stringify(p.bands) ? [{ field: 'Progressive tax bands', before: bandText(p.bands), after: bandText(d.bands) }] : []),
  ];

  /* bands must start at 0, join up, rise, and only the last can be open */
  function validate() {
    const b = d.bands;
    if (!b.length) return 'Add at least one band.';
    if (b[0].lower !== 0) return 'The first band must start at 0.';
    for (let i = 0; i < b.length; i++) {
      if (!Number.isFinite(b[i].rate) || b[i].rate < 0 || b[i].rate > 100) return `Band ${i + 1}: rate must be 0–100%.`;
      if (i < b.length - 1) {
        if (b[i].upper === null || !Number.isFinite(b[i].upper!)) return `Band ${i + 1} needs an upper limit.`;
        if (b[i].upper! <= b[i].lower) return `Band ${i + 1}: upper must be above lower.`;
        if (b[i + 1].lower !== b[i].upper) return `Band ${i + 2} must start where band ${i + 1} ends (${fmt(b[i].upper!)}).`;
      }
    }
    if (b[b.length - 1].upper !== null) return 'The last band must have no upper limit.';
    if (!Number.isFinite(d.relief) || d.relief < 0) return 'Personal relief can’t be negative.';
    return null;
  }

  function setBand(i: number, patch: Partial<TaxBand>) {
    set((x) => {
      const bands = x.bands.map((b, j) => (j === i ? { ...b, ...patch } : b));
      /* moving an upper limit moves the next band's lower limit with it */
      if ('upper' in patch && bands[i + 1] && patch.upper !== null && patch.upper !== undefined) bands[i + 1] = { ...bands[i + 1], lower: patch.upper };
      return { ...x, bands };
    });
  }

  function addBand() {
    set((x) => {
      const last = x.bands[x.bands.length - 1];
      const start = last ? Math.max(last.lower * 2, last.lower + 20_000) : 0;
      const bands = last ? [...x.bands.slice(0, -1), { ...last, upper: start }, { lower: start, upper: null, rate: last.rate + 5 }] : [{ lower: 0, upper: null, rate: 0 }];
      return { ...x, bands };
    });
  }

  function removeBand(i: number) {
    set((x) => {
      const bands = x.bands.filter((_, j) => j !== i);
      if (bands.length) {
        bands[bands.length - 1] = { ...bands[bands.length - 1], upper: null };
        if (i > 0 && bands[i]) bands[i] = { ...bands[i], lower: bands[i - 1].upper ?? bands[i].lower };
        if (i === 0) bands[0] = { ...bands[0], lower: 0 };
      }
      return { ...x, bands };
    });
  }

  return (
    <Snapshot
      k="tax"
      onOpen={() => set(p)}
      value={d}
      diff={diff}
      validate={validate}
      rows={[{ setting: 'Personal relief amount', value: fmt(p.relief) }]}
      extra={
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left">
            <thead>
              <tr className="bg-bg-weak-50 text-paragraph-sm text-text-sub-600">
                <th className="rounded-l-lg px-3 py-2 font-normal">Lower · inclusive</th>
                <th className="px-3 py-2 font-normal">Upper · exclusive</th>
                <th className="rounded-r-lg px-3 py-2 font-normal">Rate %</th>
              </tr>
            </thead>
            <tbody>
              {p.bands.map((b, i) => (
                <tr key={i} className="animate-[rise_250ms_ease-out_both] border-b border-stroke-soft-200 text-paragraph-sm last:border-b-0" style={{ animationDelay: `${i * 40}ms` }}>
                  <td className="px-3 py-3 tabular-nums text-text-strong-950">{fmt(b.lower)}</td>
                  <td className="px-3 py-3 tabular-nums text-text-sub-600">{b.upper === null ? 'No upper limit' : fmt(b.upper)}</td>
                  <td className="px-3 py-3">
                    <span className="flex items-center gap-2">
                      <span className="w-10 tabular-nums text-text-strong-950">{b.rate}%</span>
                      <span aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-bg-weak-50">
                        <span className="block h-full origin-left animate-[grow-x_600ms_ease-out_both] rounded-full bg-primary-base" style={{ width: `${Math.min(100, b.rate * 2)}%` }} />
                      </span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      }
      form={() => (
        <>
          <Input label="Personal relief · amount" inputMode="numeric" value={Number.isFinite(d.relief) ? String(d.relief) : ''} onChange={(e) => set({ ...d, relief: num(e.target.value) })} />
          <div>
            <p className="text-label-sm text-text-strong-950">Progressive tax bands · sample only</p>
            <div className="mt-2 grid grid-cols-[1fr_1fr_72px_28px] gap-2 text-label-xs text-text-sub-600">
              <span>Lower</span>
              <span>Upper</span>
              <span>Rate %</span>
              <span />
            </div>
            <ul className="mt-1 flex flex-col gap-2">
              {d.bands.map((b, i) => (
                <li key={i} className="grid animate-[rise_200ms_ease-out_both] grid-cols-[1fr_1fr_72px_28px] items-center gap-2">
                  <input aria-label={`Band ${i + 1} lower`} className={cn(fieldClass, 'h-9 bg-bg-weak-50')} value={fmt(b.lower)} readOnly tabIndex={-1} />
                  <input
                    aria-label={`Band ${i + 1} upper`}
                    className={cn(fieldClass, 'h-9')}
                    inputMode="numeric"
                    placeholder="No limit"
                    disabled={i === d.bands.length - 1}
                    value={b.upper === null ? '' : String(b.upper)}
                    onChange={(e) => setBand(i, { upper: e.target.value === '' ? null : num(e.target.value) })}
                  />
                  <input aria-label={`Band ${i + 1} rate`} className={cn(fieldClass, 'h-9')} type="number" min={0} max={100} value={Number.isFinite(b.rate) ? b.rate : ''} onChange={(e) => setBand(i, { rate: num(e.target.value) })} />
                  <button
                    type="button"
                    aria-label={`Remove band ${i + 1}`}
                    disabled={d.bands.length === 1}
                    onClick={() => removeBand(i)}
                    className="flex size-7 items-center justify-center rounded-md text-text-soft-400 transition duration-200 ease-out hover:bg-[#FFEBEC] hover:text-state-error disabled:opacity-30"
                  >
                    <RiDeleteBin6Line className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={addBand} className="mt-3 flex items-center gap-1 text-label-sm text-primary-base transition duration-200 ease-out hover:text-primary-darker">
              <RiAddLine className="size-4" />
              Add Band
            </button>
          </div>
        </>
      )}
    />
  );
}

export function SocialView() {
  const { policies } = useAdmin();
  const p = policies.social;
  const [d, set] = useDraft(p);
  const labels = { employee: 'Employee contribution · %', employer: 'Employer contribution · %', basis: 'Contribution basis', body: 'Receiving body' };
  return (
    <Snapshot
      k="social"
      onOpen={() => set(p)}
      value={d}
      diff={diffOf(p, d, labels)}
      validate={() => (!(d.employee >= 0 && d.employee <= 30) || !(d.employer >= 0 && d.employer <= 30) ? 'Contribution rates must be between 0 and 30%.' : null)}
      rows={(Object.keys(labels) as (keyof typeof labels)[]).map((k) => ({ setting: labels[k], value: String(p[k]) }))}
      form={() => (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Employee · %" type="number" step={0.5} min={0} max={30} value={Number.isFinite(d.employee) ? String(d.employee) : ''} onChange={(e) => set({ ...d, employee: num(e.target.value) })} />
            <Input label="Employer · %" type="number" step={0.5} min={0} max={30} value={Number.isFinite(d.employer) ? String(d.employer) : ''} onChange={(e) => set({ ...d, employer: num(e.target.value) })} />
          </div>
          <FieldRow label="Contribution basis">
            <select className={fieldClass} value={d.basis} onChange={(e) => set({ ...d, basis: e.target.value })}>
              {['Basic salary', 'Basic + housing', 'Gross pay'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </FieldRow>
          <Input label="Receiving body" value={d.body} onChange={(e) => set({ ...d, body: e.target.value })} />
        </>
      )}
    />
  );
}

export function AllowancesView() {
  const { policies } = useAdmin();
  const [grade, setGrade] = useState<Grade>('G5');
  const p = policies.allowances;
  const [d, set] = useDraft(p);
  const labels: Record<keyof Allowance, string> = { housing: 'Housing', transport: 'Transport', hardship: 'Hardship', responsibility: 'Responsibility' };
  const diff = GRADES.flatMap((g) => diffOf(p[g], d[g], labels, (v) => fmt(Number(v))).map((x) => ({ ...x, field: `${g} · ${x.field}` })));

  return (
    <Snapshot
      k="allowances"
      onOpen={() => set(p)}
      value={d}
      diff={diff}
      validate={() => (GRADES.some((g) => Object.values(d[g]).some((v) => !Number.isFinite(v) || v < 0)) ? 'Allowances must be 0 or more.' : null)}
      rows={[
        { setting: 'Grade', value: <Select size="sm" options={[...GRADES]} value={grade} onChange={(e) => setGrade(e.target.value as Grade)} aria-label="Grade" className="w-[110px]" /> },
        ...(Object.keys(labels) as (keyof Allowance)[]).map((k) => ({ setting: labels[k], value: <span key={grade + k} className="inline-block animate-[rise_200ms_ease-out_both] tabular-nums">{fmt(p[grade][k])}</span> })),
      ]}
      form={() => (
        <>
          <FieldRow label="Grade">
            <select className={fieldClass} value={grade} onChange={(e) => setGrade(e.target.value as Grade)}>
              {GRADES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </FieldRow>
          {(Object.keys(labels) as (keyof Allowance)[]).map((k) => (
            <Input
              key={grade + k}
              label={`${labels[k]} · SSP`}
              inputMode="numeric"
              value={Number.isFinite(d[grade][k]) ? String(d[grade][k]) : ''}
              onChange={(e) => set({ ...d, [grade]: { ...d[grade], [k]: num(e.target.value) } })}
            />
          ))}
          <p className="text-paragraph-xs text-text-sub-600">Switch grade to change several in one review.</p>
        </>
      )}
    />
  );
}

export function OvertimeView() {
  const { policies } = useAdmin();
  const p = policies.overtime;
  const [d, set] = useDraft(p);
  const labels = { ordinary: 'Ordinary-day multiplier', holiday: 'Holiday multiplier' };
  return (
    <Snapshot
      k="overtime"
      onOpen={() => set(p)}
      value={d}
      diff={diffOf(p, d, labels, (v) => `${v}×`)}
      validate={() => (!(d.ordinary >= 1 && d.ordinary <= 3) || !(d.holiday >= 1 && d.holiday <= 4) ? 'Multipliers must be at least 1× (ordinary up to 3×, holiday up to 4×).' : d.holiday < d.ordinary ? 'The holiday multiplier can’t be below the ordinary one.' : null)}
      rows={[
        { setting: labels.ordinary, value: `${p.ordinary}×` },
        { setting: labels.holiday, value: `${p.holiday}×` },
      ]}
      form={() => (
        <>
          <Input label="Ordinary-day multiplier" type="number" step={0.25} min={1} max={3} value={Number.isFinite(d.ordinary) ? String(d.ordinary) : ''} onChange={(e) => set({ ...d, ordinary: num(e.target.value) })} />
          <Input label="Holiday multiplier" type="number" step={0.25} min={1} max={4} value={Number.isFinite(d.holiday) ? String(d.holiday) : ''} onChange={(e) => set({ ...d, holiday: num(e.target.value) })} />
          <p className="text-paragraph-xs text-text-sub-600">An hour of ordinary overtime at 3,000 pays {fmt(Math.round(3_000 * (d.ordinary || 0)))}; on a holiday, {fmt(Math.round(3_000 * (d.holiday || 0)))}.</p>
        </>
      )}
    />
  );
}

export function HolidaysView() {
  const { policies } = useAdmin();
  const p = policies.holidays;
  const [d, set] = useDraft(p);
  const text = (h: Holiday[]) => h.map((x) => `${x.date} · ${x.name}`).join('; ');
  const diff = JSON.stringify(p) !== JSON.stringify(d) ? [{ field: 'Holiday entries', before: text(p), after: text(d) }] : [];

  return (
    <Snapshot
      k="holidays"
      onOpen={() => set(p)}
      value={d}
      diff={diff}
      validate={() => {
        if (d.some((h) => !h.date || !h.name.trim())) return 'Every holiday needs a date and a name.';
        const dates = d.map((h) => h.date);
        return new Set(dates).size !== dates.length ? 'Two holidays share a date.' : null;
      }}
      rows={p.map((h) => ({ setting: 'Holiday entries', value: `${h.date} · ${h.name}` }))}
      form={() => (
        <>
          <ul className="flex flex-col gap-2">
            {d.map((h, i) => (
              <li key={i} className="grid animate-[rise_200ms_ease-out_both] grid-cols-[140px_1fr_28px] items-center gap-2">
                <input aria-label={`Holiday ${i + 1} date`} type="date" className={cn(fieldClass, 'h-9 px-2')} value={h.date} onChange={(e) => set(d.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} />
                <input aria-label={`Holiday ${i + 1} name`} className={cn(fieldClass, 'h-9')} value={h.name} placeholder="Name" onChange={(e) => set(d.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <button type="button" aria-label={`Remove holiday ${i + 1}`} onClick={() => set(d.filter((_, j) => j !== i))} className="flex size-7 items-center justify-center rounded-md text-text-soft-400 transition duration-200 ease-out hover:bg-[#FFEBEC] hover:text-state-error">
                  <RiDeleteBin6Line className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => set([...d, { date: '', name: '' }])} className="flex items-center gap-1 self-start text-label-sm text-primary-base transition duration-200 ease-out hover:text-primary-darker">
            <RiAddLine className="size-4" />
            Add holiday
          </button>
        </>
      )}
    />
  );
}

export function FxSourceView() {
  const { policies } = useAdmin();
  const p = policies.fx;
  const [d, set] = useDraft(p);
  const labels = { base: 'Base currency', secondary: 'Secondary currency', source: 'FX source / evidence policy', frequency: 'Frequency', control: 'Approval control' };
  return (
    <Snapshot
      k="fx"
      onOpen={() => set(p)}
      value={d}
      diff={diffOf(p, d, labels)}
      validate={() => (d.base === d.secondary ? 'Base and secondary currency must differ.' : null)}
      rows={(Object.keys(labels) as (keyof typeof labels)[]).map((k) => ({ setting: labels[k], value: p[k] }))}
      form={() => (
        <>
          <div className="grid grid-cols-2 gap-3">
            {(['base', 'secondary'] as const).map((k) => (
              <FieldRow key={k} label={labels[k]}>
                <select className={fieldClass} value={d[k]} onChange={(e) => set({ ...d, [k]: e.target.value })}>
                  {['SSP', 'USD', 'ETB', 'KES', 'EUR'].map((o) => <option key={o}>{o}</option>)}
                </select>
              </FieldRow>
            ))}
          </div>
          <Input label="FX source / evidence policy" value={d.source} onChange={(e) => set({ ...d, source: e.target.value })} />
          <FieldRow label="Rate capture frequency">
            <select className={fieldClass} value={d.frequency} onChange={(e) => set({ ...d, frequency: e.target.value })}>
              {['Per payroll run', 'Monthly', 'Weekly', 'Daily'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </FieldRow>
          <FieldRow label="Approval control">
            <select className={fieldClass} value={d.control} onChange={(e) => set({ ...d, control: e.target.value })}>
              {['Independent review required', 'Finance approval', 'No review'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </FieldRow>
        </>
      )}
    />
  );
}
