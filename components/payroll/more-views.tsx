'use client';

import { useState, type FormEvent } from 'react';
import { RiPrinterLine } from '@remixicon/react';
import { StatStrip, trendCaption } from '@/components/overview/stat-strip';
import { FX_CHECKER, ME, PaySection, usePayroll } from '@/components/payroll/payroll-shell';
import { Button } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Drawer } from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { SearchField } from '@/components/ui/search-field';
import { StatusBadge } from '@/components/ui/status-badge';
import { fmt, RUN, type FxRate, type PayLine } from '@/lib/data/payroll';
import { cn } from '@/lib/cn';

/* ——— Payroll / Statutory / NRA PAYE Summary and NSIF Contribution Summary ———
   Four figures (PAYE, employee and employer contribution, remittance
   state) over a per-employee table. Confirm remittance records the
   receipt reference. The file's PAYE table has a Gross column and an
   unlabelled one; here it is Gross, Taxable and PAYE. */
function useSearch(lines: PayLine[]) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const rows = lines.filter((l) => !q || `${l.employee.id} ${l.employee.name}`.toLowerCase().includes(q));
  return { query, setQuery, rows };
}

export function StatutoryView({ kind }: { kind: 'paye' | 'nsif' }) {
  const { lines, sum, status, remittance, confirmRemittance } = usePayroll();
  const { query, setQuery, rows } = useSearch(lines);
  const [confirming, setConfirming] = useState(false);
  const [ref, setRef] = useState('');
  const [error, setError] = useState('');
  const confirmed = remittance[kind];

  const columns: Column<PayLine>[] =
    kind === 'paye'
      ? [
          { key: 'e', header: 'Employee', width: 260, sort: (l) => l.employee.name, render: (l) => <span className="truncate text-label-sm text-text-strong-950">{l.employee.name}</span> },
          { key: 'g', header: 'Gross', width: 200, sort: (l) => l.gross, render: (l) => <span className="tabular-nums">{fmt(l.gross)}</span> },
          { key: 't', header: 'Taxable', width: 200, sort: (l) => l.gross - l.employeeNsif, render: (l) => <span className="tabular-nums">{fmt(l.gross - l.employeeNsif)}</span> },
          { key: 'p', header: 'PAYE', width: 200, sort: (l) => l.tax, render: (l) => <span className="tabular-nums text-text-strong-950">{fmt(l.tax)}</span> },
        ]
      : [
          { key: 'e', header: 'Employee', width: 260, sort: (l) => l.employee.name, render: (l) => <span className="truncate text-label-sm text-text-strong-950">{l.employee.name}</span> },
          { key: 'g', header: 'Gross', width: 160, sort: (l) => l.gross, render: (l) => <span className="tabular-nums">{fmt(l.gross)}</span> },
          { key: 'c', header: 'Employee contribution', width: 230, sort: (l) => l.employeeNsif, render: (l) => <span className="tabular-nums">{fmt(l.employeeNsif)}</span> },
          { key: 'r', header: 'Employer contribution', width: 230, sort: (l) => l.employerNsif, render: (l) => <span className="tabular-nums text-text-strong-950">{fmt(l.employerNsif)}</span> },
        ];

  function submit(e: FormEvent) {
    e.preventDefault();
    if (ref.trim().length < 4) return setError('Enter the receipt reference from the authority.');
    confirmRemittance(kind, ref.trim().toUpperCase());
    setConfirming(false);
  }

  return (
    <>
      <StatStrip
        className="pt-0"
        items={[
          { label: 'NRA PAYE', value: fmt(sum.tax), caption: trendCaption('+1%', 'vs Last year', 'up') },
          { label: 'Employee contribution', value: fmt(sum.employeeNsif), caption: trendCaption('+2%', 'vs Last year', 'up') },
          { label: 'Employer contribution', value: fmt(sum.employer), caption: trendCaption('-0.5%', 'vs last year', 'down') },
          {
            label: 'Remittance state',
            value: (
              <span className={cn('text-[20px]', confirmed ? 'text-state-success' : 'text-text-strong-950')}>{confirmed ? 'Confirmed' : 'Not confirmed'}</span>
            ),
            caption: confirmed ? confirmed : undefined,
          },
        ]}
      />
      <PaySection
        title={kind === 'paye' ? `NRA PAYE · ${RUN.period}` : `NSIF contribution · ${RUN.period}`}
        className="mt-5"
        action={
          !confirmed && (
            <Button
              size="sm"
              variant="neutral-stroke"
              disabled={status !== 'Approved'}
              title={status !== 'Approved' ? 'Remit after the run is approved' : undefined}
              onClick={() => {
                setRef('');
                setError('');
                setConfirming(true);
              }}
            >
              Confirm remittance
            </Button>
          )
        }
      >
        <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search employee / ID" aria-label="Search employee or ID" className="w-full" />
        <div className="mt-4">
          <DataTable label={kind === 'paye' ? 'PAYE by employee' : 'NSIF by employee'} columns={columns} rows={rows} rowKey={(l) => l.employee.id} empty="No matching records." minWidth={760} pageSize={7} />
        </div>
        <p className="mt-3 text-paragraph-xs text-text-soft-400">
          {kind === 'paye' ? 'Illustrative bands on gross less employee contribution, not the NRA schedule.' : 'Illustrative 8% employee / 17% employer on basic, not the NSIF schedule.'}
        </p>
      </PaySection>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={kind === 'paye' ? 'Confirm NRA PAYE remittance' : 'Confirm NSIF remittance'}
        description={`SSP ${fmt(kind === 'paye' ? sum.tax : sum.employeeNsif + sum.employer)} for ${RUN.period}.`}
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button type="submit" form="remit">
              Confirm
            </Button>
          </>
        }
      >
        <form id="remit" onSubmit={submit} noValidate>
          <Input label="Receipt reference" autoFocus value={ref} onChange={(e) => { setRef(e.target.value); setError(''); }} placeholder={kind === 'paye' ? 'e.g. NRA-2026-11-0042' : 'e.g. NSIF-77120'} invalid={!!error} hint={error} />
        </form>
      </Dialog>
    </>
  );
}

/* ——— Payroll / Payslips / No Matching Records ———
   Empty until payslips are published in Outputs, as in the file. Then
   every employee has one: View opens it, Print prints it. */
export function PayslipsView() {
  const { lines, outputs, status } = usePayroll();
  const { query, setQuery, rows } = useSearch(outputs.payslips ? lines : []);
  const [open, setOpen] = useState<PayLine | null>(null);

  return (
    <div className="mt-6">
      <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search employee / ID" aria-label="Search employee or ID" className="w-full" />
      <div className="mt-4">
        <DataTable
          label="Payslips"
          rows={rows}
          rowKey={(l) => l.employee.id}
          onRowClick={setOpen}
          empty={outputs.payslips ? 'No matching records.' : `No matching records. Payslips appear once they are published in Payroll runs › Outputs (the run is ${status.toLowerCase()}).`}
          minWidth={800}
          pageSize={7}
          columns={[
            { key: 'e', header: 'Employee', width: 260, sort: (l) => l.employee.name, render: (l) => <span className="truncate text-label-sm text-text-strong-950">{l.employee.name}</span> },
            { key: 'p', header: 'Period', width: 200, render: () => RUN.period },
            { key: 'g', header: 'Gross', width: 200, sort: (l) => l.gross, render: (l) => <span className="tabular-nums">{fmt(l.gross)}</span> },
            { key: 'd', header: 'Deductions', width: 200, sort: (l) => l.totalDeductions, render: (l) => <span className="tabular-nums">{fmt(l.totalDeductions)}</span> },
            { key: 'n', header: 'Net Pay', width: 180, sort: (l) => l.net, render: (l) => <span className="tabular-nums text-label-sm text-text-strong-950">{fmt(l.net)}</span> },
            { key: 'x', header: '', width: 70, align: 'end', render: (l) => <RowLink label={`View payslip for ${l.employee.name}`} onClick={() => setOpen(l)}>View</RowLink> },
          ]}
        />
      </div>

      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={`Payslip · ${RUN.label}`}
        subtitle={open ? `${open.employee.name} · ${open.employee.id} · ${open.employee.department}` : ''}
        className="w-[440px]"
        footer={
          <Button onClick={() => window.print()}>
            <RiPrinterLine />
            Print payslip
          </Button>
        }
      >
        {open && (
          <div className="flex flex-col gap-1 p-5 text-paragraph-sm">
            {[...open.earnings.filter((x) => x.amount), { label: 'Gross', amount: open.gross, strong: true }].map((r) => (
              <div key={r.label} className={cn('flex justify-between border-b border-stroke-soft-200 py-2', 'strong' in r && 'text-label-sm text-text-strong-950')}>
                <span>{r.label}</span>
                <span className="tabular-nums">{fmt(r.amount)}</span>
              </div>
            ))}
            {open.deductions.filter((x) => x.amount).map((r) => (
              <div key={r.label} className="flex justify-between border-b border-stroke-soft-200 py-2 text-text-sub-600">
                <span>{r.label}</span>
                <span className="tabular-nums">− {fmt(r.amount)}</span>
              </div>
            ))}
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F7E8F4]/60 p-4">
              <span className="text-label-sm text-text-strong-950">Net pay</span>
              <span className="text-label-lg tabular-nums text-primary-darker">SSP {fmt(open.net)}</span>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* ——— Payroll / FX Register / Approved USD to SSP Rate ———
   A new rate starts Pending; a second person approves it, which
   supersedes the old one and the run uses it. Effective dates can't be
   in the past. */
export function FxView() {
  const { rates, addRate, decideRate } = usePayroll();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ effective: '', rate: '', source: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const today = new Date().toISOString().slice(0, 10);
  const current = rates.find((r) => r.status === 'Approved');

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    const rate = Number(form.rate.replace(/,/g, ''));
    if (!form.effective) next.effective = 'Pick the date it takes effect.';
    else if (form.effective < today) next.effective = 'Effective dates can’t be in the past.';
    if (!rate || rate <= 0) next.rate = 'Enter SSP per 1 USD.';
    else if (current && Math.abs(rate - current.rate) / current.rate > 0.25) next.rate = `More than 25% from ${fmt(current.rate)}; check the figure.`;
    if (form.source.trim().length < 4) next.source = 'Say where the rate comes from.';
    setErrors(next);
    if (Object.keys(next).length) return;
    addRate({ effective: form.effective, rate, source: form.source.trim() });
    setForm({ effective: '', rate: '', source: '' });
    setAdding(false);
  }

  const columns: Column<FxRate>[] = [
    { key: 'd', header: 'Effective date', width: 150, sort: (r) => r.effective, render: (r) => <span className="text-label-sm text-text-strong-950">{r.effective}</span> },
    { key: 'p', header: 'Pair', width: 110, render: (r) => r.pair },
    { key: 'r', header: 'Rate', width: 90, sort: (r) => r.rate, render: (r) => <span className="tabular-nums">{fmt(r.rate)}</span> },
    { key: 's', header: 'Source / evidence', width: 330, render: (r) => <span className="truncate" title={r.source}>{r.source}</span> },
    { key: 'm', header: 'Maker', width: 140, render: (r) => r.maker },
    { key: 't', header: 'Status', width: 140, sort: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'x',
      header: '',
      width: 130,
      align: 'end',
      render: (r) =>
        r.status === 'Pending' ? (
          r.maker === ME ? (
            <span className="flex flex-col items-end gap-0.5">
              <span className="text-paragraph-xs text-text-soft-400">You entered it</span>
              <span className="flex gap-3">
                <RowLink label={`Approve rate ${r.id} as ${FX_CHECKER}`} onClick={() => decideRate(r.id, true)}>Approve as checker</RowLink>
              </span>
            </span>
          ) : (
            <span className="flex gap-3">
              <RowLink label={`Approve rate ${r.id}`} onClick={() => decideRate(r.id, true)}>Approve</RowLink>
              <RowLink label={`Reject rate ${r.id}`} onClick={() => decideRate(r.id, false)}>Reject</RowLink>
            </span>
          )
        ) : null,
    },
  ];

  return (
    <div className="mt-6">
      <PaySection title="USD → SSP rate register" action={<Button size="sm" onClick={() => setAdding(true)}>Add effective rate</Button>}>
        <DataTable label="USD to SSP rate register" columns={columns} rows={rates} rowKey={(r) => r.id} minWidth={1040} pageSize={7} />
        {current && <p className="mt-3 text-paragraph-xs text-text-sub-600">The run uses {fmt(current.rate)} SSP per USD from {current.effective}.</p>}
      </PaySection>

      <Drawer
        open={adding}
        onClose={() => setAdding(false)}
        title="Add effective rate"
        subtitle="USD / SSP · a second person must approve it"
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" form="fx-form">
              Save rate
            </Button>
          </>
        }
      >
        <form id="fx-form" onSubmit={submit} noValidate className="flex flex-col gap-3 p-5">
          <Input label="Effective date" required type="date" min={today} value={form.effective} onChange={(e) => setForm({ ...form, effective: e.target.value })} invalid={!!errors.effective} hint={errors.effective} />
          <Input label="Rate · SSP per 1 USD" required inputMode="decimal" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value.replace(/[^\d.,]/g, '') })} placeholder={current ? fmt(current.rate) : '3,200'} invalid={!!errors.rate} hint={errors.rate} />
          <Input label="Source / evidence" required value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="e.g. BoSS circular 14/2026" invalid={!!errors.source} hint={errors.source} />
        </form>
      </Drawer>
    </div>
  );
}
