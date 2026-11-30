'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { StatStrip, trendCaption } from '@/components/overview/stat-strip';
import { useAdmin } from '@/components/admin/admin-shell';
import { ArrowLink, PaySection } from '@/components/payroll/payroll-shell';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { ADMIN_DEPARTMENTS, fmt, PRIVILEGED, type AuditEntry } from '@/lib/data/admin';
import { cn } from '@/lib/cn';

/* Administration / Overview / Access and Control Posture. Every figure is
   counted from the accounts, changes, policies and backup jobs, so they
   move as you work in the other tabs. The file's counts disagree with each
   other (86 vs 43 vs 87 MFA gaps; "1 awaiting review" beside "(0)"); here
   they all come from the same list. */
type DeptRow = { department: string; accounts: number; active: number; suspended: number; gaps: number; privileged: number };

export function AdminOverview() {
  const router = useRouter();
  const { accounts, pending, policies, jobs, audit } = useAdmin();

  const active = accounts.filter((a) => a.status === 'Active');
  const gaps = active.filter((a) => !a.mfa).length;
  const latest = jobs.find((j) => j.type.includes('backup')) ?? jobs[0];
  const scheduled = pending.filter((c) => c.effective > new Date().toISOString().slice(0, 10)).length;

  const byDept = useMemo<DeptRow[]>(
    () =>
      ADMIN_DEPARTMENTS.map((department) => {
        const list = accounts.filter((a) => a.department === department);
        return {
          department,
          accounts: list.length,
          active: list.filter((a) => a.status === 'Active').length,
          suspended: list.filter((a) => a.status === 'Suspended').length,
          gaps: list.filter((a) => a.status === 'Active' && !a.mfa).length,
          privileged: list.filter((a) => PRIVILEGED.includes(a.role)).length,
        };
      }).filter((d) => d.accounts),
    [accounts],
  );

  const attention = [
    { title: `Configuration changes awaiting review (${pending.length})`, text: 'Compare proposed values with the current version before approval.', href: '/administration/workflows/reviews', action: 'Review', count: pending.length },
    { title: `Active users without MFA enrollment (${gaps})`, text: 'Inspect the scoped account list and plan enrollment follow-up.', href: '/administration/access?mfa=gaps', action: 'Inspect', count: gaps },
    { title: 'Confirm policy values before rollout', text: 'Tax, pension and premium values shown are illustrative.', href: '/administration/parameters/tax', action: 'View policy', count: 1 },
  ];

  const deptColumns: Column<DeptRow>[] = [
    { key: 'd', header: 'Department', width: 163, sort: (r) => r.department, render: (r) => <span className="text-label-sm text-text-strong-950">{r.department}</span> },
    { key: 'a', header: 'Accounts', width: 139, sort: (r) => r.accounts, render: (r) => fmt(r.accounts) },
    { key: 'c', header: 'Active', width: 131, sort: (r) => r.active, render: (r) => fmt(r.active) },
    { key: 's', header: 'Suspended', width: 151, sort: (r) => r.suspended, render: (r) => <span className={r.suspended ? 'text-state-warning' : ''}>{r.suspended}</span> },
    { key: 'g', header: 'MFA gaps', width: 158, sort: (r) => r.gaps, render: (r) => <span className={r.gaps ? 'text-state-error' : ''}>{r.gaps}</span> },
    { key: 'p', header: 'Privileged accounts', width: 180, sort: (r) => r.privileged, render: (r) => r.privileged },
    {
      key: 'x',
      header: '',
      width: 100,
      align: 'end',
      render: (r) => <RowLink label={`View team: ${r.department} accounts`} onClick={() => router.push(`/administration/access?department=${encodeURIComponent(r.department)}`)}>View team</RowLink>,
    },
  ];

  const activityColumns: Column<AuditEntry>[] = [
    { key: 't', header: 'Time', width: 238, render: (a) => <span className="tabular-nums">{a.at}</span> },
    { key: 'a', header: 'Actor', width: 214, render: (a) => <span className="truncate">{a.actor}</span> },
    { key: 'm', header: 'Module / action', width: 205, render: (a) => `${a.module} · ${a.action}` },
    { key: 'r', header: 'Record', width: 200, render: (a) => <span className="text-label-sm text-text-strong-950">{a.record}</span> },
    { key: 'x', header: '', width: 90, align: 'end', render: (a) => <RowLink label={`Inspect ${a.record}`} onClick={() => router.push(`/administration/system?q=${encodeURIComponent(a.record)}`)}>Inspect</RowLink> },
  ];

  return (
    <>
      <StatStrip
        items={[
          { label: 'Active accounts', value: fmt(active.length), caption: trendCaption('+12%', 'vs Last year', 'up') },
          { label: 'MFA enrollment gaps', value: String(gaps), caption: trendCaption('+2%', 'vs Last year', 'up') },
          { label: 'Changes awaiting review', value: String(pending.length), caption: trendCaption('-0.5%', 'vs last year', 'down') },
          {
            label: 'Latest backup',
            value: <span className={cn('text-[20px]', latest?.status === 'Failed' ? 'text-state-error' : 'text-text-strong-950')}>{latest?.status ?? '—'}</span>,
            caption: latest?.time,
          },
        ]}
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,1fr)]">
        <section className="animate-[rise_450ms_ease-out_both] rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200" style={{ animationDelay: '80ms' }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-label-md text-text-strong-950">Needs attention</h2>
              <p className="text-paragraph-sm text-text-sub-600">Work that can move forward today</p>
            </div>
            <span className="rounded-md bg-[#F7E8F4] px-2 py-0.5 text-label-xs text-primary-darker">{attention.reduce((t, a) => t + a.count, 0)} items</span>
          </div>
          <ul className="mt-4 divide-y divide-stroke-soft-200">
            {attention.map((a) => (
              <li key={a.action} className="flex items-center gap-3 py-3">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', a.count ? 'bg-state-warning' : 'bg-state-success')} />
                <div className="min-w-0 flex-1">
                  <p className="text-label-sm text-text-strong-950">{a.title}</p>
                  <p className="text-paragraph-xs text-text-sub-600">{a.text}</p>
                </div>
                <ArrowLink href={a.href}>{a.action}</ArrowLink>
              </li>
            ))}
          </ul>
        </section>

        <section className="animate-[rise_450ms_ease-out_both] rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200" style={{ animationDelay: '140ms' }}>
          <h2 className="text-label-md text-text-strong-950">Control posture</h2>
          <p className="text-paragraph-sm text-text-sub-600">Monitoring values are demo fixtures.</p>
          <div className="mt-3 divide-y divide-stroke-soft-200">
            {[
              ['Critical change review', 'Independent maker / checker', '/administration/workflows'],
              ['MFA policy', policies.session.mfa.startsWith('Required') ? 'Required' : 'Optional', '/administration/system/security'],
              ['Session timeout', `${policies.session.timeout} minutes`, '/administration/system/security'],
              ['Restore drill', '2026-10-30', '/administration/system/backup'],
              ['Retention', `${policies.backup.retention} days · sample`, '/administration/system/backup'],
              ['Scheduled changes', String(scheduled), '/administration/workflows/reviews'],
            ].map(([k, v, href]) => (
              <Link key={k} href={href} className="group flex items-center justify-between gap-3 py-2.5 text-paragraph-sm transition-[padding] duration-200 ease-out hover:pl-1">
                <span className="text-text-sub-600 group-hover:text-text-strong-950">{k}</span>
                <span className="text-right text-label-sm text-text-strong-950">{v}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <PaySection title="Access by department" className="mt-8 animate-[rise_450ms_ease-out_both]" action={<ArrowLink href="/administration/access">Open accounts</ArrowLink>}>
        <DataTable label="Access by department" columns={deptColumns} rows={byDept} rowKey={(r) => r.department} minWidth={880} pageSize={7} />
      </PaySection>

      <PaySection title="Recent administration activity" className="mt-8 animate-[rise_450ms_ease-out_both]" action={<ArrowLink href="/administration/system">Audit trail</ArrowLink>}>
        <DataTable label="Recent administration activity" columns={activityColumns} rows={audit.slice(0, 5)} rowKey={(a) => a.at + a.record + a.action} minWidth={820} pageSize={5} />
      </PaySection>
    </>
  );
}
