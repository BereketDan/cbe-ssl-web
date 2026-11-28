'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { RiDeleteBin6Line, RiEdit2Line } from '@remixicon/react';
import { Avatar } from '@/components/ui/avatar';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { Button, buttonClass } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { employeeHref, type Employee } from '@/lib/data/employees';
import { cn } from '@/lib/cn';

/* The part every profile tab shares: breadcrumb, the 64px avatar row with
   Edit profile and delete, and the five-item Tab Menu Horizontal [1.1]
   (48px, 24px apart, a 2px purple line under the current tab). */
const TABS = [
  { label: 'Overview', path: '' },
  { label: 'Profile', path: '/details' },
  { label: 'Pay & Leave', path: '/pay' },
  { label: 'Document', path: '/documents' },
  { label: 'Activity', path: '/activity' },
];

export function ProfileHeader({ employee }: { employee: Employee }) {
  const pathname = usePathname();
  const router = useRouter();
  const base = employeeHref(employee.id);

  function remove() {
    if (window.confirm(`Delete ${employee.name} (${employee.id})? Sample data only, nothing is deleted.`)) router.push('/employee');
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Employee', href: '/employee' }, { label: employee.name }]} className="-ml-3 mt-[30px]" />

      <div className="mt-[66px] flex flex-wrap items-center justify-between gap-4 pl-0.5">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={employee.name} size={64} />
          <div className="flex min-w-0 flex-col gap-2">
            <p className="flex items-center gap-2">
              <span className="truncate text-label-lg text-text-strong-950">{employee.name}</span>
              <StatusBadge status={employee.status} />
            </p>
            <p className="flex items-center gap-2 text-label-sm text-text-sub-600">
              <span className="truncate">{employee.role}</span>
              <span aria-hidden className="size-[5px] shrink-0 rounded-full bg-[#7B7B7B]" />
              <span>{employee.id}</span>
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`${base}/details`} className={buttonClass({ variant: 'neutral-stroke' })}>
            <RiEdit2Line />
            <span className="px-1">Edit profile</span>
          </Link>
          <Button variant="neutral-stroke" iconOnly aria-label={`Delete ${employee.name}`} onClick={remove} className="[&>svg]:text-state-error">
            <RiDeleteBin6Line />
          </Button>
        </div>
      </div>

      <nav aria-label="Employee sections" className="mt-[18px] flex h-12 items-stretch gap-6 overflow-x-auto border-y border-stroke-soft-200">
        {TABS.map((tab) => {
          const href = base + tab.path;
          const active = pathname === href;
          return (
            <Link
              key={tab.label}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex shrink-0 items-center whitespace-nowrap text-label-sm outline-none transition duration-200 ease-out focus-visible:text-text-strong-950',
                active ? 'text-text-strong-950' : 'text-text-sub-600 hover:text-text-strong-950',
              )}
            >
              {tab.label}
              {active && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 bg-primary-base" />}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
