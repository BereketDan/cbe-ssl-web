'use client';

import { useMemo, useState } from 'react';
import { RiArrowLeftSLine, RiArrowRightSLine } from '@remixicon/react';
import { useLeave } from '@/components/leave/leave-shell';
import { RequestDrawer } from '@/components/leave/request-drawer';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { LEAVE_TYPES, TYPE_TONE, dateRange, type LeaveRequest } from '@/lib/data/leave';
import { cn } from '@/lib/cn';

/* Leave / Calendar / November 2026. Monday to Friday columns, one row per
   week touching the month, two leave cards per day then "+N more". The
   file's grid puts the 12th on a Monday; November 12, 2026 is a Thursday,
   so dates here follow the real calendar. Pending requests show with a
   dashed edge; rejected and cancelled ones are left off. */
const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
const SHOWN = 2;

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function weeksOf(year: number, month: number) {
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7)); // back to Monday
  const last = new Date(year, month + 1, 0);
  const weeks: Date[][] = [];
  for (const d = new Date(start); d <= last; d.setDate(d.getDate() + 7)) {
    weeks.push(Array.from({ length: 5 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)));
  }
  return weeks;
}

function LeaveCard({ r, onOpen }: { r: LeaveRequest; onOpen: (r: LeaveRequest) => void }) {
  const pending = r.status.startsWith('Pending');
  return (
    <button
      type="button"
      onClick={() => onOpen(r)}
      title={`${r.name} · ${r.type} · ${dateRange(r.start, r.end)} · ${r.status}`}
      className={cn(
        'flex h-8 w-full min-w-0 items-center rounded-lg px-3 text-left text-label-xs text-text-sub-600 outline-none transition duration-200 ease-out hover:-translate-y-px hover:shadow-regular-sm focus-visible:ring-2 focus-visible:ring-primary-base/40',
        TYPE_TONE[r.type],
        pending && 'border border-dashed border-text-soft-400',
      )}
    >
      <span className="truncate">
        {r.name.split(' ')[0]} · {r.type}
      </span>
    </button>
  );
}

export function LeaveCalendar() {
  const { requests, inScope } = useLeave();
  const today = new Date();
  const [cursor, setCursor] = useState({ year: 2026, month: 10 }); // November 2026, as designed
  const [dir, setDir] = useState(0);
  const [opened, setOpened] = useState<LeaveRequest | null>(null);
  const [more, setMore] = useState<{ date: Date; items: LeaveRequest[] } | null>(null);
  const [types, setTypes] = useState<Set<string>>(new Set(LEAVE_TYPES));

  const weeks = useMemo(() => weeksOf(cursor.year, cursor.month), [cursor]);
  const visible = useMemo(
    () => requests.filter((r) => inScope(r.department) && types.has(r.type) && r.status !== 'Rejected' && r.status !== 'Cancelled'),
    [requests, inScope, types],
  );
  const on = (d: Date) => {
    const k = iso(d);
    return visible.filter((r) => r.start <= k && r.end >= k);
  };

  function move(step: number) {
    setDir(step);
    setCursor(({ year, month }) => {
      const d = new Date(year, month + step, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  function toggleType(t: string) {
    setTypes((s) => {
      const next = new Set(s);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  }

  const label = new Date(cursor.year, cursor.month, 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' });
  const isCurrentMonth = today.getFullYear() === cursor.year && today.getMonth() === cursor.month;

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button variant="neutral-stroke" iconOnly aria-label="Previous month" onClick={() => move(-1)}>
          <RiArrowLeftSLine />
        </Button>
        <h2 key={label} className="w-[150px] animate-[rise_250ms_ease-out_both] text-center text-label-md text-text-strong-950" aria-live="polite">
          {label}
        </h2>
        <Button variant="neutral-stroke" iconOnly aria-label="Next month" onClick={() => move(1)}>
          <RiArrowRightSLine />
        </Button>
        <Button
          variant="neutral-stroke"
          disabled={isCurrentMonth}
          onClick={() => {
            setDir(0);
            setCursor({ year: today.getFullYear(), month: today.getMonth() });
          }}
        >
          Today
        </Button>
        <ul className="ml-auto flex flex-wrap gap-2" aria-label="Leave types">
          {LEAVE_TYPES.map((t) => (
            <li key={t}>
              <button
                type="button"
                aria-pressed={types.has(t)}
                onClick={() => toggleType(t)}
                className={cn(
                  'flex h-7 items-center gap-1.5 rounded-lg px-2 text-label-xs outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40',
                  types.has(t) ? 'text-text-sub-600 ring-1 ring-inset ring-stroke-soft-200 hover:bg-bg-weak-50' : 'text-text-soft-400 line-through opacity-60',
                )}
              >
                <span aria-hidden className={cn('size-2.5 rounded-full ring-1 ring-inset ring-black/10', TYPE_TONE[t])} />
                {t}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[720px] overflow-hidden rounded-xl ring-1 ring-inset ring-stroke-soft-200">
          <div className="grid grid-cols-5 gap-px bg-stroke-soft-200 p-px">
            {DAYS.map((d) => (
              <div key={d} className="flex h-8 items-center justify-center bg-bg-weak-50 text-label-xs text-text-soft-400">
                {d}
              </div>
            ))}
          </div>
          <div
            key={label}
            className={cn(
              'grid grid-cols-5 gap-px bg-stroke-soft-200 px-px pb-px',
              dir > 0 && 'animate-[slide-l_300ms_ease-out_both]',
              dir < 0 && 'animate-[slide-r_300ms_ease-out_both]',
              dir === 0 && 'animate-[rise_300ms_ease-out_both]',
            )}
          >
            {weeks.flat().map((d) => {
              const items = on(d);
              const outside = d.getMonth() !== cursor.month;
              const isToday = iso(d) === iso(today);
              return (
                <div key={iso(d)} className={cn('flex min-h-[120px] flex-col gap-1 bg-bg-white-0 p-2.5', outside && 'bg-[#FCFCFC]')}>
                  <div className={cn('flex flex-1 flex-col gap-1', outside && 'opacity-50')}>
                    {items.slice(0, SHOWN).map((r) => (
                      <LeaveCard key={r.id} r={r} onOpen={setOpened} />
                    ))}
                    {items.length > SHOWN && (
                      <button
                        type="button"
                        onClick={() => setMore({ date: d, items })}
                        className="self-start rounded px-1 text-label-xs text-primary-base outline-none transition duration-200 ease-out hover:text-primary-darker hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
                      >
                        +{items.length - SHOWN} more
                      </button>
                    )}
                  </div>
                  <span
                    className={cn(
                      'self-end text-label-xs',
                      isToday ? 'flex size-6 items-center justify-center rounded-full bg-primary-base text-text-white-0' : outside ? 'text-text-soft-400' : 'text-text-sub-600',
                    )}
                    aria-label={d.toDateString()}
                  >
                    {d.getDate()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <Dialog
        open={more !== null}
        onClose={() => setMore(null)}
        title={more ? more.date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : ''}
        description={more ? `${more.items.length} people on leave` : undefined}
      >
        <ul className="flex max-h-[50vh] flex-col gap-1.5 overflow-y-auto">
          {more?.items.map((r) => (
            <li key={r.id}>
              <LeaveCard
                r={r}
                onOpen={(x) => {
                  setMore(null);
                  setOpened(x);
                }}
              />
            </li>
          ))}
        </ul>
      </Dialog>
      <RequestDrawer request={opened} onClose={() => setOpened(null)} />
    </>
  );
}
