'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { RiCheckLine } from '@remixicon/react';
import { StatStrip, trendCaption } from '@/components/overview/stat-strip';
import { ArrowLink, PaySection, usePayroll } from '@/components/payroll/payroll-shell';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { StatusBadge } from '@/components/ui/status-badge';
import { useRouter } from 'next/navigation';
import { fmt, PAY_DEPARTMENTS, pastRuns, RUN, RUN_STEPS } from '@/lib/data/payroll';
import { cn } from '@/lib/cn';

/* Payroll / Overview / November 2026 Run Readiness: four figures, the
   readiness stepper with its three status lines, the run control summary
   beside it, payroll by department and the runs list. Every figure is
   worked out from the run, so resolving an issue or approving an input
   changes it here. The trend captions are the file's. */
type DeptRow = { department: string; employees: number; gross: number; deductions: number; net: number; employer: number; cost: number };
type RunRow = { id: string; period: string; population: number; status: string; output: string };

function Stepper() {
  const { status } = usePayroll();
  const current = RUN_STEPS.indexOf(status);
  return (
    <ol className="flex items-center">
      {RUN_STEPS.map((step, i) => {
        const done = i < current || status === 'Approved';
        const now = i === current && status !== 'Approved';
        return (
          <li key={step} className={cn('flex items-center', i < RUN_STEPS.length - 1 && 'flex-1')}>
            <span className="flex shrink-0 items-center gap-2">
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full text-label-xs transition duration-300 ease-out',
                  done && 'bg-state-success text-text-white-0',
                  now && 'bg-primary-base text-text-white-0 ring-4 ring-primary-base/15',
                  !done && !now && 'bg-bg-weak-50 text-text-soft-400 ring-1 ring-inset ring-stroke-soft-200',
                )}
              >
                {done ? <RiCheckLine className="size-4 animate-[rise_250ms_ease-out_both]" /> : i + 1}
              </span>
              <span className={cn('whitespace-nowrap text-label-sm', done || now ? 'text-text-strong-950' : 'text-text-soft-400')}>{step}</span>
            </span>
            {i < RUN_STEPS.length - 1 && (
              <span aria-hidden className="mx-3 h-px flex-1 overflow-hidden bg-stroke-soft-200">
                <span className={cn('block h-full origin-left bg-state-success transition-transform duration-500 ease-out', done ? 'scale-x-100' : 'scale-x-0')} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function StatusLine({ title, text, href, action, tone }: { title: string; text: string; href: string; action: string; tone: 'error' | 'warning' | 'success' | 'neutral' }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span
        aria-hidden
        className={cn(
          'size-2 shrink-0 rounded-full',
          tone === 'error' && 'bg-state-error',
          tone === 'warning' && 'bg-state-warning',
          tone === 'success' && 'bg-state-success',
          tone === 'neutral' && 'bg-text-soft-400',
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="text-label-sm text-text-strong-950">{title}</p>
        <p className="text-paragraph-xs text-text-sub-600">{text}</p>
      </div>
      <ArrowLink href={href}>{action}</ArrowLink>
    </li>
  );
}

export function PayrollOverview() {
  const router = useRouter();
  const { lines, sum, issues, pendingChecks, awaitingImport, status, version, outputs, payment, rate } = usePayroll();

  const byDept = useMemo<DeptRow[]>(
    () =>
      PAY_DEPARTMENTS.map((department) => {
        const ls = lines.filter((l) => l.employee.department === department);
        const s = (f: (l: (typeof ls)[number]) => number) => ls.reduce((t, l) => t + f(l), 0);
        return { department, employees: ls.length, gross: s((l) => l.gross), deductions: s((l) => l.totalDeductions), net: s((l) => l.net), employer: s((l) => l.employerNsif), cost: s((l) => l.cost) };
      }),
    [lines],
  );

  const blocking = issues.length + pendingChecks + awaitingImport;
  const outputState = payment ? `Paid · ${payment.ref}` : outputs.bank ? 'Bank file generated' : status === 'Approved' ? 'Ready to release' : 'Not released';
  const runs: RunRow[] = [{ id: RUN.id, period: RUN.period, population: sum.headcount, status, output: outputState }, ...pastRuns];

  const deptColumns: Column<DeptRow>[] = [
    { key: 'd', header: 'Department', width: 170, sort: (r) => r.department, render: (r) => <span className="truncate text-label-sm text-text-strong-950">{r.department}</span> },
    { key: 'e', header: 'Employee', width: 100, sort: (r) => r.employees, render: (r) => fmt(r.employees) },
    { key: 'g', header: 'Gross', width: 130, sort: (r) => r.gross, render: (r) => <span className="tabular-nums">{fmt(r.gross)}</span> },
    { key: 'x', header: 'Deductions', width: 130, sort: (r) => r.deductions, render: (r) => <span className="tabular-nums">{fmt(r.deductions)}</span> },
    { key: 'n', header: 'Net payable', width: 130, sort: (r) => r.net, render: (r) => <span className="tabular-nums">{fmt(r.net)}</span> },
    { key: 'c', header: 'Employer contribution', width: 160, sort: (r) => r.employer, render: (r) => <span className="tabular-nums">{fmt(r.employer)}</span> },
    { key: 't', header: 'Total cost', width: 130, sort: (r) => r.cost, render: (r) => <span className="tabular-nums text-text-strong-950">{fmt(r.cost)}</span> },
  ];

  const runColumns: Column<RunRow>[] = [
    { key: 'r', header: 'Run', width: 200, sort: (r) => r.id, render: (r) => <span className="text-label-sm text-text-strong-950">{r.id}</span> },
    { key: 'p', header: 'Period', width: 160, sort: (r) => r.period, render: (r) => r.period },
    { key: 'n', header: 'Population', width: 160, sort: (r) => r.population, render: (r) => fmt(r.population) },
    { key: 's', header: 'Status', width: 160, sort: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
    { key: 'o', header: 'Output state', width: 220, sort: (r) => r.output, render: (r) => <span className="truncate">{r.output}</span> },
    {
      key: 'a',
      header: '',
      width: 80,
      align: 'end',
      render: (r) => (r.id === RUN.id ? <RowLink label={`Open ${r.id}`} onClick={() => router.push('/payroll/run')}>Open</RowLink> : <span className="text-text-soft-400">Closed</span>),
    },
  ];

  return (
    <>
      <StatStrip
        items={[
          { label: 'Gross earnings', value: fmt(sum.gross), caption: trendCaption('+1%', 'vs Last year', 'up') },
          { label: 'Deductions', value: fmt(sum.deductions), caption: trendCaption('+2%', 'vs Last year', 'up') },
          { label: 'Net payable', value: fmt(sum.net), caption: trendCaption('-0.5%', 'vs last year', 'down') },
          { label: 'Total employer cost', value: fmt(sum.cost), caption: trendCaption('-1%', 'vs last year', 'down') },
        ]}
      />

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <section className="animate-[rise_450ms_ease-out_both] rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200" style={{ animationDelay: '80ms' }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-label-md text-text-strong-950">{RUN.period} payroll readiness</h2>
            <ArrowLink href="/payroll/run">Open run</ArrowLink>
          </div>
          <div tabIndex={0} role="region" aria-label="Department payroll totals" className="mt-5 overflow-x-auto pb-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-base">
            <div className="min-w-[440px]">
              <Stepper />
            </div>
          </div>
          <ul className="mt-4 divide-y divide-stroke-soft-200">
            <StatusLine
              tone={blocking ? 'error' : 'success'}
              title={blocking ? `${blocking} blocking issue${blocking === 1 ? '' : 's'}` : 'No blocking issues'}
              text="Includes unresolved inputs and payment data for the whole entity run."
              href="/payroll/run"
              action="Review"
            />
            <StatusLine
              tone={outputs.payslips ? 'success' : 'neutral'}
              title={outputs.payslips ? 'Payslips published' : 'Payslips not published'}
              text="Publication and bank payment are tracked separately."
              href="/payroll/run/outputs"
              action="Outputs"
            />
            <StatusLine
              tone={payment ? 'success' : status === 'Approved' ? 'warning' : 'neutral'}
              title={payment ? `Payment: recorded · ${payment.ref}` : 'Payment: Not initiated'}
              text="Disbursement follows independent run approval."
              href="/payroll/run/approvals"
              action="Approval"
            />
          </ul>
        </section>

        <section className="animate-[rise_450ms_ease-out_both] rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200" style={{ animationDelay: '140ms' }}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-label-md text-text-strong-950">Run control summary</h2>
            <span className="rounded-md bg-bg-weak-50 px-2 py-0.5 text-label-xs text-text-sub-600">{RUN.id}</span>
          </div>
          <div className="mt-4 divide-y divide-stroke-soft-200">
            {[
              ['Whole entity headcount', fmt(sum.headcount), '/payroll/run/register'],
              ['Pending input checks', String(pendingChecks), '/payroll/inputs/overtime'],
              ['Unpaid handoffs to import', String(awaitingImport), '/payroll/inputs/unpaid-leave'],
              ['Configuration', RUN.configuration, '/payroll/run/verification'],
              ['Currency / FX', rate ? `SSP - USD at ${fmt(rate.rate)}` : 'No approved rate', '/payroll/fx'],
              ['Run version', String(version), '/payroll/run/approvals'],
            ].map(([k, v, href]) => (
              <Link key={k} href={href} className="group flex items-center justify-between gap-3 py-2.5 text-paragraph-sm transition-[padding] duration-200 ease-out hover:pl-1">
                <span className="text-text-sub-600 group-hover:text-text-strong-950">{k}</span>
                <span className="text-label-sm tabular-nums text-text-strong-950">{v}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <PaySection title="Payroll by department" className="mt-8 animate-[rise_450ms_ease-out_both]" action={<ArrowLink href="/payroll/run/register">Pay register</ArrowLink>}>
        <DataTable label="Payroll by department" columns={deptColumns} rows={byDept} rowKey={(r) => r.department} minWidth={900} pageSize={7} />
      </PaySection>

      <PaySection title="Payroll runs" className="mt-8 animate-[rise_450ms_ease-out_both]">
        <DataTable label="Payroll runs" columns={runColumns} rows={runs} rowKey={(r) => r.id} minWidth={820} pageSize={5} onRowClick={(r) => r.id === RUN.id && router.push('/payroll/run')} />
      </PaySection>
    </>
  );
}
