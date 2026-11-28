'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { RiCheckboxCircleFill, RiCloseCircleFill, RiDownload2Line, RiErrorWarningFill, RiInformationFill, RiLoader4Line, RiRefreshLine, RiSortDesc } from '@remixicon/react';
import { downloadCsv } from '@/components/leave/leave-toolbar';
import { PayDetailDrawer } from '@/components/payroll/pay-detail-drawer';
import { PaySection, usePayroll, type Issue, type OutputKey } from '@/components/payroll/payroll-shell';
import { StatStrip } from '@/components/overview/stat-strip';
import { Button, buttonClass } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { APPROVERS, DEDUCTION_SOURCES, fmt, INPUT_SOURCES, octoberNet, RUN, type HistoryEntry, type PayLine } from '@/lib/data/payroll';
import { cn } from '@/lib/cn';

const num = (n: number) => <span className="tabular-nums">{fmt(n)}</span>;

function Severity({ level }: { level: 'Blocking' | 'Warning' }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn('size-2 rounded-full', level === 'Blocking' ? 'bg-state-error' : 'bg-state-warning')} />
      {level}
    </span>
  );
}

/* ——— Payroll / Run Inputs and Exceptions / Blocking Payment Details ———
   Readiness checks list every blocker: missing payment details, inputs
   waiting for review and unpaid leave waiting for import. Resolve fixes
   payment details here, or opens the input. The file repeats one row three
   times; these are three different employees. */
type Check = { id: string; issue: string; source: string; severity: 'Blocking' | 'Warning'; next: string; href?: string; payment?: Issue };

export function ExceptionsView() {
  const { issues, inputs, employees, locked, resolvePayment, toast } = usePayroll();
  const [fixing, setFixing] = useState<Issue | null>(null);
  const [account, setAccount] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const name = (id: string) => employees.find((e) => e.id === id)?.name ?? id;
  const checks: Check[] = [
    ...issues.map((i) => ({ id: i.id, issue: i.issue, source: `${i.employee.id} / ${i.employee.name}`, severity: i.severity, next: i.next, payment: i })),
    ...inputs
      .filter((i) => i.status === 'Pending' || i.status === 'Awaiting import')
      .map((i) => {
        const src = INPUT_SOURCES.find((s) => s.source === i.source)!;
        return {
          id: i.ref,
          issue: i.status === 'Pending' ? `${src.label} input not reviewed` : 'Unpaid leave not imported',
          source: `${i.ref} / ${name(i.employeeId)}`,
          severity: 'Blocking' as const,
          next: i.status === 'Pending' ? 'Approve or reject the input' : 'Import into this run',
          href: src.path,
        };
      }),
  ];

  const recon = INPUT_SOURCES.map((s) => {
    const mine = inputs.filter((i) => i.source === s.source);
    const counted = mine.filter((i) => i.status === 'Approved' || i.status === 'Imported');
    const effect = counted.reduce((t, i) => t + i.amount, 0) * (DEDUCTION_SOURCES.includes(s.source) ? -1 : 1);
    return { source: s.label, href: s.path, approved: counted.length, pending: mine.filter((i) => i.status === 'Pending' || i.status === 'Awaiting import').length, effect };
  });

  function validate() {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      toast(checks.length ? `Recalculated · ${checks.length} blocking item${checks.length === 1 ? '' : 's'} left` : 'Recalculated · the run is ready for review');
    }, 900);
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!fixing) return;
    if (!/^\d{10,16}$/.test(account.replace(/\s/g, ''))) return setError('Enter the 10–16 digit CBE account number.');
    resolvePayment(fixing.employee.id, account.replace(/\s/g, ''));
    setFixing(null);
  }

  const columns: Column<Check>[] = [
    { key: 'i', header: 'Issue', width: 220, sort: (c) => c.issue, render: (c) => <span className="truncate text-label-sm text-text-strong-950">{c.issue}</span> },
    { key: 's', header: 'Employee / source', width: 220, sort: (c) => c.source, render: (c) => <span className="truncate">{c.source}</span> },
    { key: 'v', header: 'Severity', width: 120, render: (c) => <Severity level={c.severity} /> },
    { key: 'n', header: 'Next action', width: 220, render: (c) => <span className="truncate">{c.next}</span> },
    {
      key: 'a',
      header: '',
      width: 90,
      align: 'end',
      render: (c) =>
        c.payment ? (
          locked ? (
            <span className="text-text-soft-400">Locked</span>
          ) : (
            <RowLink
              label={`Resolve ${c.issue} for ${c.source}`}
              onClick={() => {
                setFixing(c.payment!);
                setAccount('');
                setError('');
              }}
            >
              Resolve
            </RowLink>
          )
        ) : (
          <Link href={c.href!} className="rounded text-label-sm text-primary-base transition duration-200 ease-out hover:text-primary-darker hover:underline">
            Resolve
          </Link>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PaySection
        title="Readiness checks"
        action={
          <button type="button" onClick={validate} disabled={checking} className="flex items-center gap-1 text-label-sm text-primary-base transition duration-200 ease-out hover:text-primary-darker disabled:text-text-soft-400">
            {checking ? <RiLoader4Line className="size-4 animate-spin" /> : <RiRefreshLine className="size-4" />}
            Validate &amp; recalculate preview ›
          </button>
        }
      >
        {checks.length === 0 ? (
          <div className="flex animate-[rise_300ms_ease-out_both] items-center gap-3 rounded-xl bg-[#E0FAEC] p-4 text-paragraph-sm text-[#0B4627]">
            <RiCheckboxCircleFill className="size-5 shrink-0 text-state-success" />
            No blocking issues. The run can go for review in Approvals.
          </div>
        ) : (
          <DataTable label="Readiness checks" columns={columns} rows={checks} rowKey={(c) => c.id} minWidth={820} pageSize={5} />
        )}
      </PaySection>

      <PaySection title="Input reconciliation" action={<Link href="/payroll/inputs" className="text-label-sm text-primary-base hover:text-primary-darker">Manage input ›</Link>}>
        <DataTable
          label="Input reconciliation"
          rows={recon}
          rowKey={(r) => r.source}
          minWidth={620}
          pageSize={6}
          columns={[
            { key: 's', header: 'Source', width: 220, render: (r) => <Link href={r.href} className="text-label-sm text-text-strong-950 hover:text-primary-base">{r.source}</Link> },
            { key: 'a', header: 'Approved inputs', width: 160, sort: (r) => r.approved, render: (r) => r.approved },
            { key: 'p', header: 'Pending / not imported', width: 180, sort: (r) => r.pending, render: (r) => <span className={r.pending ? 'text-state-warning' : ''}>{r.pending}</span> },
            { key: 'e', header: 'Amount effect', width: 160, sort: (r) => r.effect, render: (r) => <span className={cn('tabular-nums', r.effect < 0 && 'text-state-error')}>{r.effect < 0 ? `− ${fmt(-r.effect)}` : fmt(r.effect)}</span> },
          ]}
        />
      </PaySection>

      <Dialog
        open={!!fixing}
        onClose={() => setFixing(null)}
        title="Resolve payment details"
        description={fixing ? `${fixing.employee.name} · ${fixing.employee.id} has no bank account on file, so the bank file can't pay them.` : ''}
        footer={
          <>
            <Button
              variant="neutral-stroke"
              onClick={() => {
                if (!fixing) return;
                resolvePayment(fixing.employee.id, `0100${fixing.employee.id.slice(3)}0001`);
                setFixing(null);
              }}
            >
              Use HR record
            </Button>
            <Button type="submit" form="fix-payment">
              Save account
            </Button>
          </>
        }
      >
        <form id="fix-payment" onSubmit={save} noValidate>
          <Input
            label="CBE account number"
            inputMode="numeric"
            autoFocus
            value={account}
            onChange={(e) => {
              setAccount(e.target.value);
              setError('');
            }}
            placeholder="0100 0000 0000"
            invalid={!!error}
            hint={error || 'Checked against the employee’s source record.'}
          />
        </form>
      </Dialog>
    </div>
  );
}

/* ——— Payroll / Pay Register / Employee Earnings and Deductions ———
   The file labels the allowances column "Next action"; it reads
   "Allowances". View opens the payroll detail drawer. */
const REGISTER_SORTS = ['Sort by', 'Highest net', 'Lowest net', 'Name A–Z', 'Department'];

export function RegisterView() {
  const { lines } = usePayroll();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(REGISTER_SORTS[0]);
  const [open, setOpen] = useState<PayLine | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = lines.filter((l) => !q || `${l.employee.id} ${l.employee.name} ${l.employee.department}`.toLowerCase().includes(q));
    if (sort === 'Highest net') return [...list].sort((a, b) => b.net - a.net);
    if (sort === 'Lowest net') return [...list].sort((a, b) => a.net - b.net);
    if (sort === 'Name A–Z') return [...list].sort((a, b) => a.employee.name.localeCompare(b.employee.name));
    if (sort === 'Department') return [...list].sort((a, b) => a.employee.department.localeCompare(b.employee.department));
    return list;
  }, [lines, query, sort]);

  const allowances = (l: PayLine) => l.employee.housing + l.employee.transport + l.employee.hardship + l.employee.responsibility;

  function exportIt() {
    downloadCsv(
      `pay-register-${RUN.period}.csv`,
      ['Staff ID', 'Employee', 'Department', 'Grade', 'Basic', 'Allowances', 'Variable pay', 'Gross', 'Deductions', 'Net'],
      rows.map((l) => [l.employee.id, l.employee.name, l.employee.department, l.employee.grade, l.employee.basic, allowances(l), l.variable, l.gross, l.totalDeductions, l.net]),
    );
  }

  const columns: Column<PayLine>[] = [
    {
      key: 'e',
      header: 'Employee',
      width: 160,
      sort: (l) => l.employee.name,
      render: (l) => (
        <span className="min-w-0">
          <span className="block truncate text-label-sm text-text-strong-950">{l.employee.name}</span>
          <span className="block text-paragraph-xs text-text-soft-400">{l.employee.id}</span>
        </span>
      ),
    },
    { key: 'g', header: 'Grade', width: 80, sort: (l) => l.employee.grade, render: (l) => l.employee.grade },
    { key: 'b', header: 'Basic', width: 110, sort: (l) => l.employee.basic, render: (l) => num(l.employee.basic) },
    { key: 'al', header: 'Allowances', width: 120, sort: allowances, render: (l) => num(allowances(l)) },
    { key: 'v', header: 'Variable pay', width: 120, sort: (l) => l.variable, render: (l) => <span className={cn('tabular-nums', l.variable > 0 && 'text-text-strong-950')}>{fmt(l.variable)}</span> },
    { key: 'gr', header: 'Gross', width: 110, sort: (l) => l.gross, render: (l) => num(l.gross) },
    { key: 'd', header: 'Deductions', width: 120, sort: (l) => l.totalDeductions, render: (l) => num(l.totalDeductions) },
    { key: 'n', header: 'Net', width: 110, sort: (l) => l.net, render: (l) => <span className="tabular-nums text-label-sm text-text-strong-950">{fmt(l.net)}</span> },
    { key: 'a', header: '', width: 60, align: 'end', render: (l) => <RowLink label={`View ${l.employee.name}`} onClick={() => setOpen(l)}>View</RowLink> },
  ];

  return (
    <PaySection
      title="Pay register"
      action={
        <button type="button" onClick={exportIt} className={buttonClass({ variant: 'neutral-stroke', size: 'sm' })}>
          <RiDownload2Line />
          Export register
        </button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search employee / ID" aria-label="Search employee or ID" className="min-w-[240px] flex-1 sm:max-w-[433px]" />
        <Select size="sm" icon={<RiSortDesc />} options={REGISTER_SORTS} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by" className="ml-auto w-[160px]" />
      </div>
      <div className="mt-4">
        <DataTable label="Pay register" columns={columns} rows={rows} rowKey={(l) => l.employee.id} onRowClick={setOpen} empty="No matching records." minWidth={960} pageSize={7} />
      </div>
      <PayDetailDrawer line={open ? (lines.find((l) => l.employee.id === open.employee.id) ?? null) : null} onClose={() => setOpen(null)} />
    </PaySection>
  );
}

/* ——— Payroll / Variance / No Matching Records ———
   October's net is the same pay without this month's inputs, so the
   table lists exactly who an input changed and why. */
export function VarianceView() {
  const { lines, inputs } = usePayroll();
  const [query, setQuery] = useState('');

  const changed = useMemo(
    () =>
      lines
        .map((l) => ({ line: l, october: octoberNet(l.employee) }))
        .filter((r) => r.line.net !== r.october)
        .map((r) => ({
          ...r,
          change: r.line.net - r.october,
          reason: inputs
            .filter((i) => i.employeeId === r.line.employee.id && (i.status === 'Approved' || i.status === 'Imported'))
            .map((i) => `${i.ref} · ${i.item}`)
            .join(', '),
        })),
    [lines, inputs],
  );

  const q = query.trim().toLowerCase();
  const rows = changed.filter((r) => !q || `${r.line.employee.id} ${r.line.employee.name}`.toLowerCase().includes(q));
  const current = lines.reduce((t, l) => t + l.net, 0);
  const october = lines.reduce((t, l) => t + octoberNet(l.employee), 0);

  return (
    <>
      <StatStrip
        className="pt-0"
        items={[
          { label: 'Current net', value: fmt(current) },
          { label: 'October net', value: fmt(october) },
          { label: 'Net difference', value: fmt(current - october) },
          { label: 'Employees changed', value: String(changed.length) },
        ]}
      />
      <div className="mt-5">
        <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search employee / ID" aria-label="Search employee or ID" className="w-full" />
      </div>
      <div className="mt-4">
        <DataTable
          label="Net pay variance"
          rows={rows}
          rowKey={(r) => r.line.employee.id}
          empty={changed.length ? 'No matching records.' : 'No one’s net pay changed from October. Approved inputs show here.'}
          minWidth={820}
          pageSize={7}
          columns={[
            { key: 'e', header: 'Employee', width: 170, sort: (r) => r.line.employee.name, render: (r) => <span className="truncate text-label-sm text-text-strong-950">{r.line.employee.name}</span> },
            { key: 'o', header: 'October net', width: 150, sort: (r) => r.october, render: (r) => num(r.october) },
            { key: 'c', header: 'Current net', width: 150, sort: (r) => r.line.net, render: (r) => num(r.line.net) },
            {
              key: 'd',
              header: 'Change',
              width: 150,
              sort: (r) => r.change,
              render: (r) => <span className={cn('tabular-nums', r.change > 0 ? 'text-state-success' : 'text-state-error')}>{r.change > 0 ? '+' : '−'}{fmt(Math.abs(r.change))}</span>,
            },
            { key: 'r', header: 'Reason / evidence', width: 260, render: (r) => <span className="truncate" title={r.reason}>{r.reason}</span> },
          ]}
        />
      </div>
    </>
  );
}

/* ——— Payroll / Verification / Blocking Source Exceptions ———
   The checks are worked out from the run; the reviewer ticks the three
   confirmations and verifies. */
const CONFIRMATIONS = [
  'Compared pay register and prior-period variance',
  'Verified authorized source inputs and unpaid leave',
  'Reviewed tax/contribution configuration and payment data',
];

function Result({ text, tone }: { text: string; tone: 'ok' | 'bad' | 'info' }) {
  const Icon = tone === 'ok' ? RiCheckboxCircleFill : tone === 'bad' ? RiCloseCircleFill : RiInformationFill;
  return (
    <span className="flex items-center gap-1.5">
      <Icon aria-hidden className={cn('size-4', tone === 'ok' ? 'text-state-success' : tone === 'bad' ? 'text-state-error' : 'text-text-soft-400')} />
      {text}
    </span>
  );
}

export function VerificationView() {
  const { lines, sum, issues, pendingChecks, awaitingImport, status, checklist, tick, verify, rate } = usePayroll();
  const blockers = issues.length + pendingChecks + awaitingImport;
  const negative = lines.filter((l) => l.net < 0).length;
  const balanced = sum.gross - sum.deductions === sum.net;
  const canVerify = status === 'In review' && blockers === 0 && checklist.every(Boolean);
  const why =
    status === 'Draft'
      ? 'Submit the run for review in Approvals first.'
      : status !== 'In review'
        ? `The run is already ${status.toLowerCase()}.`
        : blockers
          ? `Resolve the ${blockers} blocking item${blockers === 1 ? '' : 's'} in Inputs & exceptions.`
          : !checklist.every(Boolean)
            ? 'Tick all three confirmations.'
            : '';

  const checks = [
    { check: 'Employees included', recorded: fmt(sum.headcount), result: <Result text="Recorded" tone="ok" /> },
    { check: 'Gross less deductions equals net', recorded: `${fmt(sum.gross - sum.deductions)} = ${fmt(sum.net)}`, result: <Result text={balanced ? 'Balanced' : 'Out of balance'} tone={balanced ? 'ok' : 'bad'} /> },
    { check: 'Unresolved input/source exceptions', recorded: String(blockers), result: <Result text={blockers ? 'Blocking' : 'Clear'} tone={blockers ? 'bad' : 'ok'} /> },
    { check: 'Negative net pay', recorded: String(negative), result: <Result text={negative ? 'Blocking' : 'Clear'} tone={negative ? 'bad' : 'ok'} /> },
    { check: 'Configuration / rate snapshot', recorded: `${RUN.configuration} · FX ${rate ? fmt(rate.rate) : '—'}`, result: <Result text="Illustrative" tone="info" /> },
  ];

  return (
    <PaySection title="Verification checks">
      <DataTable
        label="Verification checks"
        rows={checks}
        rowKey={(c) => c.check}
        minWidth={640}
        pageSize={5}
        columns={[
          { key: 'c', header: 'Check', width: 310, render: (c) => <span className="text-label-sm text-text-strong-950">{c.check}</span> },
          { key: 'r', header: 'Expected / recorded', width: 380, render: (c) => <span className="tabular-nums">{c.recorded}</span> },
          { key: 's', header: 'Result', width: 180, render: (c) => c.result },
        ]}
      />
      <fieldset className="mt-6 rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200">
        <legend className="px-1 text-label-sm text-text-strong-950">Reviewer confirmations</legend>
        <div className="flex flex-col gap-3">
          {CONFIRMATIONS.map((c, i) => (
            <Checkbox key={c} label={c} checked={checklist[i]} disabled={status !== 'In review'} onChange={(e) => tick(i, e.target.checked)} />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button onClick={verify} disabled={!canVerify}>
            Confirm verification
          </Button>
          {why && (
            <p className="flex items-center gap-1 text-paragraph-xs text-text-sub-600">
              <RiErrorWarningFill className="size-4 text-text-soft-400" />
              {why}
            </p>
          )}
          {status === 'Verified' || status === 'Approved' ? <StatusBadge status={status} /> : null}
        </div>
      </fieldset>
    </PaySection>
  );
}

/* ——— Payroll / Approvals / Draft Run Summary ———
   Maker, independent reviewer and final approver, the three buttons, and
   the history. Return for correction asks why. */
export function ApprovalsView() {
  const { sum, status, history, issues, pendingChecks, awaitingImport, submitForReview, approve, returnForCorrection } = usePayroll();
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const blockers = issues.length + pendingChecks + awaitingImport;

  const rows = [
    ['Scope', `CBE South Sudan · ${fmt(sum.headcount)} employees`],
    ['Net amount for approval', `SSP ${fmt(sum.net)}`],
    ['Maker / preparer', APPROVERS.maker],
    ['Independent reviewer', APPROVERS.reviewer],
    ['Final approver', APPROVERS.approver],
  ];

  return (
    <div className="flex flex-col gap-8">
      <PaySection title="Run approval summary" action={<StatusBadge status={status} />}>
        <dl className="overflow-hidden rounded-2xl ring-1 ring-inset ring-stroke-soft-200">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-1 gap-1 border-b border-stroke-soft-200 px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <dt className="text-paragraph-sm text-text-sub-600">{k}</dt>
              <dd className="text-label-sm text-text-strong-950">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-paragraph-xs text-text-sub-600">
          Status: <span className="text-label-xs text-text-strong-950">{status}</span>
          {status === 'Draft' && blockers > 0 && ` · resolve ${blockers} blocking item${blockers === 1 ? '' : 's'} before submitting`}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={submitForReview} disabled={status !== 'Draft' || blockers > 0}>
            Submit for review
          </Button>
          <Button
            variant="neutral-stroke"
            disabled={status !== 'In review' && status !== 'Verified'}
            onClick={() => {
              setNote('');
              setError('');
              setReturning(true);
            }}
          >
            Return for correction
          </Button>
          <Button variant="neutral-stroke" onClick={approve} disabled={status !== 'Verified'} className="enabled:text-primary-base enabled:ring-primary-base/40">
            Approve payroll
          </Button>
        </div>
      </PaySection>

      <PaySection title="Approval and change history">
        <DataTable<HistoryEntry>
          label="Approval and change history"
          rows={history}
          rowKey={(h) => h.at + h.action}
          empty="No actions recorded yet."
          minWidth={720}
          pageSize={5}
          columns={[
            { key: 'a', header: 'Action', width: 200, render: (h) => <span className="text-label-sm text-text-strong-950">{h.action}</span> },
            { key: 'w', header: 'By', width: 220, render: (h) => h.who },
            { key: 't', header: 'Time', width: 160, render: (h) => h.at },
            { key: 'n', header: 'Note', width: 260, render: (h) => <span className="truncate">{h.note ?? '—'}</span> },
          ]}
        />
      </PaySection>

      <Dialog
        open={returning}
        onClose={() => setReturning(false)}
        title="Return for correction"
        description="The run goes back to Draft as a new version. Say what needs fixing."
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setReturning(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (note.trim().length < 5) return setError('Add a short reason (at least 5 characters).');
                returnForCorrection(note.trim());
                setReturning(false);
              }}
            >
              Return run
            </Button>
          </>
        }
      >
        <Input label="Reason" autoFocus value={note} onChange={(e) => { setNote(e.target.value); setError(''); }} placeholder="e.g. Overtime for Operations not evidenced" invalid={!!error} hint={error} />
      </Dialog>
    </div>
  );
}

/* ——— Payroll / Outputs / Approval Required and Payment Not Initiated ———
   Outputs unlock once the run is approved. The bank file and the two
   summaries download as CSV; payslips publish to the Payslips tab. A
   payment is only recorded with the bank's reference. */
const OUTPUTS: { key: OutputKey; label: string; purpose: string; action: string }[] = [
  { key: 'bank', label: 'Bank disbursement file', purpose: 'Sample instruction CSV; never transmitted', action: 'Generate CSV' },
  { key: 'gl', label: 'GL-ready cost summary', purpose: 'Balanced summary for reconciliation', action: 'Generate' },
  { key: 'statutory', label: 'Statutory schedules', purpose: 'Tax and contribution figures for review', action: 'Generate' },
  { key: 'payslips', label: 'Employee payslips', purpose: 'Publish statements to employee self-service', action: 'Publish' },
];

export function OutputsView() {
  const { status, outputs, outputHistory, lines, sum, payment, generate, recordPayment } = usePayroll();
  const [ref, setRef] = useState('');
  const [error, setError] = useState('');
  const approved = status === 'Approved';

  function run(key: OutputKey, label: string) {
    if (key === 'bank')
      downloadCsv(`bank-disbursement-${RUN.period}.csv`, ['Staff ID', 'Employee', 'Account', 'Net SSP'], lines.map((l) => [l.employee.id, l.employee.name, l.employee.bankAccount ?? '', l.net]));
    if (key === 'gl')
      downloadCsv(`gl-cost-summary-${RUN.period}.csv`, ['Account', 'Debit', 'Credit'], [
        ['Salaries and wages expense', sum.gross, 0],
        ['Employer NSIF expense', sum.employer, 0],
        ['PAYE payable', 0, sum.tax],
        ['NSIF payable', 0, sum.employeeNsif + sum.employer],
        ['Other deductions payable', 0, sum.deductions - sum.tax - sum.employeeNsif],
        ['Net salaries payable', 0, sum.net],
      ]);
    if (key === 'statutory')
      downloadCsv(`statutory-schedules-${RUN.period}.csv`, ['Staff ID', 'Employee', 'Gross', 'PAYE', 'NSIF employee', 'NSIF employer'], lines.map((l) => [l.employee.id, l.employee.name, l.gross, l.tax, l.employeeNsif, l.employerNsif]));
    generate(key, label);
  }

  function record(e: FormEvent) {
    e.preventDefault();
    if (!outputs.bank) return setError('Generate the bank disbursement file first.');
    if (ref.trim().length < 4) return setError('Enter the reference the bank gave you.');
    recordPayment(ref.trim().toUpperCase());
    setRef('');
  }

  const state = (key: OutputKey) => (!approved ? 'Approval required' : outputs[key] ? (key === 'payslips' ? 'Published' : 'Generated') : 'Ready');

  return (
    <div className="flex flex-col gap-8">
      <PaySection title="Release outputs">
        <DataTable
          label="Release outputs"
          rows={OUTPUTS}
          rowKey={(o) => o.key}
          minWidth={760}
          pageSize={4}
          columns={[
            { key: 'o', header: 'Output', width: 220, render: (o) => <span className="text-label-sm text-text-strong-950">{o.label}</span> },
            { key: 'p', header: 'Purpose', width: 340, render: (o) => <span className="truncate">{o.purpose}</span> },
            {
              key: 's',
              header: 'State',
              width: 170,
              render: (o) => <StatusBadge status={state(o.key)} />,
            },
            {
              key: 'a',
              header: '',
              width: 120,
              align: 'end',
              render: (o) =>
                approved ? (
                  <RowLink label={`${o.action} ${o.label}`} onClick={() => run(o.key, o.label)}>
                    {outputs[o.key] ? (o.key === 'payslips' ? 'Republish' : 'Download again') : o.action}
                  </RowLink>
                ) : (
                  <Link href="/payroll/run/approvals" className="text-label-sm text-text-soft-400 hover:text-text-sub-600">
                    {o.action}
                  </Link>
                ),
            },
          ]}
        />
        {!approved && <p className="mt-2 text-paragraph-xs text-text-sub-600">Outputs unlock once the run is approved (currently {status.toLowerCase()}).</p>}
      </PaySection>

      <PaySection title="Disbursement tracking" action={<StatusBadge status={payment ? 'Paid' : outputs.bank ? 'Bank file generated' : 'Not initiated'} />}>
        <div className="rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200">
          <p className="flex items-center gap-2 text-paragraph-sm text-text-sub-600">
            <RiInformationFill className="size-4 shrink-0 text-text-soft-400" />
            A downloaded bank file is not confirmation of payment.
          </p>
          <p className="mt-2 text-label-sm text-text-strong-950">
            {payment ? `Paid · ${payment.ref} · recorded ${payment.at}` : outputs.bank ? 'Bank file generated · waiting for the bank’s reference' : 'Not initiated'}
          </p>
          {!payment && (
            <form onSubmit={record} noValidate className="mt-4 flex flex-wrap items-end gap-3">
              <Input
                label="Record external payment reference"
                value={ref}
                onChange={(e) => {
                  setRef(e.target.value);
                  setError('');
                }}
                placeholder="e.g. BOSS-89105"
                disabled={!approved}
                invalid={!!error}
                hint={error}
                className="min-w-[240px] flex-1 sm:max-w-[360px]"
              />
              <Button type="submit" disabled={!approved}>
                Record payment
              </Button>
            </form>
          )}
        </div>
      </PaySection>

      <PaySection title="Generated output history">
        <DataTable
          label="Generated output history"
          rows={outputHistory}
          rowKey={(h) => h.at + h.key}
          empty="No actions recorded yet."
          minWidth={720}
          pageSize={5}
          columns={[
            { key: 'g', header: 'Generated', width: 260, render: (h) => <span className="text-label-sm text-text-strong-950">{h.label}</span> },
            { key: 't', header: 'Time', width: 200, render: (h) => h.at },
            { key: 'b', header: 'By', width: 200, render: (h) => h.by },
            { key: 's', header: 'Scope', width: 160, render: (h) => h.scope },
          ]}
        />
      </PaySection>
    </div>
  );
}
