import { notFound } from 'next/navigation';
import { EmployeeHeader } from '@/components/employee/employee-header';
import { EmployeeNameForm } from '@/components/employee/employee-name-form';
import { EmployeeReadUnavailable } from '@/components/employee/employee-read-unavailable';
import { employeeRead } from '@/lib/employee-read';
import { isEmployeeRecordId, type EmployeeName } from '@/lib/employee-record';
import { saveEmployeeName } from './actions';

export default async function EditEmployeePage({ params }: { params: Promise<{ employeeId: string }> }) {
  const { employeeId } = await params;
  if (process.env.ERP_DIRECTORY_MODE !== 'postgres' || !isEmployeeRecordId(employeeId)) notFound();
  const href = `/employee/records/${employeeId}`;
  const response = await employeeRead(`/erp/employees/${employeeId}/name`, href + '/edit');
  if (response.status === 404) notFound();
  const name: EmployeeName | null = response.ok ? await response.json().catch(() => null) : null;

  return (
    <>
      <EmployeeHeader action="none" />
      {name ? (
        <section aria-labelledby="edit-employee-name" className="max-w-xl px-4 pb-10 sm:px-8">
          <h2 id="edit-employee-name" className="text-title-h5">Edit employee name</h2>
          <EmployeeNameForm initialName={name} action={saveEmployeeName.bind(null, employeeId)} cancelHref={href} />
        </section>
      ) : <EmployeeReadUnavailable status={response.status} href={href + '/edit'} label="Employee name editing" />}
    </>
  );
}
