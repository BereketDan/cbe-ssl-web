import { DirectoryTable } from '@/components/employee/directory-table';
import { EmployeeHeader } from '@/components/employee/employee-header';
import { EmployeeStats } from '@/components/employee/employee-stats';
import { employees } from '@/lib/data/employees';
import { directoryHref, LiveDirectory, type DirectoryPage } from '@/components/employee/live-directory';
import { employeeRead } from '@/lib/employee-read';
import { EmployeeReadUnavailable } from '@/components/employee/employee-read-unavailable';

/* Employee / Directory / Default. ?department= comes from the View button
   on a department card and narrows the table to that department. */
export default async function EmployeeDirectoryPage({ searchParams }: {
  searchParams: Promise<{ department?: string; q?: string; page?: string }>;
}) {
  const { department, q, page } = await searchParams;
  if (process.env.ERP_DIRECTORY_MODE === 'postgres') {
    const search = typeof q === 'string' ? q.trim().slice(0, 120) : '';
    const unit = typeof department === 'string' ? department.trim().slice(0, 160) : '';
    const number = typeof page === 'string' && /^[1-9]\d{0,4}$/.test(page) ? Math.min(10000, Number(page)) : 1;
    const href = directoryHref(search, unit, number);
    const params = new URLSearchParams({ q: search, department: unit, page: String(number) });
    const response = await employeeRead(`/erp/employees?${params}`, href);
    const result = response.ok ? await response.json().catch(() => null) as DirectoryPage | null : null;
    return (
      <>
        <EmployeeHeader />
        {result && Array.isArray(result.employees) ? <LiveDirectory key={href} data={result} search={search} department={unit} /> : (
          <EmployeeReadUnavailable status={response.status} href={href} label="Employee directory" />
        )}
      </>
    );
  }
  return (
    <>
      <EmployeeHeader />
      <div className="px-8 pb-8">
        <EmployeeStats />
        <DirectoryTable initialRows={employees} department={department} />
      </div>
    </>
  );
}
