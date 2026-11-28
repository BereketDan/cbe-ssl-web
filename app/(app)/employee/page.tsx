import { DirectoryTable } from '@/components/employee/directory-table';
import { EmployeeHeader } from '@/components/employee/employee-header';
import { EmployeeStats } from '@/components/employee/employee-stats';
import { employees } from '@/lib/data/employees';

/* Employee / Directory / Default. ?department= comes from the View button
   on a department card and narrows the table to that department. */
export default async function EmployeeDirectoryPage({ searchParams }: { searchParams: Promise<{ department?: string }> }) {
  const { department } = await searchParams;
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
