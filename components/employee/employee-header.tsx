import Link from 'next/link';
import { RiAddLine, RiApps2Line, RiNotification3Line } from '@remixicon/react';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import { buttonClass } from '@/components/ui/button';

/* The Page Header every Employee screen shares. action picks the purple
   button on the right: Add Employee on the directory and profiles, Add
   Departments on the department cards, none on the chart and the form.
   onAction is for Add Departments, so render that one from a client component. */
export function EmployeeHeader({
  action = 'employee',
  onAction,
}: {
  action?: 'employee' | 'department' | 'none';
  onAction?: () => void;
}) {
  return (
    <PageHeader
      icon={<RiApps2Line />}
      title="Employee"
      description="Manage employee records and organizational structure."
      actions={
        <>
          <TopbarButton label="Notifications">
            <RiNotification3Line />
          </TopbarButton>
          {action === 'employee' && (
            <Link href="/employee/new" className={buttonClass()}>
              <RiAddLine />
              Add Employee
            </Link>
          )}
          {action === 'department' && (
            <button type="button" onClick={onAction} className={buttonClass()}>
              <RiAddLine />
              Add Departments
            </button>
          )}
        </>
      }
    />
  );
}
