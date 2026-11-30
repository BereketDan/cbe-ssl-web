'use client';

import {
  RiArrowDownSLine,
  RiArrowLeftDoubleLine,
  RiArrowLeftSLine,
  RiArrowRightDoubleLine,
  RiArrowRightSLine,
} from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Pagination Group [1.1], Basic: page count on the left, 32px
   cells in the middle (current page grey, the rest ringed), rows per page
   on the right. Shows five pages around the current one, then … and the last. */
function pageList(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.max(1, Math.min(page - 2, total - 5));
  const run = Array.from({ length: 5 }, (_, i) => start + i);
  const out: (number | '…')[] = [...run];
  if (run[run.length - 1] < total - 1) out.push('…');
  if (run[run.length - 1] < total) out.push(total);
  return out;
}

const arrowClass =
  'flex size-8 items-center justify-center rounded-lg text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40 disabled:pointer-events-none disabled:text-text-disabled-300 [&>svg]:size-5';

export function Pagination({
  page,
  pageCount,
  pageSize,
  pageSizes = [7, 10, 20, 50],
  onPage,
  onPageSize,
  className,
}: {
  page: number;
  pageCount: number;
  pageSize: number;
  pageSizes?: number[];
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  className?: string;
}) {
  const total = Math.max(1, pageCount);
  return (
    <nav aria-label="Pagination" className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2', className)}>
      <p className="shrink-0 py-1.5 text-paragraph-sm text-text-sub-600 xl:w-[200px]">
        Page {page} of {total}
      </p>

      <div className="order-3 flex w-full min-w-0 flex-wrap items-center justify-center gap-1 sm:order-none sm:w-auto sm:flex-1 sm:gap-2">
        <button type="button" aria-label="First page" disabled={page === 1} onClick={() => onPage(1)} className={arrowClass}>
          <RiArrowLeftDoubleLine />
        </button>
        <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => onPage(page - 1)} className={arrowClass}>
          <RiArrowLeftSLine />
        </button>
        <ol className="hidden flex-wrap items-center justify-center gap-2 sm:flex">
          {pageList(page, total).map((p, i) => (
            <li key={`${p}-${i}`}>
              {p === '…' ? (
                <span className="flex size-8 items-center justify-center rounded-lg text-label-sm text-text-sub-600 ring-1 ring-inset ring-stroke-soft-200">
                  ...
                </span>
              ) : (
                <button
                  type="button"
                  aria-current={p === page ? 'page' : undefined}
                  onClick={() => onPage(p)}
                  className={cn(
                    'flex size-8 items-center justify-center rounded-lg text-label-sm text-text-sub-600 outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40',
                    p === page
                      ? 'bg-bg-weak-50 text-text-strong-950'
                      : 'bg-bg-white-0 ring-1 ring-inset ring-stroke-soft-200 hover:bg-bg-weak-50 hover:ring-transparent',
                  )}
                >
                  {p}
                </button>
              )}
            </li>
          ))}
        </ol>
        <button type="button" aria-label="Next page" disabled={page === total} onClick={() => onPage(page + 1)} className={arrowClass}>
          <RiArrowRightSLine />
        </button>
        <button type="button" aria-label="Last page" disabled={page === total} onClick={() => onPage(total)} className={arrowClass}>
          <RiArrowRightDoubleLine />
        </button>
      </div>

      <div className="flex shrink-0 justify-end xl:w-[200px]">
        <div className="relative">
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="h-8 w-[92px] cursor-pointer appearance-none rounded-lg bg-bg-white-0 py-1.5 pl-2.5 pr-7 text-paragraph-sm text-text-sub-600 shadow-regular-xs outline-none ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out hover:bg-bg-weak-50 focus-visible:ring-2 focus-visible:ring-primary-base/40"
          >
            {pageSizes.map((s) => (
              <option key={s} value={s}>
                {s} / page
              </option>
            ))}
          </select>
          <RiArrowDownSLine aria-hidden className="pointer-events-none absolute right-1.5 top-1/2 size-5 -translate-y-1/2 text-text-soft-400" />
        </div>
      </div>
    </nav>
  );
}
