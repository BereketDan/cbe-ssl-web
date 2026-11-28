'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { RiBuilding2Line, RiCalendarLine, RiNotification3Line, RiSearch2Line } from '@remixicon/react';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import { Select } from '@/components/ui/select';
import { departments } from '@/lib/data/employees';
import { leaveRequests, nextApprover, type LeaveRequest, type LeaveStatus } from '@/lib/data/leave';
import { cn } from '@/lib/cn';

/* Shared state for the Leave tabs: the department picked in the header
   (every tab narrows to it) and the requests, so an approval in the
   Requests drawer shows up in Calendar and Records straight away. Sample
   data only; it resets on reload. */
type LeaveContext = {
  department: string; // '' = all
  requests: LeaveRequest[];
  inScope: (dept: string) => boolean;
  setStatus: (id: string, status: LeaveStatus) => void;
  addRequest: (r: Omit<LeaveRequest, 'id' | 'status' | 'approver' | 'submitted'>) => string;
};

const Ctx = createContext<LeaveContext | null>(null);

export function useLeave() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useLeave must be used inside the Leave layout');
  return ctx;
}

const ALL = 'All Department';

/* Tab Menu Horizontal [1.1]: 48px, 24px apart, 2px purple line under the current tab */
const TABS = [
  { label: 'Overview', href: '/leave' },
  { label: 'Request', href: '/leave/requests' },
  { label: 'Balances', href: '/leave/balances' },
  { label: 'Calendar', href: '/leave/calendar' },
  { label: 'Records', href: '/leave/records' },
];

export function LeaveShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [department, setDepartment] = useState(ALL);
  const [requests, setRequests] = useState(leaveRequests);

  const scope = department === ALL ? '' : department;
  const inScope = useCallback((dept: string) => !scope || dept === scope, [scope]);

  const setStatus = useCallback((id: string, status: LeaveStatus) => {
    setRequests((rs) => rs.map((r) => (r.id === id ? { ...r, status, approver: nextApprover(status) } : r)));
  }, []);

  const addRequest = useCallback<LeaveContext['addRequest']>(
    (r) => {
      const max = Math.max(...requests.map((x) => Number(x.id.slice(3))), 1000);
      const id = `LV-${max + 1}`;
      const submitted = new Date().toISOString().slice(0, 10);
      setRequests((rs) => [{ ...r, id, status: 'Pending manager', approver: nextApprover('Pending manager'), submitted }, ...rs]);
      return id;
    },
    [requests],
  );

  const value = useMemo(() => ({ department: scope, requests, inScope, setStatus, addRequest }), [scope, requests, inScope, setStatus, addRequest]);

  return (
    <Ctx.Provider value={value}>
      <PageHeader
        icon={<RiCalendarLine />}
        title="Leave"
        description="Workforce availability, decisions and leave balances in one place"
        actions={
          <>
            <TopbarButton label="Search">
              <RiSearch2Line />
            </TopbarButton>
            <TopbarButton label="Notifications">
              <RiNotification3Line />
            </TopbarButton>
            <Select
              icon={<RiBuilding2Line />}
              options={[ALL, ...departments.map((d) => d.name)]}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              aria-label="Department"
              className="w-[188px]"
            />
          </>
        }
      />
      <div className="px-4 pb-10 sm:px-8">
        <nav aria-label="Leave sections" className="flex h-12 items-stretch gap-6 overflow-x-auto border-y border-stroke-soft-200">
          {TABS.map((t) => {
            const active = t.href === '/leave' ? pathname === t.href : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex shrink-0 items-center text-label-sm outline-none transition duration-200 ease-out focus-visible:text-text-strong-950',
                  active ? 'text-text-strong-950' : 'text-text-sub-600 hover:text-text-strong-950',
                )}
              >
                {t.label}
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-x-0 -bottom-px h-0.5 origin-center bg-primary-base transition-transform duration-300 ease-out',
                    active ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </Link>
            );
          })}
        </nav>
        {children}
      </div>
    </Ctx.Provider>
  );
}

/* the title block each tab opens with, with an optional action on the right */
export function SectionTitle({ title, description, action }: { title: string; description: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="text-label-md text-text-strong-950">{title}</h2>
        <p className="mt-1 text-paragraph-sm text-text-sub-600">{description}</p>
      </div>
      {action}
    </div>
  );
}
