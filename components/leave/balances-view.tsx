'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { RiDownload2Line } from '@remixicon/react';
import { SectionTitle, useLeave } from '@/components/leave/leave-shell';
import { LeaveToolbar, downloadCsv } from '@/components/leave/leave-toolbar';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { LOW_BALANCE, available, balances, dateRange, workingDays, type Balance } from '@/lib/data/leave';
import { cn } from '@/lib/cn';

/* Leave / Balances / Annual Leave Balances. Column shares are the file's
   (209 180 172 151 141 124 124). Details opens a drawer with the split and
   this employee's annual requests. ?low=1 comes from "Inspect" on the Overview. */
const FILTERS = ['All employees', `${LOW_BALANCE} days or fewer`, 'Nothing reserved', 'Days reserved'];
const SORTS = ['Sort by', 'Name', 'Most available', 'Least available'];

function BalanceDrawer({ balance, onClose }: { balance: Balance | null; onClose: () => void }) {
  const { requests } = useLeave();
  const b = balance;
  const mine = b ? requests.filter((r) => r.employeeId === b.employeeId && r.type === 'Annual') : [];
  const parts = b
    ? [
        { label: 'Taken', days: b.taken, bar: 'bg-primary-base' },
        { label: 'Reserved', days: b.reserved, bar: 'bg-state-away' },
        { label: 'Available', days: available(b), bar: 'bg-state-stable' },
      ]
    : [];

  return (
    <Drawer
      open={b !== null}
      onClose={onClose}
      title={b?.name ?? ''}
      subtitle={b ? `${b.employeeId} · ${b.department}` : undefined}
      footer={
        <Button variant="neutral-stroke" onClick={onClose}>
          Close
        </Button>
      }
    >
      {b && (
        <>
          <DrawerSection label="Annual leave" />
          <div className="flex flex-col gap-5 p-5">
            <p className="flex items-baseline gap-1.5">
              <span className="font-display text-title-h5 text-text-strong-950">{available(b)}</span>
              <span className="text-label-sm text-text-sub-600">of {b.credited} days available</span>
            </p>
            <div className="flex h-2 gap-[5px]">
              {parts
                .filter((p) => p.days > 0)
                .map((p, i) => (
                  <span
                    key={p.label}
                    className={cn('h-2 origin-left animate-[grow-x_500ms_ease-out_both] rounded-sm', p.bar)}
                    style={{ flex: `${p.days} 1 0`, animationDelay: `${i * 100}ms` }}
                  />
                ))}
            </div>
            <dl className="flex flex-col gap-3">
              {parts.map((p) => (
                <div key={p.label} className="flex items-center gap-2 text-label-sm">
                  <span aria-hidden className={cn('size-2.5 rounded-full', p.bar)} />
                  <dt className="flex-1 text-text-sub-600">{p.label}</dt>
                  <dd className="text-text-strong-950">{p.days} days</dd>
                </div>
              ))}
            </dl>
          </div>
          <DrawerSection label="Annual requests" />
          <ul className="flex flex-col gap-4 p-5">
            {mine.length === 0 && <li className="text-paragraph-sm text-text-soft-400">No annual leave requests yet.</li>}
            {mine.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 text-paragraph-sm">
                <span className="min-w-0">
                  <span className="block text-label-sm text-text-strong-950">{dateRange(r.start, r.end)}</span>
                  <span className="text-paragraph-xs text-text-sub-600">
                    {r.id} · {workingDays(r.start, r.end)} days
                  </span>
                </span>
                <span className="shrink-0 text-paragraph-xs text-text-sub-600">{r.status}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Drawer>
  );
}

export function BalancesView() {
  const params = useSearchParams();
  const { inScope } = useLeave();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(params.get('low') ? FILTERS[1] : FILTERS[0]);
  const [sort, setSort] = useState(SORTS[0]);
  const [open, setOpen] = useState<Balance | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = balances.filter((b) => {
      if (!inScope(b.department)) return false;
      if (q && !`${b.name} ${b.employeeId}`.toLowerCase().includes(q)) return false;
      if (filter === FILTERS[1]) return available(b) <= LOW_BALANCE;
      if (filter === FILTERS[2]) return b.reserved === 0;
      if (filter === FILTERS[3]) return b.reserved > 0;
      return true;
    });
    if (sort === 'Name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'Most available') list = [...list].sort((a, b) => available(b) - available(a));
    if (sort === 'Least available') list = [...list].sort((a, b) => available(a) - available(b));
    return list;
  }, [query, filter, sort, inScope]);

  const columns: Column<Balance>[] = [
    {
      key: 'name',
      header: 'Employee',
      width: 209,
      render: (b) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={b.name} size={24} />
          <span className="truncate text-label-sm text-text-strong-950" title={b.name}>
            {b.name}
          </span>
        </span>
      ),
      sort: (b) => b.name,
    },
    { key: 'dept', header: 'Department', width: 180, render: (b) => <span className="truncate" title={b.department}>{b.department}</span>, sort: (b) => b.department },
    { key: 'credited', header: 'Credited', width: 140, render: (b) => b.credited, sort: (b) => b.credited },
    { key: 'taken', header: 'Taken', width: 130, render: (b) => b.taken, sort: (b) => b.taken },
    { key: 'reserved', header: 'Reserved', width: 130, render: (b) => b.reserved, sort: (b) => b.reserved },
    {
      key: 'available',
      header: 'Available',
      width: 130,
      render: (b) => (
        <span className={cn('text-label-sm', available(b) <= LOW_BALANCE ? 'text-state-error' : 'text-text-strong-950')}>{available(b)}</span>
      ),
      sort: (b) => available(b),
    },
    { key: 'details', header: '', width: 100, align: 'end', render: (b) => <RowLink label={`Details for ${b.name}`} onClick={() => setOpen(b)}>Details</RowLink> },
  ];

  function exportCsv() {
    downloadCsv(
      'annual-leave-balances.csv',
      ['Staff ID', 'Employee', 'Department', 'Credited', 'Taken', 'Reserved', 'Available'],
      rows.map((b) => [b.employeeId, b.name, b.department, b.credited, b.taken, b.reserved, available(b)]),
    );
  }

  return (
    <>
      <div className="mt-7">
        <SectionTitle
          title="Annual leave balances"
          description={`${rows.length.toLocaleString('en-US')} employee${rows.length === 1 ? '' : 's'} match · as of 10 Nov 2026`}
          action={
            <Button onClick={exportCsv} disabled={rows.length === 0}>
              <RiDownload2Line />
              Export Balance
            </Button>
          }
        />
      </div>
      <LeaveToolbar
        query={query}
        onQuery={setQuery}
        placeholder="Search name or employee ID..."
        filters={FILTERS}
        filter={filter}
        onFilter={setFilter}
        sorts={SORTS}
        sort={sort}
        onSort={setSort}
      />
      <div className="mt-[18px]">
        <DataTable label="Annual leave balances" columns={columns} rows={rows} rowKey={(b) => b.employeeId} onRowClick={setOpen} minWidth={860} />
      </div>
      <BalanceDrawer balance={open} onClose={() => setOpen(null)} />
    </>
  );
}
