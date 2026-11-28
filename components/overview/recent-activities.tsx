'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RiCalendarTodoLine, RiPencilLine, RiSearch2Line, RiSwap2Line, RiUser6Line, RiWalletLine } from '@remixicon/react';
import { Button } from '@/components/ui/button';
import { activities, type ActivityKind, type ActivityRange } from '@/lib/data/overview';
import { cn } from '@/lib/cn';

const ICONS: Record<ActivityKind, typeof RiUser6Line> = {
  employee: RiUser6Line,
  leave: RiCalendarTodoLine,
  payroll: RiWalletLine,
  transfer: RiSwap2Line,
  profile: RiPencilLine,
};

const RANGES: ActivityRange[] = ['Today', 'Yesterday', 'This week'];

/* Recent Activities: 328px column. Range chips filter the feed, search
   matches title and description, and ⌘1 / Ctrl+1 jumps to the search. */
export function RecentActivities({ className, style }: { className?: string; style?: CSSProperties }) {
  const [range, setRange] = useState<ActivityRange>('Today');
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '1') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const items = activities.filter(
    (a) => a.range === range && (!q || `${a.title} ${a.description}`.toLowerCase().includes(q)),
  );
  const todayCount = activities.filter((a) => a.range === 'Today').length;

  return (
    <aside aria-labelledby="activities-title" className={cn('flex flex-col gap-6', className)} style={style}>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="activities-title" className="text-label-md text-text-strong-950">
              Recent Activities
            </h2>
            <p className="text-paragraph-sm text-text-sub-600">{todayCount} new activities today</p>
          </div>
          <Button variant="neutral-stroke" size="2xs">
            Details
          </Button>
        </div>

        <div className="flex gap-2.5">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={cn(
                'h-7 rounded-lg px-1.5 text-label-sm transition duration-200 ease-out',
                range === r ? 'bg-primary-base text-text-white-0' : 'bg-bg-weak-50 text-text-sub-600 hover:text-text-strong-950',
              )}
            >
              {r}
            </button>
          ))}
        </div>

        <label className="flex h-9 items-center gap-2 rounded-10 bg-bg-white-0 p-2 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out focus-within:ring-stroke-strong-950">
          <RiSearch2Line aria-hidden className="size-5 shrink-0 text-text-soft-400" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            aria-label="Search activities"
            className="min-w-0 flex-1 bg-transparent text-paragraph-sm text-text-strong-950 outline-none placeholder:text-text-soft-400"
          />
          <kbd className="rounded px-1.5 py-0.5 font-sans text-label-xs text-text-soft-400 ring-1 ring-inset ring-stroke-soft-200">⌘1</kbd>
        </label>
      </div>

      {items.length === 0 ? (
        <p className="py-6 text-center text-paragraph-sm text-text-soft-400">No activities for this period.</p>
      ) : (
        /* keyed on the range so the list replays its stagger when the chip changes */
        <ol key={range} className="flex flex-col gap-7">
          {items.map((a, i) => {
            const Icon = ICONS[a.kind];
            return (
              <li
                key={`${a.title}-${i}`}
                className="group relative flex animate-[rise_300ms_ease-out_both] gap-4"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                {i < items.length - 1 && <span aria-hidden className="absolute left-3.5 top-9 h-10 w-px bg-stroke-soft-200" />}
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-bg-white-0 ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out group-hover:scale-110 group-hover:ring-primary-base/40">
                  <Icon aria-hidden className="size-4 text-text-sub-600 transition-colors duration-200 ease-out group-hover:text-primary-base" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="flex items-center gap-1.5">
                    <span className="truncate text-label-sm text-text-strong-950">{a.title}</span>
                    <span className="shrink-0 text-paragraph-xs text-text-soft-400">{a.time}</span>
                  </p>
                  <p className="text-paragraph-xs text-text-sub-600">{a.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}
