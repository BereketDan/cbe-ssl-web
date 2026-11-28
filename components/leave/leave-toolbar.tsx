'use client';

import { RiFilter3Fill, RiSortDesc } from '@remixicon/react';
import { buttonClass } from '@/components/ui/button';
import { Menu } from '@/components/ui/menu';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/cn';
import { saveBlob, toCsv } from '@/lib/download';

/* The row above every Leave table: 433px search on the left (grows on
   narrow screens), Filter menu and Sort by on the right. */
export function LeaveToolbar({
  query,
  onQuery,
  placeholder,
  filters,
  filter,
  onFilter,
  sorts,
  sort,
  onSort,
}: {
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  filters: string[]; // first one means "no filter"
  filter: string;
  onFilter: (f: string) => void;
  sorts: string[]; // first one is "Sort by"
  sort: string;
  onSort: (s: string) => void;
}) {
  const filtered = filter !== filters[0];
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <SearchField
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder.replace(/\.+$/, '')}
        className="min-w-[240px] flex-1 sm:max-w-[433px]"
      />
      <div className="ml-auto flex items-center gap-3">
        <Menu
          label="Filter"
          menuClassName="min-w-[170px]"
          triggerClassName={buttonClass({ variant: 'neutral-stroke', size: 'sm', className: cn(filtered && 'text-text-strong-950 ring-primary-base/40') })}
          trigger={
            <>
              <RiFilter3Fill />
              <span className="px-1">{filtered ? filter : 'Filter'}</span>
            </>
          }
          items={filters.map((f) => ({ label: f, onSelect: () => onFilter(f) }))}
        />
        <Select size="sm" icon={<RiSortDesc />} options={sorts} value={sort} onChange={(e) => onSort(e.target.value)} aria-label="Sort by" className="w-[150px]" />
      </div>
    </div>
  );
}

/* downloads rows as a CSV file named after the table (formula-safe; see lib/download) */
export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  saveBlob(new Blob([toCsv(header, rows)], { type: 'text/csv;charset=utf-8' }), filename);
}
