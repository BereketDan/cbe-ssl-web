import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import styles from './live-directory.module.css';

export type DirectoryPage = {
  total: number;
  page: number;
  pageSize: number;
  employees: {
    id: string;
    staffNumber: string;
    name: string;
    status: string;
    department: string | null;
    position: string | null;
    employmentType: string | null;
  }[];
};

export function directoryHref(search: string, department: string, page = 1) {
  const params = new URLSearchParams();
  if (search) params.set('q', search);
  if (department) params.set('department', department);
  if (page > 1) params.set('page', String(page));
  return params.size ? `/employee?${params}` : '/employee';
}

const columns = ['Staff ID', 'Name', 'Department', 'Position', 'Employment type', 'Status'];
const inputClass = 'min-h-11 w-full rounded-lg border border-stroke-sub-300 px-3 py-2 text-paragraph-sm';

export function LiveDirectory({ data, search, department }: { data: DirectoryPage; search: string; department: string }) {
  const lastPage = Math.min(10000, Math.max(1, Math.ceil(data.total / data.pageSize)));
  return (
    <section aria-labelledby="employee-directory" className={`${styles.directory} px-4 pb-10 sm:px-8`}>
      <h2 id="employee-directory" className="mb-4 text-label-lg">Employee directory</h2>
      <form action="/employee" method="get" className={`${styles.filters} mb-5`}>
        <label className="flex min-w-0 flex-col gap-1 text-label-sm">
          Search by name or staff ID
          <input name="q" type="search" maxLength={120} defaultValue={search} className={inputClass} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-label-sm">
          Department (exact name)
          <input name="department" maxLength={160} defaultValue={department} className={inputClass} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={buttonClass()}>Apply filters</button>
          {(search || department) && <Link href="/employee" prefetch={false} className={buttonClass({ variant: 'neutral-stroke' })}>Clear filters</Link>}
        </div>
      </form>
      {data.employees.length === 0 ? (
        <p className="rounded-xl border border-stroke-soft-200 p-5 text-paragraph-sm text-text-sub-600">
          {search || department ? 'No employees match your filters.' : 'No employee records are available.'}
        </p>
      ) : (
        <div tabIndex={0} role="region" aria-label="Employee results" className="relative overflow-x-auto rounded-xl border border-stroke-sub-300">
          <table className="w-full min-w-[740px] text-left text-paragraph-sm">
            <caption className="sr-only">Employee directory results</caption>
            <thead className="bg-bg-weak-50">
              <tr>{columns.map((column) => <th key={column} scope="col" className="px-4 py-3">{column}</th>)}</tr>
            </thead>
            <tbody>
              {data.employees.map((employee) => (
                <tr key={employee.id} className="border-t border-stroke-soft-200">
                  <td className="px-4 py-3">{employee.staffNumber}</td>
                  <th scope="row" className="px-4 py-3 font-medium">
                    <Link href={`/employee/records/${employee.id}`} prefetch={false} className="rounded text-primary-base underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-base">
                      {employee.name}
                    </Link>
                  </th>
                  <td className="px-4 py-3">{employee.department ?? 'Unassigned'}</td>
                  <td className="px-4 py-3">{employee.position ?? 'Unassigned'}</td>
                  <td className="px-4 py-3 capitalize">{employee.employmentType ?? 'Unassigned'}</td>
                  <td className="px-4 py-3 capitalize">{employee.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav aria-label="Employee directory pages" className="mt-4 flex flex-wrap items-center gap-3 text-paragraph-sm">
        <p>Page {data.page} of {lastPage} · {data.total.toLocaleString('en')} employees</p>
        {/* Use document navigation so page changes always request fresh directory data. */}
        {data.page > 1 && <a href={directoryHref(search, department, data.page - 1)} className={buttonClass({ variant: 'neutral-stroke' })}>Previous</a>}
        {data.page < lastPage && <a href={directoryHref(search, department, data.page + 1)} className={buttonClass({ variant: 'neutral-stroke' })}>Next</a>}
      </nav>
    </section>
  );
}
