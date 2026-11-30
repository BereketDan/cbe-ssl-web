import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EmployeeHeader } from '@/components/employee/employee-header';
import { EmployeeReadUnavailable } from '@/components/employee/employee-read-unavailable';
import { isEmployeeRecordId, type EmployeeRecord } from '@/lib/employee-record';
import { employeeRead } from '@/lib/employee-read';

function AssignmentDate({ value }: { value: string | null }) {
  if (!value) return '—';
  return <time dateTime={value}>{value}</time>;
}

export default async function EmployeeRecordPage({ params }: { params: Promise<{ employeeId: string }> }) {
  const { employeeId } = await params;
  if (process.env.ERP_DIRECTORY_MODE !== 'postgres' || !isEmployeeRecordId(employeeId)) notFound();
  const href = `/employee/records/${employeeId}`;
  const response = await employeeRead(`/erp/employees/${employeeId}`, href);
  if (response.status === 404) notFound();
  const profile: EmployeeRecord | null = response.ok ? await response.json().catch(() => null) : null;

  return (
    <>
      <EmployeeHeader action="none" />
      {profile ? (
        <div className="px-4 pb-10 sm:px-8">
          {/* Load fresh directory data when returning from a profile opened by a save action. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/employee" className="inline-block text-label-sm text-primary-base underline">Back to employee directory</a>
          <article aria-labelledby="employee-record-name" className="mt-5 rounded-xl border border-stroke-soft-200 p-5">
            <header className="mb-5">
              <h2 id="employee-record-name" className="break-words text-title-h5">{profile.name}</h2>
              <p className="mt-1 text-paragraph-sm text-text-sub-600">{profile.staffNumber} · <span className="capitalize">{profile.status}</span></p>
              <Link href={href + '/edit'} className="mt-3 inline-block text-label-sm text-primary-base underline">Edit employee name</Link>
            </header>
            <h3 className="text-label-md">Current primary assignment</h3>
            {profile.assignment ? (
              <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                {Object.entries({
                  'Organizational unit': profile.assignment.department ?? '—',
                  Position: profile.assignment.position ?? '—',
                  Grade: profile.assignment.grade ?? '—',
                  'Employment type': <span className="capitalize">{profile.assignment.employmentType}</span>,
                  'Assignment begins': <AssignmentDate value={profile.assignment.startsOn} />,
                  'Contract ends': <AssignmentDate value={profile.assignment.contractEndsOn} />,
                }).map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-label-sm text-text-sub-600">{label}</dt>
                    <dd className="mt-1 break-words text-paragraph-md">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="mt-2 text-paragraph-sm text-text-sub-600">This employee has no current primary assignment.</p>}
          </article>
        </div>
      ) : <EmployeeReadUnavailable status={response.status} href={href} label="Employee profile" />}
    </>
  );
}
