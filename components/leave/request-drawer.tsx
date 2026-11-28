'use client';

import { RiCheckLine } from '@remixicon/react';
import { useLeave } from '@/components/leave/leave-shell';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { StatusBadge } from '@/components/ui/status-badge';
import { APPROVAL_ROUTE, available, balances, dateRange, shortDate, workingDays, type LeaveRequest } from '@/lib/data/leave';
import { cn } from '@/lib/cn';

/* Leave / Requests / Pending Manager Request Details Drawer. The footer
   moves the request along its route: Approve & Send to HR, then Approve,
   or Reject at either step. Settled requests show a single Close. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-paragraph-xs text-text-sub-600">{label}</dt>
      <dd className="text-label-sm text-text-strong-950">{value}</dd>
    </div>
  );
}

export function RequestDrawer({ request, onClose }: { request: LeaveRequest | null; onClose: () => void }) {
  const { setStatus, requests } = useLeave();
  /* read the live copy so the drawer updates when the status changes */
  const r = request ? (requests.find((x) => x.id === request.id) ?? request) : null;
  const balance = r ? balances.find((b) => b.employeeId === r.employeeId) : undefined;
  const days = r ? workingDays(r.start, r.end) : 0;

  const steps = r
    ? [
        { title: 'Request submitted', who: `${r.name} · ${shortDate(r.submitted)}`, done: true },
        { title: 'Line manager review', who: APPROVAL_ROUTE.manager, done: r.status === 'Pending HR' || r.status === 'Approved' },
        { title: 'Final HR review', who: APPROVAL_ROUTE.hr, done: r.status === 'Approved' },
      ]
    : [];
  const rejected = r?.status === 'Rejected';
  const current = steps.findIndex((s) => !s.done);

  const footer = !r ? null : r.status === 'Pending manager' || r.status === 'Pending HR' ? (
    <>
      <Button variant="neutral-stroke" onClick={() => setStatus(r.id, 'Rejected')}>
        Reject
      </Button>
      <Button onClick={() => setStatus(r.id, r.status === 'Pending manager' ? 'Pending HR' : 'Approved')}>
        {r.status === 'Pending manager' ? 'Approve & Send to HR' : 'Approve'}
      </Button>
    </>
  ) : (
    <Button variant="neutral-stroke" onClick={onClose}>
      Close
    </Button>
  );

  return (
    <Drawer open={r !== null} onClose={onClose} title={r ? `${r.type} leave` : ''} subtitle={r?.id} footer={footer}>
      {r && (
        <>
          <div className="flex items-center gap-4 px-6 pb-6 pt-2.5">
            <Avatar name={r.name} size={64} />
            <div className="min-w-0">
              <p className="truncate text-label-lg text-text-strong-950">{r.name}</p>
              <p className="mt-2 flex items-center gap-2 text-label-sm text-text-sub-600">
                <span className="truncate">{r.role}</span>
                <span aria-hidden className="size-[5px] shrink-0 rounded-full bg-[#7B7B7B]" />
                <span>{r.employeeId}</span>
              </p>
            </div>
          </div>

          <DrawerSection label="Request information" />
          <div className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex h-6 items-center rounded-full bg-primary-base px-2 text-label-xs text-text-white-0">
                {days} Working Day{days === 1 ? '' : 's'}
              </span>
              {/* keyed so the badge pops when the status changes */}
              <span key={r.status} className="animate-[rise_250ms_ease-out_both]">
                <StatusBadge status={r.status} />
              </span>
            </div>
            <dl className="flex flex-col gap-4">
              <Fact label="Dates" value={dateRange(r.start, r.end)} />
              <Fact label="Submitted" value={shortDate(r.submitted)} />
              <Fact label="Balance available now" value={balance ? `${available(balance)} days` : '—'} />
              <Fact label="Evidence" value={r.evidence ?? 'Not attached'} />
              {r.reason && <Fact label="Reason" value={r.reason} />}
            </dl>
          </div>

          <DrawerSection label="Approval route" />
          <ol className="flex flex-col gap-7 p-5 pb-10">
            {steps.map((s, i) => {
              const isCurrent = !rejected && i === current;
              return (
                <li key={s.title} className="relative flex items-center gap-4">
                  {i < steps.length - 1 && <span aria-hidden className="absolute left-3.5 top-9 h-6 w-px bg-stroke-soft-200" />}
                  <span
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-full text-label-xs transition duration-300 ease-out',
                      s.done ? 'bg-state-success-lighter text-state-success' : 'bg-bg-white-0 text-text-sub-600 ring-1 ring-inset ring-stroke-soft-200',
                      isCurrent && 'ring-primary-base/50',
                      rejected && !s.done && i === current && 'bg-[#FFEBEC] text-state-error ring-0',
                    )}
                  >
                    {s.done ? <RiCheckLine aria-label="Done" className="size-4" /> : i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-sm text-text-strong-950">
                      {s.title}
                      {isCurrent && <span className="ml-2 text-paragraph-xs text-primary-base">Waiting</span>}
                      {rejected && i === current && <span className="ml-2 text-paragraph-xs text-state-error">Rejected</span>}
                    </p>
                    <p className="mt-1 text-paragraph-xs text-text-sub-600">{s.who}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </Drawer>
  );
}
