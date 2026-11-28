'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { RiDownload2Line } from '@remixicon/react';
import { SectionTitle, useLeave } from '@/components/leave/leave-shell';
import { LeaveToolbar, downloadCsv } from '@/components/leave/leave-toolbar';
import { RequestDrawer } from '@/components/leave/request-drawer';
import { REQUEST_SORTS, requestColumns, useRequestFilters } from '@/components/leave/requests-view';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { LEAVE_STATUSES, LEAVE_TYPES, dateRange, shortDate, workingDays, type LeaveRequest } from '@/lib/data/leave';

/* Leave / Records / Leave Register: every request, including rejected and
   cancelled ones, with a Type column. The file labels its export button
   "Export Balance" (copied from Balances); here it reads "Export Register".
   ?type=Unpaid comes from "Prepare" on the Overview. */
export function RecordsView() {
  const params = useSearchParams();
  const { requests, inScope } = useLeave();
  const [viewing, setViewing] = useState<LeaveRequest | null>(null);

  const all = useMemo(() => requests.filter((r) => inScope(r.department)), [requests, inScope]);
  const initial = params.get('type');
  const f = useRequestFilters(all, initial && (LEAVE_TYPES as string[]).includes(initial) ? initial : 'All records', REQUEST_SORTS);

  function exportCsv() {
    downloadCsv(
      'leave-register.csv',
      ['Request', 'Staff ID', 'Employee', 'Department', 'Type', 'Start', 'End', 'Working days', 'Status', 'Submitted'],
      f.rows.map((r) => [r.id, r.employeeId, r.name, r.department, r.type, shortDate(r.start), shortDate(r.end), workingDays(r.start, r.end), r.status, shortDate(r.submitted)]),
    );
  }

  return (
    <>
      <div className="mt-7">
        <SectionTitle
          title="Leave register"
          description="One searchable record of employee leave and decisions."
          action={
            <Button onClick={exportCsv} disabled={f.rows.length === 0}>
              <RiDownload2Line />
              Export Register
            </Button>
          }
        />
      </div>
      <LeaveToolbar
        query={f.query}
        onQuery={f.setQuery}
        placeholder="Search name or employee ID..."
        filters={['All records', ...LEAVE_STATUSES, ...LEAVE_TYPES]}
        filter={f.filter}
        onFilter={f.setFilter}
        sorts={REQUEST_SORTS}
        sort={f.sort}
        onSort={f.setSort}
      />
      <div className="mt-[18px]">
        <DataTable
          label="Leave register"
          columns={requestColumns(setViewing, true)}
          rows={f.rows}
          rowKey={(r) => r.id}
          onRowClick={setViewing}
          minWidth={980}
          empty={`No records match${f.query ? ` “${f.query}”` : ''}.`}
        />
      </div>
      <p className="mt-4 text-paragraph-xs text-text-soft-400">
        {f.rows.length} record{f.rows.length === 1 ? '' : 's'}
        {f.rows.length > 0 && ` · ${dateRange(f.rows.map((r) => r.start).sort()[0], f.rows.map((r) => r.end).sort().reverse()[0])}`}
      </p>
      <RequestDrawer request={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
