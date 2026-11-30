'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  RiCloseLine,
  RiDeleteBin6Line,
  RiEdit2Line,
  RiExpandUpDownFill,
  RiEyeLine,
  RiFilter3Fill,
  RiMore2Line,
  RiSortDesc,
} from '@remixicon/react';
import { Avatar } from '@/components/ui/avatar';
import { buttonClass } from '@/components/ui/button';
import { Menu } from '@/components/ui/menu';
import { Pagination } from '@/components/ui/pagination';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { ViewSwitcher } from '@/components/employee/view-switcher';
import { employeeHref, formatDate, type Employee } from '@/lib/data/employees';
import { cn } from '@/lib/cn';

/* Employee / Directory: Default and Row Actions Open. Column widths are
   the file's at 1440 (164 188 138 154 154 124 118 64 = 1104) and scale
   with the page. Rows are 48px on a 64px rhythm with a divider between. */
type SortKey = 'id' | 'name' | 'joined' | 'department' | 'role' | 'type' | 'status';
type Filter = { field: 'status' | 'type'; value: string } | null;

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'id', label: 'Staff ID' },
  { key: 'name', label: 'Employee' },
  { key: 'joined', label: 'Joined' },
  { key: 'department', label: 'Department' },
  { key: 'role', label: 'Role' },
  { key: 'type', label: 'Type' },
  { key: 'status', label: 'Status' },
];

const SORT_OPTIONS = ['Sort by', 'Name', 'Joined', 'Staff ID'] as const;
const SORT_FROM_OPTION: Record<string, SortKey | null> = { 'Sort by': null, Name: 'name', Joined: 'joined', 'Staff ID': 'id' };

const FILTERS: { label: string; filter: Filter }[] = [
  { label: 'All employees', filter: null },
  { label: 'Active', filter: { field: 'status', value: 'Active' } },
  { label: 'Pending', filter: { field: 'status', value: 'Pending' } },
  { label: 'Permanent', filter: { field: 'type', value: 'Permanent' } },
  { label: 'Contract', filter: { field: 'type', value: 'Contract' } },
  { label: 'Probation', filter: { field: 'type', value: 'Probation' } },
];

const GRID = 'grid grid-cols-[164fr_188fr_138fr_154fr_154fr_124fr_118fr_64fr]';

function TableCheckbox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <span className="relative flex size-5 shrink-0 items-center justify-center">
      <input
        ref={ref}
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className={cn(
          'peer size-4 cursor-pointer appearance-none rounded bg-bg-white-0 ring-1 ring-inset ring-stroke-sub-300 transition duration-200 ease-out',
          'hover:ring-stroke-strong-950 checked:bg-primary-base checked:ring-primary-base indeterminate:bg-primary-base indeterminate:ring-primary-base',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-base/40',
        )}
      />
      <svg viewBox="0 0 10 8" fill="none" aria-hidden className="pointer-events-none absolute size-2.5 text-text-white-0 opacity-0 peer-checked:opacity-100">
        <path d="M1 4l2.5 2.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {indeterminate && <span aria-hidden className="pointer-events-none absolute h-[1.5px] w-2 rounded bg-bg-white-0" />}
    </span>
  );
}

export function DirectoryTable({ initialRows, department }: { initialRows: Employee[]; department?: string }) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(7);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.filter(
      (r) =>
        (!department || r.department === department) &&
        (!filter || r[filter.field] === filter.value) &&
        (!q || [r.id, r.name, r.department, r.role].some((v) => v.toLowerCase().includes(q))),
    );
    if (sort) {
      list = [...list].sort((a, b) => a[sort.key].localeCompare(b[sort.key]) * (sort.dir === 'asc' ? 1 : -1));
    }
    return list;
  }, [rows, query, filter, sort, department]);

  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const current = Math.min(page, pageCount);
  const pageRows = visible.slice((current - 1) * pageSize, current * pageSize);

  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));
  const someOnPage = pageRows.some((r) => selected.has(r.id));

  function toggleSort(key: SortKey) {
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'joined' ? 'desc' : 'asc' }));
  }

  function toggleRow(id: string, on: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function togglePage(on: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      pageRows.forEach((r) => (on ? next.add(r.id) : next.delete(r.id)));
      return next;
    });
  }

  function remove(employee: Employee) {
    if (!window.confirm(`Delete ${employee.name} (${employee.id})? This only removes the row from this sample list.`)) return;
    setRows((r) => r.filter((e) => e.id !== employee.id));
    toggleRow(employee.id, false);
  }

  const sortOption = (Object.keys(SORT_FROM_OPTION) as string[]).find((k) => SORT_FROM_OPTION[k] === sort?.key) ?? 'Sort by';
  const filterLabel = filter
    ? FILTERS.find(({ filter: f }) => f !== null && f.field === filter.field && f.value === filter.value)?.label
    : undefined;

  return (
    <>
      {/* Horizontal Filter [1.1], Table: view switcher, then search, filter and sort */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <ViewSwitcher />
        <div className="flex w-full min-w-0 flex-wrap items-center gap-3 sm:ml-auto sm:w-auto sm:justify-end">
          {department && (
            <Link
              href="/employee"
              className="flex h-9 items-center gap-1 rounded-lg bg-bg-weak-50 pl-2.5 pr-2 text-label-sm text-text-sub-600 transition duration-200 ease-out hover:text-text-strong-950"
            >
              {department}
              <RiCloseLine aria-label="Clear department" className="size-4" />
            </Link>
          )}
          <SearchField
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Search employees"
            className="w-full max-w-[300px]"
          />
          <Menu
            label="Filter employees"
            align="end"
            menuClassName="min-w-[160px]"
            triggerClassName={buttonClass({ variant: 'neutral-stroke', size: 'sm', className: cn(filter && 'text-text-strong-950') })}
            trigger={
              <>
                <RiFilter3Fill />
                <span className="px-1">{filterLabel ?? 'Filter'}</span>
              </>
            }
            items={FILTERS.map(({ label, filter: f }) => ({
              label,
              onSelect: () => {
                setFilter(f);
                setPage(1);
              },
            }))}
          />
          <Select
            size="sm"
            icon={<RiSortDesc />}
            options={SORT_OPTIONS}
            value={sortOption}
            onChange={(e) => {
              const key = SORT_FROM_OPTION[e.target.value];
              setSort(key ? { key, dir: key === 'joined' ? 'desc' : 'asc' } : null);
            }}
            aria-label="Sort by"
            className="w-[122px]"
          />
        </div>
      </div>

      {selected.size > 0 && (
        <p className="mt-3 text-paragraph-sm text-text-sub-600" aria-live="polite">
          {selected.size} selected
          <button type="button" onClick={() => setSelected(new Set())} className="ml-2 text-label-sm text-primary-base hover:underline">
            Clear
          </button>
        </p>
      )}

      {/* scrolls sideways under 1440; the bottom padding keeps the last row's menu from being clipped */}
      <div tabIndex={0} role="region" aria-label="Employee directory table" className="relative -mb-32 mt-[22px] max-w-full overflow-x-auto pb-32 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-base">
        <div role="table" aria-label="Employees" aria-rowcount={visible.length} className="min-w-[1104px]">
          <div role="rowgroup">
            <div role="row" className={cn(GRID, 'h-9 rounded-lg bg-bg-weak-50')}>
              {COLUMNS.map((col, i) => (
                <div
                  key={col.key}
                  role="columnheader"
                  aria-sort={sort?.key === col.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  className="flex min-w-0 items-center gap-2.5 px-3 py-2"
                >
                  {i === 0 && <TableCheckbox checked={allOnPage} indeterminate={!allOnPage && someOnPage} onChange={togglePage} label="Select all on this page" />}
                  <button
                    type="button"
                    onClick={() => toggleSort(col.key)}
                    className="flex min-w-0 items-center gap-0.5 rounded text-paragraph-sm text-text-sub-600 outline-none transition duration-200 ease-out hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40"
                  >
                    <span className="truncate">{col.label}</span>
                    <RiExpandUpDownFill aria-hidden className={cn('size-5 shrink-0', sort?.key === col.key ? 'text-text-sub-600' : 'text-text-soft-400')} />
                  </button>
                </div>
              ))}
              <div role="columnheader" className="px-3 py-2">
                <span className="sr-only">Actions</span>
              </div>
            </div>
          </div>

          {pageRows.length === 0 ? (
            <p className="py-12 text-center text-paragraph-sm text-text-soft-400">No employees match these filters.</p>
          ) : (
            <div role="rowgroup" className="mt-2 flex flex-col gap-2">
              {pageRows.map((r, i) => (
                <div key={r.id}>
                  <div
                    role="row"
                    aria-selected={selected.has(r.id)}
                    className={cn(GRID, 'h-12 rounded-xl transition duration-200 ease-out hover:bg-bg-weak-50', selected.has(r.id) && 'bg-bg-weak-50')}
                  >
                    <div role="cell" className="flex min-w-0 items-center gap-3 py-3 pl-3 pr-5">
                      <TableCheckbox checked={selected.has(r.id)} onChange={(on) => toggleRow(r.id, on)} label={`Select ${r.name}`} />
                      <span className="truncate text-label-sm text-text-strong-950">{r.id}</span>
                    </div>
                    <div role="cell" className="flex min-w-0 items-center gap-3 py-3 pl-3 pr-5">
                      <Avatar name={r.name} size={24} />
                      <Link
                        href={employeeHref(r.id)}
                        title={r.name}
                        className="truncate rounded text-label-sm text-text-strong-950 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
                      >
                        {r.name}
                      </Link>
                    </div>
                    <div role="cell" className="flex min-w-0 items-center py-3 pl-3 pr-5 text-paragraph-sm text-text-sub-600">
                      <span className="truncate">{formatDate(r.joined, 'table')}</span>
                    </div>
                    <div role="cell" className="flex min-w-0 items-center py-3 pl-3 pr-5 text-paragraph-sm text-text-sub-600">
                      <span className="truncate" title={r.department}>
                        {r.department}
                      </span>
                    </div>
                    <div role="cell" className="flex min-w-0 items-center py-3 pl-3 pr-5 text-paragraph-sm text-text-sub-600">
                      <span className="truncate" title={r.role}>
                        {r.role}
                      </span>
                    </div>
                    <div role="cell" className="flex min-w-0 items-center py-3 pl-3 pr-5 text-paragraph-sm text-text-sub-600">
                      <span className="truncate">{r.type}</span>
                    </div>
                    <div role="cell" className="flex min-w-0 items-center p-3">
                      <StatusBadge status={r.status} />
                    </div>
                    <div role="cell" className="flex items-center justify-center p-3">
                      <Menu
                        label={`Actions for ${r.name}`}
                        triggerClassName="flex size-6 items-center justify-center rounded-md text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40 aria-expanded:bg-bg-weak-50 [&>svg]:size-5"
                        trigger={<RiMore2Line />}
                        items={[
                          { label: 'View', icon: RiEyeLine, href: employeeHref(r.id) },
                          { label: 'Edit', icon: RiEdit2Line, onSelect: () => router.push(`${employeeHref(r.id)}/profile`) },
                          { label: 'Delete', icon: RiDeleteBin6Line, danger: true, onSelect: () => remove(r) },
                        ]}
                      />
                    </div>
                  </div>
                  {i < pageRows.length - 1 && <div aria-hidden className="mt-1 py-[1.5px]"><div className="h-px bg-stroke-soft-200" /></div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Pagination
        page={current}
        pageCount={pageCount}
        pageSize={pageSize}
        onPage={setPage}
        onPageSize={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        className="mt-[26px]"
      />
    </>
  );
}
