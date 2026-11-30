'use client';

import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { RiCalendarLine } from '@remixicon/react';
import { Badge } from '@/components/ui/feedback';
import { Select } from '@/components/ui/select';
import { attendance } from '@/lib/data/overview';

/* Employee Attendance. Geometry is the Figma chart frame (728×192): gridlines
   every 40px from y=8, day columns on a 96px pitch, labels on the right. The
   SVG stretches with the column; text stays in HTML so it never scales.

   Interactive: hover (or focus and use ← →) to read any point; the tooltip
   follows. The period and department selects swap the series and the line
   redraws. Only Weekly · All Departments is the file's data; the other
   combinations are derived stand-ins until the attendance API exists. */
const W = 728;
const H = 192;
const pct = (x: number) => `${(x / W) * 100}%`;

/* the y-axis is uneven (100, 95, 85, 80, 0), so read values off it piecewise */
const TICK_Y = [8, 48, 88, 128, 168];
const TICK_V = [100, 95, 85, 80, 0];
function valueAt(y: number) {
  if (y <= TICK_Y[0]) return TICK_V[0];
  for (let i = 1; i < TICK_Y.length; i++) {
    if (y <= TICK_Y[i]) {
      const t = (y - TICK_Y[i - 1]) / (TICK_Y[i] - TICK_Y[i - 1]);
      return TICK_V[i - 1] + (TICK_V[i] - TICK_V[i - 1]) * t;
    }
  }
  return TICK_V[TICK_V.length - 1];
}

/* the file's path, as points in chart coordinates (it is drawn at 12, 26) */
const BASE = attendance.path
  .slice(1)
  .split('L')
  .map((pair) => {
    const [x, y] = pair.trim().split(/\s+/).map(Number);
    return { x: x + 12, y: y + 26 };
  });

function series(variant: number) {
  if (variant === 0) return BASE;
  return BASE.map((p, i) => ({
    x: p.x,
    y: Math.min(150, Math.max(14, p.y + Math.sin(i * 0.55 + variant * 1.7) * 22 - variant * 3)),
  }));
}

const toPath = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
const dayFor = (x: number) => attendance.days[Math.min(attendance.days.length - 1, Math.max(0, Math.round((x - 54) / 96)))];
const fmt = (n: number) => `${n.toFixed(1)}%`;
const signed = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;

/* the point nearest the file's tooltip, used when nothing is hovered */
const DEFAULT_INDEX = BASE.reduce((best, p, i) => (Math.abs(p.x - attendance.tooltip.x) < Math.abs(BASE[best].x - attendance.tooltip.x) ? i : best), 0);

export function AttendanceChart() {
  const { days, yTicks } = attendance;
  const [period, setPeriod] = useState(attendance.periods[0]);
  const [department, setDepartment] = useState(attendance.departments[0]);
  const [active, setActive] = useState<number | null>(null);
  const figureRef = useRef<HTMLDivElement>(null);

  const variant = attendance.periods.indexOf(period) * attendance.departments.length + attendance.departments.indexOf(department);
  const points = useMemo(() => series(variant), [variant]);
  const path = useMemo(() => toPath(points), [points]);

  /* headline figure: the file's for the default view, shifted by the series average otherwise */
  const headline = useMemo(() => {
    if (variant === 0) return { value: attendance.value, delta: attendance.delta };
    const avg = (pts: typeof BASE) => pts.reduce((s, p) => s + valueAt(p.y), 0) / pts.length;
    const v = Math.min(99.9, parseFloat(attendance.value) + (avg(points) - avg(BASE)) * 0.3);
    return { value: fmt(v), delta: signed(v - (parseFloat(attendance.value) - parseFloat(attendance.delta))) };
  }, [variant, points]);

  const index = active ?? DEFAULT_INDEX;
  const point = points[index];
  const value = valueAt(point.y);
  const change = index > 0 ? value - valueAt(points[index - 1].y) : 0;
  /* the tooltip sits left of the point on the right half, right of it on the left half */
  const tipLeft = point.x > W / 2;

  function pick(e: PointerEvent) {
    const rect = figureRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(points[best].x - x)) best = i;
    });
    setActive(best);
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const step = e.key === 'ArrowRight' ? 1 : -1;
      setActive((a) => Math.min(points.length - 1, Math.max(0, (a ?? DEFAULT_INDEX) + step)));
    }
    if (e.key === 'Escape') setActive(null);
  }

  return (
    <section aria-labelledby="attendance-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="attendance-title" className="text-label-sm text-text-sub-600">
            Employee Attendance
          </h2>
          <p className="flex flex-wrap items-center gap-2" aria-live="polite">
            <span key={headline.value} className="animate-[rise_300ms_ease-out_both] font-display text-title-h5 text-text-strong-950">
              {headline.value}
            </span>
            <Badge>{headline.delta}</Badge>
            <span className="text-label-xs text-text-sub-600">{attendance.comparison}</span>
          </p>
        </div>
        <div className="flex gap-3">
          <Select size="2xs" options={attendance.periods} value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period" />
          <Select
            size="2xs"
            options={attendance.departments}
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            aria-label="Department"
          />
        </div>
      </div>

      <div
        ref={figureRef}
        role="img"
        tabIndex={0}
        aria-label={`Attendance chart, ${period}, ${department}. Use the left and right arrow keys to read each point.`}
        onPointerMove={pick}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        className="relative mt-4 h-48 w-full cursor-crosshair touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-base/40"
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
          <defs>
            <linearGradient id="attendance-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#9F338E" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#9F338E" stopOpacity="0" />
            </linearGradient>
          </defs>
          {yTicks.map((_, i) => (
            <line key={i} x1="0" x2="684" y1={8 + i * 40} y2={8 + i * 40} stroke="#F7F7F7" vectorEffect="non-scaling-stroke" />
          ))}
          {days.map((_, i) => {
            const x = 54 + i * 96;
            return <line key={i} x1={x} x2={x} y1="8" y2="168" stroke="#EBEBEB" vectorEffect="non-scaling-stroke" />;
          })}
          {/* keyed on the series so the line redraws when a filter changes */}
          <g key={variant} className="animate-[reveal_900ms_ease-out_both]">
            <path d={`${path}L${points[points.length - 1].x} 168L${points[0].x} 168Z`} fill="url(#attendance-fill)" />
            <path
              d={path}
              fill="none"
              stroke="#9F338E"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
          {/* hover guide */}
          <line
            x1={point.x}
            x2={point.x}
            y1="8"
            y2="168"
            stroke="#9F338E"
            strokeOpacity={active === null ? 0 : 0.35}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
            className="transition-[stroke-opacity] duration-200 ease-out"
          />
        </svg>

        <div aria-hidden className="absolute right-0 top-0 flex w-7 flex-col gap-6 text-label-xs text-text-soft-400">
          {yTicks.map((tick) => (
            <span key={tick} className="h-4 whitespace-nowrap">
              {tick}
            </span>
          ))}
        </div>

        {days.map((day, i) => (
          <span
            key={i}
            aria-hidden
            className="absolute top-44 -translate-x-1/2 text-center text-label-xs text-text-soft-400"
            style={{ left: pct(54 + i * 96) }}
          >
            {day}
          </span>
        ))}

        {/* the point and its tooltip glide to the hovered value */}
        <span
          aria-hidden
          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary-base shadow-regular-sm transition-[left,top] duration-200 ease-out"
          style={{ left: pct(point.x), top: point.y }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute flex w-[164px] max-w-full flex-col gap-1 rounded-10 bg-bg-white-0 px-3 py-2.5 shadow-custom-md ring-1 ring-inset ring-stroke-soft-200 transition-[left,top] duration-200 ease-out"
          style={{
            left: `clamp(0px, ${tipLeft ? `calc(${pct(point.x)} - 174px)` : `calc(${pct(point.x)} + 10px)`}, calc(100% - 164px))`,
            top: Math.min(H - 70, Math.max(0, point.y - 28)),
          }}
        >
          <span className="flex items-center gap-1 text-label-xs text-text-soft-400">
            <RiCalendarLine className="size-3.5" aria-hidden />
            {dayFor(point.x)} · {period}
          </span>
          <span className="flex items-baseline gap-1.5">
            <span className="text-label-lg text-text-strong-950">{fmt(value)}</span>
            {index > 0 && (
              <span className="text-label-xs text-text-sub-600">
                <span className={change >= 0 ? 'text-state-success' : 'text-state-error'}>{signed(change)}</span> vs prev
              </span>
            )}
          </span>
        </div>
      </div>
      {/* what the tooltip says, for screen readers */}
      <p className="sr-only" aria-live="polite">
        {active !== null && `${dayFor(point.x)}: ${fmt(value)}`}
      </p>
    </section>
  );
}
