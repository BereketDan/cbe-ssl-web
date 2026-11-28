'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { RiArrowDownLine, RiArrowLeftSLine, RiArrowRightSLine, RiArrowUpLine, RiFocus2Line, RiTimeLine, RiUser6Line } from '@remixicon/react';
import { CardTitle } from '@/components/overview/stat-strip';
import { buttonClass } from '@/components/ui/button';
import { departments, employmentTypes, leaveStats } from '@/lib/data/overview';
import { cn } from '@/lib/cn';

const detailsClass = buttonClass({ variant: 'neutral-stroke', size: '2xs' });

/* true one frame after mount, so CSS transitions run from the empty state */
function useMounted() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return on;
}

/* Department Distribution: 36 bars (6×32 at 1440, narrower when the column
   is), the first share% in primary. The arrows step through departments
   and the bars refill in a quick sweep. */
export function DepartmentDistribution() {
  const [index, setIndex] = useState(0);
  const dept = departments.list[index];
  const filled = Math.round((dept.share / 100) * departments.bars);
  const step = (d: number) => setIndex((i) => (i + d + departments.list.length) % departments.list.length);

  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <CardTitle key={dept.name} title="Department Distribution" value={`${dept.share}%`} caption={departments.caption} />
        <Link href="/employee/departments" className={detailsClass}>
          Details
        </Link>
      </div>
      <div className="flex flex-col gap-3">
        <div role="img" aria-label={`${dept.name}: ${dept.share}% ${departments.caption}`} className="flex h-8 justify-between gap-[3px]">
          {Array.from({ length: departments.bars }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-8 min-w-0 max-w-1.5 flex-1 origin-bottom animate-[grow-y_500ms_ease-out_both] transition-colors duration-300 ease-out',
                i < filled ? 'bg-primary-base' : 'bg-bg-soft-200',
              )}
              style={{ animationDelay: `${i * 12}ms`, transitionDelay: `${i * 10}ms` }}
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-1 text-label-sm">
          <div className="flex min-w-0 items-center gap-2">
            <span key={dept.name} className="animate-[rise_250ms_ease-out_both] truncate text-text-sub-600" aria-live="polite">
              {dept.name}
            </span>
            <span className="flex shrink-0 overflow-hidden rounded-md ring-1 ring-inset ring-stroke-soft-200">
              <button
                type="button"
                aria-label="Previous department"
                onClick={() => step(-1)}
                className="flex size-5 items-center justify-center text-text-sub-600 transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 active:scale-90"
              >
                <RiArrowLeftSLine className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Next department"
                onClick={() => step(1)}
                className="flex size-5 items-center justify-center text-text-sub-600 transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 active:scale-90"
              >
                <RiArrowRightSLine className="size-4" />
              </button>
            </span>
          </div>
          <p className="flex shrink-0 items-center gap-1">
            <span className="text-state-success">{dept.count}</span>
            <span aria-hidden className="font-normal text-text-disabled-300">∙</span>
            <span className="text-text-sub-600">Department</span>
          </p>
        </div>
      </div>
    </section>
  );
}

/* Employment Types: a 90px ring, 72% inner radius. Segments draw in on
   load; hovering or focusing a legend row lifts its segment and shows its
   share in the middle. */
export function EmploymentTypes() {
  const R = 38.7;
  const C = 2 * Math.PI * R;
  const GAP = 2;
  const mounted = useMounted();
  const [hover, setHover] = useState<string | null>(null);
  const focused = employmentTypes.items.find((i) => i.label === hover);
  let offset = 0;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle title="Employment Types" />
        <span className="text-label-sm text-text-sub-600">
          <span className="text-state-success">{employmentTypes.delta}</span> {employmentTypes.comparison}
        </span>
      </div>
      <div className="flex items-center gap-6">
        <div className="relative size-[90px] shrink-0">
          <svg viewBox="0 0 90 90" className="size-full -rotate-90 overflow-visible" role="img" aria-label="Employment types">
            <circle cx="45" cy="45" r={R} fill="none" stroke="#F7F7F7" strokeWidth="12.6" />
            {employmentTypes.items.map((item) => {
              const length = (item.share / 100) * C - GAP;
              const el = (
                <circle
                  key={item.label}
                  cx="45"
                  cy="45"
                  r={R}
                  fill="none"
                  stroke={item.hex}
                  strokeWidth={hover === item.label ? 15 : 12.6}
                  strokeDasharray={mounted ? `${length} ${C - length}` : `0 ${C}`}
                  strokeDashoffset={-offset}
                  opacity={hover && hover !== item.label ? 0.3 : 1}
                  onPointerEnter={() => setHover(item.label)}
                  onPointerLeave={() => setHover(null)}
                  className="cursor-pointer transition-all duration-500 ease-out"
                />
              );
              offset += (item.share / 100) * C;
              return el;
            })}
          </svg>
          <span aria-hidden className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            {focused && (
              <span key={focused.label} className="animate-[rise_200ms_ease-out_both] text-label-sm text-text-strong-950">
                {focused.share}%
              </span>
            )}
          </span>
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-1">
          {employmentTypes.items.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                onPointerEnter={() => setHover(item.label)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(item.label)}
                onBlur={() => setHover(null)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 text-label-sm outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40',
                  hover === item.label && 'bg-bg-weak-50',
                  hover && hover !== item.label && 'opacity-50',
                )}
              >
                <span className="flex items-center gap-4 text-text-sub-600">
                  <span aria-hidden className={cn('size-3 rounded-full transition-transform duration-200 ease-out', item.dot, hover === item.label && 'scale-125')} />
                  {item.label}
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-text-strong-950">{item.count}</span>
                  <span aria-hidden className="font-normal text-text-disabled-300">∙</span>
                  <span className="text-paragraph-sm text-text-sub-600">{item.share}%</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const LEAVE_ICONS = { user: RiUser6Line, time: RiTimeLine, focus: RiFocus2Line } as const;

/* Leave Statistics: stacked bar (8px, 5px gaps), legend, three-row table.
   The bar grows in; hovering a legend item or a bar segment picks it out. */
export function LeaveStatistics() {
  const [hover, setHover] = useState<string | null>(null);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-2">
        <CardTitle title="Leave Statistics" value={leaveStats.utilization} caption={leaveStats.caption} captionClassName="text-label-sm" />
        <Link href="/leave" className={detailsClass}>
          Details
        </Link>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex h-2 gap-[5px]">
          {leaveStats.segments.map((s, i) => (
            <span
              key={s.label}
              title={s.label}
              onPointerEnter={() => setHover(s.label)}
              onPointerLeave={() => setHover(null)}
              className={cn(
                'h-2 origin-left animate-[grow-x_600ms_ease-out_both] rounded-sm transition-opacity duration-200 ease-out',
                s.bar,
                hover && hover !== s.label && 'opacity-30',
              )}
              style={{ flex: `${s.weight} 1 0`, animationDelay: `${150 + i * 120}ms` }}
            />
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {leaveStats.segments.map((s) => (
            <li
              key={s.label}
              onPointerEnter={() => setHover(s.label)}
              onPointerLeave={() => setHover(null)}
              className={cn(
                'flex cursor-default items-center gap-1 text-label-xs text-text-sub-600 transition-opacity duration-200 ease-out',
                hover && hover !== s.label && 'opacity-40',
              )}
            >
              <span aria-hidden className={cn('size-2.5 rounded-full', s.bar)} />
              {s.label}
            </li>
          ))}
        </ul>
      </div>

      <hr className="border-stroke-soft-200" />

      <table className="-my-2 w-full table-fixed border-separate border-spacing-y-2">
        <thead>
          <tr className="text-left text-label-xs text-text-soft-400">
            <th className="w-[52%] px-1.5 font-medium">Leave Type</th>
            <th className="w-[26%] px-1.5 font-medium">Employees</th>
            <th className="px-1.5 font-medium">Trend</th>
          </tr>
        </thead>
        <tbody>
          {leaveStats.rows.map((row) => {
            const Icon = LEAVE_ICONS[row.icon as keyof typeof LEAVE_ICONS];
            const Arrow = row.trend === 'up' ? RiArrowUpLine : RiArrowDownLine;
            return (
              <tr key={row.type} className="group text-text-sub-600">
                <td className="rounded-l-lg px-1.5 py-1 text-label-sm transition-colors duration-200 ease-out group-hover:bg-bg-weak-50">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Icon aria-hidden className="size-5 shrink-0 text-text-soft-400 transition-colors duration-200 ease-out group-hover:text-primary-base" />
                    <span className="truncate">{row.type}</span>
                  </span>
                </td>
                <td className="px-1.5 py-1 text-paragraph-sm transition-colors duration-200 ease-out group-hover:bg-bg-weak-50 group-hover:text-text-strong-950">
                  {row.employees}
                </td>
                <td className="rounded-r-lg px-1.5 py-1 text-paragraph-sm transition-colors duration-200 ease-out group-hover:bg-bg-weak-50">
                  <span className="flex items-center gap-0.5">
                    <Arrow
                      aria-label={row.trend === 'up' ? 'Up' : 'Down'}
                      className={cn(
                        '-ml-0.5 size-5 transition-transform duration-200 ease-out',
                        row.trend === 'up' ? 'text-state-success group-hover:-translate-y-0.5' : 'text-state-error group-hover:translate-y-0.5',
                      )}
                    />
                    {row.change}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <Link href="/report" className={buttonClass({ variant: 'neutral-stroke', size: 'xs', className: 'w-full' })}>
        View reports
      </Link>
    </section>
  );
}
