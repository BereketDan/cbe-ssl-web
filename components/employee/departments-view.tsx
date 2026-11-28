'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { RiBuildingLine, RiDeleteBin6Line, RiEdit2Line, RiEyeLine, RiFilter3Fill, RiMoreFill, RiSortDesc, RiUser3Fill } from '@remixicon/react';
import { EmployeeHeader } from '@/components/employee/employee-header';
import { EmployeeStats } from '@/components/employee/employee-stats';
import { ViewSwitcher } from '@/components/employee/view-switcher';
import { buttonClass } from '@/components/ui/button';
import { Menu } from '@/components/ui/menu';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { departments as initialDepartments } from '@/lib/data/employees';
import { cn } from '@/lib/cn';

type Department = (typeof initialDepartments)[number];
type SizeFilter = 'all' | 'small' | 'large';

const SIZE_FILTERS: { label: string; value: SizeFilter }[] = [
  { label: 'All departments', value: 'all' },
  { label: 'Under 20 people', value: 'small' },
  { label: '20 people or more', value: 'large' },
];

/* Align UI Integration Switch [1.1], reused as a department card: 259 × 176,
   16px padding, 14px gaps, building mark, name with a head-count badge,
   the department head, and a full-width View button. */
function DepartmentCard({ dept, onRename, onDelete }: { dept: Department; onRename: () => void; onDelete: () => void }) {
  const href = `/employee?department=${encodeURIComponent(dept.name)}`;
  return (
    <article className="relative flex flex-col gap-3.5 rounded-xl bg-bg-white-0 p-4 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200">
      <span className="flex size-10 items-center justify-center rounded-full bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200">
        <RiBuildingLine aria-hidden className="size-6 text-text-sub-600" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="flex min-w-0 items-center gap-1">
          <span className="truncate text-label-sm text-text-strong-950" title={dept.name}>
            {dept.name}
          </span>
          <span
            className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full bg-[#F5F5F5] py-0.5 pl-1 pr-2 text-label-xs text-text-sub-600"
            aria-label={`${dept.count} employees`}
          >
            <RiUser3Fill aria-hidden className="size-4 text-text-soft-400" />
            {dept.count}
          </span>
        </h3>
        <p className="truncate text-paragraph-xs text-text-sub-600">Head : {dept.head}</p>
      </div>
      <Link href={href} className={buttonClass({ variant: 'neutral-stroke', size: 'sm', className: 'w-full' })}>
        View
      </Link>
      <div className="absolute right-4 top-4">
        <Menu
          label={`Options for ${dept.name}`}
          triggerClassName="flex size-6 items-center justify-center rounded-md text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40 [&>svg]:size-5"
          trigger={<RiMoreFill />}
          menuClassName="min-w-[150px]"
          items={[
            { label: 'View employees', icon: RiEyeLine, href },
            { label: 'Rename', icon: RiEdit2Line, onSelect: onRename },
            { label: 'Delete', icon: RiDeleteBin6Line, danger: true, onSelect: onDelete },
          ]}
        />
      </div>
    </article>
  );
}

/* Employee / Departments / Department Cards */
export function DepartmentsView() {
  const [list, setList] = useState<Department[]>(initialDepartments);
  const [query, setQuery] = useState('');
  const [size, setSize] = useState<SizeFilter>('all');
  const [sort, setSort] = useState('Sort by');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = list.filter(
      (d) =>
        (!q || `${d.name} ${d.head}`.toLowerCase().includes(q)) &&
        (size === 'all' || (size === 'small' ? d.count < 20 : d.count >= 20)),
    );
    if (sort === 'Name') out.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'Employees') out.sort((a, b) => b.count - a.count);
    return out;
  }, [list, query, size, sort]);

  function add() {
    const name = window.prompt('New department name')?.trim();
    if (!name) return;
    setList((l) => [...l, { name, count: 0, head: '—' }]);
  }

  function rename(dept: Department) {
    const name = window.prompt('Rename department', dept.name)?.trim();
    if (!name) return;
    setList((l) => l.map((d) => (d === dept ? { ...d, name } : d)));
  }

  function remove(dept: Department) {
    if (!window.confirm(`Delete ${dept.name}? This only removes it from this sample list.`)) return;
    setList((l) => l.filter((d) => d !== dept));
  }

  return (
    <>
      <EmployeeHeader action="department" onAction={add} />
      <div className="px-8 pb-8">
        <EmployeeStats />

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ViewSwitcher />
          <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
            <SearchField value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search departments" className="w-[300px]" />
            <Menu
              label="Filter departments"
              menuClassName="min-w-[170px]"
              triggerClassName={buttonClass({ variant: 'neutral-stroke', size: 'sm', className: cn(size !== 'all' && 'text-text-strong-950') })}
              trigger={
                <>
                  <RiFilter3Fill />
                  <span className="px-1">{size === 'all' ? 'Filter' : SIZE_FILTERS.find((f) => f.value === size)?.label}</span>
                </>
              }
              items={SIZE_FILTERS.map((f) => ({ label: f.label, onSelect: () => setSize(f.value) }))}
            />
            <Select
              size="sm"
              icon={<RiSortDesc />}
              options={['Sort by', 'Name', 'Employees']}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort by"
              className="w-[122px]"
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="py-16 text-center text-paragraph-sm text-text-soft-400">No departments match.</p>
        ) : (
          <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-[23px] gap-y-5">
            {visible.map((d) => (
              <DepartmentCard key={d.name} dept={d} onRename={() => rename(d)} onDelete={() => remove(d)} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
