'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { RiExpandUpDownFill } from '@remixicon/react';
import { Pagination } from '@/components/ui/pagination';
import { cn } from '@/lib/cn';

/* The Align UI table the Leave screens share: 36px grey header row with
   sortable Table Header Cells, 48px rows 8px apart with a divider between,
   Pagination Group under it. Column widths are fr shares of the file's
   widths, so the table always fills the page; under minWidth it scrolls
   sideways instead of squashing. */
export type Column<T> = {
  key: string;
  header: string;
  width: number; // share, from the file's px width
  render: (row: T) => ReactNode;
  sort?: (row: T) => string | number;
  align?: 'start' | 'end';
  /* replaces the header text, e.g. a select-all checkbox */
  headerRender?: () => ReactNode;
};

export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  empty = 'Nothing matches these filters.',
  minWidth = 900,
  pageSize: initialPageSize = 7,
  onRowClick,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: string;
  minWidth?: number;
  pageSize?: number;
  onRowClick?: (row: T) => void;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key);
    if (!col?.sort || !sort) return rows;
    const get = col.sort;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.dir;
    });
  }, [rows, sort, columns]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pageCount);
  const pageRows = sorted.slice((current - 1) * pageSize, current * pageSize);
  const template = { gridTemplateColumns: columns.map((c) => `minmax(0,${c.width}fr)`).join(' ') };

  return (
    <>
      <div tabIndex={0} role="region" aria-label={label} className="relative max-w-full overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-base">
        <div role="table" aria-label={label} aria-rowcount={rows.length} style={{ minWidth }}>
          <div role="row" className="grid h-9 rounded-lg bg-bg-weak-50" style={template}>
            {columns.map((c) => (
              <div
                key={c.key}
                role="columnheader"
                aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                className={cn('flex min-w-0 items-center px-3 py-2', c.align === 'end' && 'justify-end')}
              >
                {c.headerRender ? (
                  c.headerRender()
                ) : c.sort ? (
                  <button
                    type="button"
                    onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 }))}
                    className="flex min-w-0 items-center gap-0.5 rounded text-paragraph-sm text-text-sub-600 outline-none transition duration-200 ease-out hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40"
                  >
                    <span className="truncate">{c.header}</span>
                    <RiExpandUpDownFill aria-hidden className={cn('size-5 shrink-0', sort?.key === c.key ? 'text-text-sub-600' : 'text-text-soft-400')} />
                  </button>
                ) : (
                  <span className={cn('truncate text-paragraph-sm text-text-sub-600', !c.header && 'sr-only')}>{c.header || 'Actions'}</span>
                )}
              </div>
            ))}
          </div>

          {pageRows.length === 0 ? (
            <p className="py-12 text-center text-paragraph-sm text-text-soft-400">{empty}</p>
          ) : (
            <div role="rowgroup" className="mt-2 flex flex-col">
              {pageRows.map((row, i) => (
                <div key={rowKey(row)} className="animate-[rise_250ms_ease-out_both]" style={{ animationDelay: `${i * 25}ms` }}>
                  <div
                    role="row"
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn('grid min-h-12 rounded-xl transition duration-200 ease-out hover:bg-bg-weak-50 [html[data-density=compact]_&]:min-h-9', onRowClick && 'cursor-pointer')}
                    style={template}
                  >
                    {columns.map((c) => (
                      <div
                        key={c.key}
                        role="cell"
                        data-cell
                        className={cn('flex min-w-0 items-center py-3 pl-3 pr-5 text-paragraph-sm text-text-sub-600', c.align === 'end' && 'justify-end pr-3')}
                      >
                        {c.render(row)}
                      </div>
                    ))}
                  </div>
                  {i < pageRows.length - 1 && (
                    <div aria-hidden className="py-[3.5px]">
                      <div className="h-px bg-stroke-soft-200" />
                    </div>
                  )}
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
        className="mt-6"
      />
    </>
  );
}

/* the purple text action at the end of a row ("View", "Details") */
export function RowLink({ children, onClick, label }: { children: ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="rounded text-label-sm text-primary-base outline-none transition duration-200 ease-out hover:text-primary-darker hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
    >
      {children}
    </button>
  );
}
