'use client';

import { useMemo, useState } from 'react';
import { RiAddLine, RiCheckboxCircleFill, RiCloseCircleFill, RiLoader4Line, RiTimeLine } from '@remixicon/react';
import { ReportSection, useReports } from '@/components/report/report-shell';
import { ScheduleDrawer } from '@/components/report/schedule-drawer';
import { Button } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { StatusBadge } from '@/components/ui/status-badge';
import { buildRows, reportById, type Schedule } from '@/lib/data/report';
import { cn } from '@/lib/cn';

/* Report / Schedules / Recurring Reports. Column shares are the file's
   (214 256 164 164 126 168). Edit opens the drawer filled in; Pause and
   Resume flip the status; Run now runs it (a short spinner), records the
   result and adds the file to Export history; Recipients lists who gets it. */
function nextRunLabel(s: Schedule) {
  return `${s.frequency} | ${s.nextRun} ${s.time} · EAT`;
}

function LastResult({ text }: { text: string }) {
  const failed = text.startsWith('Failed');
  const done = text.startsWith('Delivered');
  const Icon = failed ? RiCloseCircleFill : done ? RiCheckboxCircleFill : RiTimeLine;
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Icon aria-hidden className={cn('size-4 shrink-0', failed ? 'text-state-error' : done ? 'text-state-success' : 'text-text-soft-400')} />
      <span className="truncate">{text}</span>
    </span>
  );
}

export function SchedulesView() {
  const { schedules, updateSchedule, removeSchedule, addExport, toast } = useReports();
  const [drawer, setDrawer] = useState<{ open: boolean; editing: Schedule | null }>({ open: false, editing: null });
  const [running, setRunning] = useState<string | null>(null);
  const [people, setPeople] = useState<Schedule | null>(null);
  const [filter, setFilter] = useState<'All' | 'Active' | 'Paused'>('All');

  const rows = useMemo(() => schedules.filter((s) => filter === 'All' || s.status === filter), [schedules, filter]);

  function runNow(s: Schedule) {
    if (running) return;
    setRunning(s.id);
    setTimeout(() => {
      const report = reportById(s.reportId);
      const count = report ? buildRows(report.groupBy, report.measures, 'Desc').length : 0;
      addExport({ name: s.name, reportId: s.reportId, scope: '2026-11 · All', rows: count, format: s.format, by: 'Dawit Getachew' });
      updateSchedule(s.id, { lastResult: `Delivered · just now` });
      setRunning(null);
      toast(`${s.name} ran · ${s.recipients.length} recipient${s.recipients.length === 1 ? '' : 's'} · added to Export history`);
    }, 1200);
  }

  const columns: Column<Schedule>[] = [
    {
      key: 'name',
      header: 'Schedule / report',
      width: 214,
      sort: (s) => s.name,
      render: (s) => (
        <span className="min-w-0">
          <span className="block truncate text-label-sm text-text-strong-950">{s.name}</span>
          <span className="block truncate text-paragraph-xs text-text-soft-400">
            {reportById(s.reportId)?.name} · {s.format}
          </span>
        </span>
      ),
    },
    { key: 'next', header: 'Frequency / next run', width: 256, sort: (s) => s.nextRun + s.time, render: (s) => <span className="truncate">{nextRunLabel(s)}</span> },
    {
      key: 'recipients',
      header: 'Recipients',
      width: 164,
      sort: (s) => s.recipients.length,
      render: (s) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPeople(s);
          }}
          className="rounded text-label-sm text-[#335CFF] underline-offset-2 outline-none transition duration-200 ease-out hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
        >
          Recipients{s.recipients.length ? ` (${s.recipients.length})` : ''}
        </button>
      ),
    },
    { key: 'status', header: 'Status', width: 164, sort: (s) => s.status, render: (s) => <StatusBadge status={running === s.id ? 'Running' : s.status} /> },
    { key: 'last', header: 'Last result', width: 126, sort: (s) => s.lastResult, render: (s) => <LastResult text={s.lastResult} /> },
    {
      key: 'actions',
      header: '',
      width: 168,
      align: 'end',
      render: (s) => (
        <span className="flex items-center gap-3">
          <RowLink label={`Edit ${s.name}`} onClick={() => setDrawer({ open: true, editing: s })}>
            Edit
          </RowLink>
          <RowLink
            label={`${s.status === 'Active' ? 'Pause' : 'Resume'} ${s.name}`}
            onClick={() => {
              updateSchedule(s.id, { status: s.status === 'Active' ? 'Paused' : 'Active' });
              toast(`${s.name} ${s.status === 'Active' ? 'paused' : 'resumed'}`);
            }}
          >
            {s.status === 'Active' ? 'Pause' : 'Resume'}
          </RowLink>
          {running === s.id ? (
            <span className="flex items-center gap-1 text-label-sm text-text-soft-400">
              <RiLoader4Line aria-hidden className="size-4 animate-spin" />
              Running
            </span>
          ) : (
            <RowLink label={`Run ${s.name} now`} onClick={() => runNow(s)}>
              Run now
            </RowLink>
          )}
        </span>
      ),
    },
  ];

  return (
    <div className="mt-7">
      <ReportSection
        title="Recurring reports"
        action={
          <div className="flex items-center gap-3">
            <div role="radiogroup" aria-label="Show" className="flex h-9 items-center rounded-lg bg-bg-weak-50 p-1">
              {(['All', 'Active', 'Paused'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    'h-7 rounded-md px-3 text-label-sm transition duration-200 ease-out',
                    filter === f ? 'bg-bg-white-0 text-text-strong-950 shadow-regular-xs' : 'text-text-soft-400 hover:text-text-sub-600',
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <Button onClick={() => setDrawer({ open: true, editing: null })}>
              <RiAddLine />
              New schedule
            </Button>
          </div>
        }
      >
        <DataTable
          label="Recurring reports"
          columns={columns}
          rows={rows}
          rowKey={(s) => s.id}
          onRowClick={(s) => setDrawer({ open: true, editing: s })}
          empty={filter === 'All' ? 'No schedules yet. Press New schedule to add one.' : `No ${filter.toLowerCase()} schedules.`}
          minWidth={1000}
          pageSize={9}
        />
      </ReportSection>

      <ScheduleDrawer open={drawer.open} editing={drawer.editing} onClose={() => setDrawer({ open: false, editing: null })} />

      <Dialog open={!!people} onClose={() => setPeople(null)} title={people ? `${people.name} · recipients` : ''}>
        {people && (
          <div className="flex flex-col gap-4">
            {people.recipients.length ? (
              <ul className="flex flex-col gap-2">
                {people.recipients.map((r) => (
                  <li key={r} className="flex items-center justify-between gap-3 rounded-lg bg-bg-weak-50 px-3 py-2 text-paragraph-sm text-text-strong-950">
                    {r}
                    <span className="text-paragraph-xs text-text-soft-400">{r.includes('@') ? 'Email' : 'Staff'}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-paragraph-sm text-text-sub-600">No recipients. The file is still generated and kept in Export history.</p>
            )}
            <div className="flex justify-between gap-3">
              <Button
                variant="neutral-ghost"
                onClick={() => {
                  removeSchedule(people.id);
                  toast(`${people.name} deleted`);
                  setPeople(null);
                }}
                className="text-state-error hover:text-state-error"
              >
                Delete schedule
              </Button>
              <Button
                variant="neutral-stroke"
                onClick={() => {
                  const s = people;
                  setPeople(null);
                  setDrawer({ open: true, editing: s });
                }}
              >
                Edit recipients
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
