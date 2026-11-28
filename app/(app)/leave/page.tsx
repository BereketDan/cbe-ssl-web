'use client';

import Link from 'next/link';
import { useState } from 'react';
import { RiCalendarTodoLine, RiUser6Line, RiWalletLine } from '@remixicon/react';
import { SectionTitle, useLeave } from '@/components/leave/leave-shell';
import { StatStrip, trendCaption } from '@/components/overview/stat-strip';
import { Select } from '@/components/ui/select';
import { annualPosition, coverage, leaveStats, needsAttention } from '@/lib/data/leave';
import { cn } from '@/lib/cn';

/* Leave / Overview / Workforce Availability and Balances. Two equal
   columns (Annual leave position, Needs attention) over the coverage
   table; every width is a share of the page. */
const rise = 'animate-[rise_450ms_ease-out_both]';
const ICONS = { user: RiUser6Line, calendar: RiCalendarTodoLine, wallet: RiWalletLine } as const;

const statItems = leaveStats.map((s) => ({
  label: s.label,
  value: s.value,
  caption: (
    <>
      {'caption' in s ? <span className="mr-1">{s.caption}</span> : null}
      {trendCaption(s.delta, s.comparison, s.trend)}
    </>
  ),
}));

function AnnualPosition() {
  const [hover, setHover] = useState<string | null>(null);
  const [range, setRange] = useState('Year to date');
  const total = annualPosition.segments.reduce((s, x) => s + x.days, 0);

  return (
    <section className="flex flex-col gap-6">
      <SectionTitle
        title="Annual leave position"
        description={`${annualPosition.total} total credited days · annual leave only`}
        action={<Select size="2xs" options={['Year to date', 'This month', 'Last 12 months']} value={range} onChange={(e) => setRange(e.target.value)} aria-label="Period" />}
      />
      <div className="flex h-2 gap-[5px]" role="img" aria-label="Annual leave split">
        {annualPosition.segments.map((s, i) => (
          <span
            key={s.label}
            onPointerEnter={() => setHover(s.label)}
            onPointerLeave={() => setHover(null)}
            className={cn('h-2 origin-left animate-[grow-x_600ms_ease-out_both] rounded-sm transition-opacity duration-200 ease-out', s.bar, hover && hover !== s.label && 'opacity-30')}
            style={{ flex: `${Math.max(4, (s.days / total) * 100)} 1 0`, animationDelay: `${150 + i * 120}ms` }}
          />
        ))}
      </div>
      <hr className="border-stroke-soft-200" />
      <ul className="flex flex-col gap-4">
        {annualPosition.segments.map((s) => (
          <li
            key={s.label}
            onPointerEnter={() => setHover(s.label)}
            onPointerLeave={() => setHover(null)}
            className={cn('flex items-center gap-1.5 rounded-md text-label-sm transition-opacity duration-200 ease-out', hover && hover !== s.label && 'opacity-40')}
          >
            <span aria-hidden className={cn('size-2.5 rounded-full', s.dot)} />
            <span className="min-w-0 flex-1 truncate text-text-sub-600">{s.label}</span>
            <span className="text-paragraph-sm text-text-sub-600">{s.days.toLocaleString('en-US')} days</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NeedsAttention() {
  const total = needsAttention.reduce((s, x) => s + x.count, 0);
  return (
    <section className="flex flex-col gap-6">
      <SectionTitle
        title="Needs attention"
        description="Work that can move forward today"
        action={
          <span className="inline-flex h-7 items-center rounded-lg bg-bg-white-0 px-2 text-label-sm text-text-sub-600 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200">
            {total} items
          </span>
        }
      />
      <ul className="flex flex-col gap-7">
        {needsAttention.map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <li key={item.title} className="group flex items-center gap-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-bg-white-0 ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out group-hover:scale-110 group-hover:ring-primary-base/40">
                <Icon aria-hidden className="size-4 text-text-sub-600 transition-colors duration-200 ease-out group-hover:text-primary-base" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-label-sm text-text-strong-950">
                  {item.title} ({item.count})
                </p>
                <p className="mt-1 truncate text-paragraph-xs text-text-sub-600">{item.detail}</p>
              </div>
              <Link
                href={item.href}
                className="shrink-0 rounded text-label-sm text-primary-base outline-none transition duration-200 ease-out hover:text-primary-darker hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
              >
                {item.action}
                <span className="sr-only"> {item.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Coverage() {
  const { inScope } = useLeave();
  const rows = coverage.filter((r) => inScope(r.department));
  const grid = 'grid grid-cols-[minmax(0,156fr)_minmax(0,168fr)_minmax(0,130fr)_minmax(0,233fr)_minmax(0,106fr)_minmax(0,110fr)]';

  return (
    <section className="flex flex-col gap-6">
      <SectionTitle title="Coverage by department" description="Today’s approved absences against employees in scope" />
      <div className="overflow-x-auto">
        <div role="table" aria-label="Coverage by department" className="min-w-[760px]">
          <div role="row" className={cn(grid, 'h-9 rounded-lg bg-bg-weak-50 text-paragraph-sm text-text-sub-600')}>
            {['Department', 'Employee', 'On leave today', 'Scheduled availability¹', 'Pending requests', ''].map((h, i) => (
              <div key={i} role="columnheader" className="flex items-center truncate px-3">
                {h || <span className="sr-only">Actions</span>}
              </div>
            ))}
          </div>
          {rows.length === 0 && <p className="py-10 text-center text-paragraph-sm text-text-soft-400">No departments in this scope.</p>}
          {rows.map((r, i) => (
            <div key={r.department} className="border-b border-stroke-soft-200 last:border-b-0">
              <div role="row" className={cn(grid, 'my-1 min-h-12 items-center rounded-xl text-paragraph-sm text-text-sub-600 transition duration-200 ease-out hover:bg-bg-weak-50')}>
                <div role="cell" className="truncate px-3 text-label-sm text-text-strong-950">
                  {r.department}
                </div>
                <div role="cell" className="px-3">{r.employees}</div>
                <div role="cell" className="px-3">{r.onLeave}</div>
                <div role="cell" className="flex items-center gap-2.5 px-3">
                  <span className="w-11 shrink-0 text-label-sm">{r.availability}%</span>
                  <span className="flex h-2 min-w-0 flex-1 gap-[3px]">
                    <span
                      className="h-2 origin-left animate-[grow-x_600ms_ease-out_both] rounded-sm bg-primary-base"
                      style={{ flex: `${r.availability} 1 0`, animationDelay: `${200 + i * 60}ms` }}
                    />
                    <span className="h-2 rounded-sm bg-bg-weak-50" style={{ flex: `${100 - r.availability + 15} 1 0` }} />
                  </span>
                </div>
                <div role="cell" className="px-3">{r.pending}</div>
                <div role="cell" className="px-3 text-right">
                  <Link
                    href={`/employee?department=${encodeURIComponent(r.department)}`}
                    className="rounded text-label-sm text-primary-base outline-none transition duration-200 ease-out hover:text-primary-darker hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
                  >
                    View team<span className="sr-only"> for {r.department}</span>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="text-paragraph-xs text-text-soft-400">¹ Share of the department not on approved leave today.</p>
    </section>
  );
}

export default function LeaveOverviewPage() {
  return (
    <>
      <StatStrip items={statItems} />
      <div className={`mt-6 grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-2 ${rise}`} style={{ animationDelay: '120ms' }}>
        <AnnualPosition />
        <NeedsAttention />
      </div>
      <hr className="mt-8 border-stroke-soft-200" />
      <div className={`mt-8 ${rise}`} style={{ animationDelay: '220ms' }}>
        <Coverage />
      </div>
    </>
  );
}
