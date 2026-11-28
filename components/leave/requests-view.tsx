'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { RiAddLine } from '@remixicon/react';
import { ApplyDrawer } from '@/components/leave/apply-drawer';
import { SectionTitle, useLeave } from '@/components/leave/leave-shell';
import { LeaveToolbar } from '@/components/leave/leave-toolbar';
import { RequestDrawer } from '@/components/leave/request-drawer';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { StatusBadge } from '@/components/ui/status-badge';
import { LEAVE_STATUSES, LEAVE_TYPES, dateRange, workingDays, type LeaveRequest } from '@/lib/data/leave';

/* The request table Requests and Records share. Column shares are the
   file's (134 256 172 136 146 152 124). */
export function requestColumns(onView: (r: LeaveRequest) => void, withType = false): Column<LeaveRequest>[] {
  const cols: Column<LeaveRequest>[] = [
    { key: 'id', header: 'Request', width: 134, render: (r) => <span className="text-label-sm text-text-strong-950">{r.id}</span>, sort: (r) => r.id },
    {
      key: 'name',
      header: 'Employee',
      width: 256,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={r.name} size={24} />
          <span className="truncate text-label-sm text-text-strong-950" title={r.name}>
            {r.name}
          </span>
        </span>
      ),
      sort: (r) => r.name,
    },
    { key: 'dates', header: 'Dates', width: 200, render: (r) => <span className="truncate">{dateRange(r.start, r.end)}</span>, sort: (r) => r.start },
    { key: 'days', header: 'Days', width: 100, render: (r) => workingDays(r.start, r.end), sort: (r) => workingDays(r.start, r.end) },
    { key: 'status', header: 'Status', width: 160, render: (r) => <StatusBadge status={r.status} />, sort: (r) => r.status },
    { key: 'approver', header: 'Next approver', width: 152, render: (r) => <span className="truncate">{r.approver}</span>, sort: (r) => r.approver },
    { key: 'view', header: '', width: 90, align: 'end', render: (r) => <RowLink label={`View ${r.id}`} onClick={() => onView(r)}>View</RowLink> },
  ];
  if (withType) cols.splice(2, 0, { key: 'type', header: 'Type', width: 130, render: (r) => r.type, sort: (r) => r.type });
  return cols;
}

/* search, filter and sort over requests, shared by Requests and Records */
export function useRequestFilters(base: LeaveRequest[], initialFilter: string, sorts: string[]) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(initialFilter);
  const [sort, setSort] = useState(sorts[0]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = base.filter((r) => {
      if (q && !`${r.id} ${r.name} ${r.employeeId}`.toLowerCase().includes(q)) return false;
      if (filter === 'Pending') return r.status.startsWith('Pending');
      if ((LEAVE_STATUSES as string[]).includes(filter)) return r.status === filter;
      if ((LEAVE_TYPES as string[]).includes(filter)) return r.type === filter;
      return true;
    });
    if (sort === 'Newest') list = [...list].sort((a, b) => b.submitted.localeCompare(a.submitted));
    if (sort === 'Start date') list = [...list].sort((a, b) => a.start.localeCompare(b.start));
    if (sort === 'Longest') list = [...list].sort((a, b) => workingDays(b.start, b.end) - workingDays(a.start, a.end));
    return list;
  }, [base, query, filter, sort]);

  return { rows, query, setQuery, filter, setFilter, sort, setSort };
}

export const REQUEST_SORTS = ['Sort by', 'Newest', 'Start date', 'Longest'];

function Toast({ children, onDone }: { children: ReactNode; onDone: () => void }) {
  return (
    <div
      role="status"
      onAnimationEnd={onDone}
      className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-[toast_3s_ease-out_both] rounded-10 bg-text-strong-950 px-4 py-2.5 text-label-sm text-text-white-0 shadow-custom-md"
    >
      {children}
    </div>
  );
}

/* Leave / Requests / Request List, with both drawers. ?status=pending
   comes from "Review" on the Overview. */
export function RequestsView() {
  const params = useSearchParams();
  const { requests, inScope } = useLeave();
  const [viewing, setViewing] = useState<LeaveRequest | null>(null);
  const [applying, setApplying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const open = useMemo(() => requests.filter((r) => inScope(r.department) && r.status !== 'Cancelled'), [requests, inScope]);
  const f = useRequestFilters(open, params.get('status') === 'pending' ? 'Pending' : 'All requests', REQUEST_SORTS);

  return (
    <>
      <div className="mt-7">
        <SectionTitle
          title="Leave requests"
          description="Create, track and review leave applications."
          action={
            <Button onClick={() => setApplying(true)}>
              <RiAddLine />
              New Request
            </Button>
          }
        />
      </div>
      <LeaveToolbar
        query={f.query}
        onQuery={f.setQuery}
        placeholder="Search Request ID..."
        filters={['All requests', 'Pending', 'Approved', 'Rejected', ...LEAVE_TYPES]}
        filter={f.filter}
        onFilter={f.setFilter}
        sorts={REQUEST_SORTS}
        sort={f.sort}
        onSort={f.setSort}
      />
      <div className="mt-[18px]">
        <DataTable label="Leave requests" columns={requestColumns(setViewing)} rows={f.rows} rowKey={(r) => r.id} onRowClick={setViewing} minWidth={880} />
      </div>

      <RequestDrawer request={viewing} onClose={() => setViewing(null)} />
      <ApplyDrawer
        open={applying}
        onClose={() => setApplying(false)}
        onSubmitted={(id) => {
          setApplying(false);
          setToast(`${id} submitted · waiting for the line manager`);
        }}
      />
      {toast && <Toast onDone={() => setToast(null)}>{toast}</Toast>}
    </>
  );
}
