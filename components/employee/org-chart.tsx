'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { RiAddLine, RiArrowDownSLine, RiDragMove2Line, RiFocus3Line, RiSubtractLine } from '@remixicon/react';
import { EmployeeStats } from '@/components/employee/employee-stats';
import { ViewSwitcher } from '@/components/employee/view-switcher';
import { Avatar } from '@/components/ui/avatar';
import { Select } from '@/components/ui/select';
import { departmentReports, employeeHref, orgChart, orgTags, type OrgPerson, type OrgTag } from '@/lib/data/employees';
import { cn } from '@/lib/cn';

/* Employee / Organization / Leadership Chart. Sizes are the file's: a
   249 × 92 head card, 216 × 79 department leads, 216 × 57 reports, a 28px
   See More, on a dotted canvas with a legend and zoom buttons. The file's
   type is drawn at chart scale (13.5px names, 7.6px IDs), kept here.

   It behaves like a design canvas:
   - press anywhere and drag to move the chart (a mouse wheel or trackpad scrolls it too)
   - Ctrl / ⌘ + scroll zooms around the pointer; − / + and the % button zoom too
   - the target button fits the chart back in the middle
   - press a person card and drag it onto another department to move them (Undo / Reset chart)
   - a click without dragging still opens the profile
   Moves live in this page only, like the rest of the sample data. */
const MAX_REPORTS = 3;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 2;
const STEP = 0.1;
const DRAG_START = 4; // px of movement before a press becomes a drag
const clampZoom = (z: number) => Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) * 100) / 100;

type Groups = Record<string, OrgPerson[]>;
type Move = { person: OrgPerson; from: OrgTag; to: OrgTag };
type View = { x: number; y: number; zoom: number };
type Gesture =
  | { kind: 'pan'; startX: number; startY: number; viewX: number; viewY: number; active: boolean }
  | { kind: 'card'; startX: number; startY: number; person: OrgPerson; from: OrgTag; active: boolean };

const initialGroups = (): Groups =>
  Object.fromEntries(orgChart.columns.map((c) => [c.tag, departmentReports(c.department, c.lead.id)]));

function IdChip({ id, large = false }: { id: string; large?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center bg-[#8C8C8C]/[.13] font-medium text-black',
        large ? 'h-6 rounded-[6.75px] px-2 text-[9.3px]' : 'h-[19px] rounded-[5.5px] px-[7px] text-[7.6px]',
      )}
    >
      {id}
    </span>
  );
}

function TagChip({ tag, large = false }: { tag: OrgTag; large?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full font-medium text-black',
        orgTags[tag].chip,
        large ? 'h-6 px-2 text-[9.3px]' : 'h-5 px-[7px] text-[8px]',
      )}
    >
      {tag}
    </span>
  );
}

function PersonText({ person, size }: { person: OrgPerson; size: 'lg' | 'md' | 'sm' }) {
  return (
    <span className={cn('flex min-w-0 flex-col', size === 'lg' ? 'gap-1' : 'gap-[5px]')}>
      <span className={cn('truncate font-bold text-[#292929]', size === 'lg' ? 'text-[13.5px] leading-4' : 'text-[11px] leading-[13px]')}>
        {person.name}
      </span>
      <span className={cn('truncate font-medium text-[#777777]', size === 'lg' ? 'text-[11.8px] leading-[14px]' : 'text-[10.1px] leading-3')}>
        {person.title}
      </span>
    </span>
  );
}

function ReportCard({ person, className }: { person: OrgPerson; className?: string }) {
  return (
    <span className={cn('relative flex h-[57px] w-[216px] items-center gap-2.5 rounded-[13.5px] bg-bg-white-0 px-3 ring-1 ring-inset ring-[#D0D0D0]', className)}>
      <Avatar name={person.name} size={32} className="size-[34px]" />
      <span className="min-w-0 flex-1 pr-12">
        <PersonText person={person} size="sm" />
      </span>
      <span className="absolute right-3 top-2">
        <IdChip id={person.id} />
      </span>
    </span>
  );
}

const cardHover = 'transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-custom-md';
const focusRing = 'outline-none focus-visible:ring-2 focus-visible:ring-primary-base/40';

const toolButton =
  'flex h-8 min-w-[35px] items-center justify-center rounded-[5px] bg-bg-white-0 px-2 text-[#141B34] ring-1 ring-inset ring-[#E0E0E0] transition duration-200 ease-out hover:bg-bg-weak-50 active:scale-95 disabled:text-text-disabled-300';

export function OrgChart() {
  const canvas = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const dragged = useRef(false); // swallows the click that ends a drag
  const [view, setView] = useState<View>({ x: 0, y: 24, zoom: 1 });
  const [animate, setAnimate] = useState(false); // ease only for button moves, not while dragging
  const [panning, setPanning] = useState(false);
  const [ghost, setGhost] = useState<{ person: OrgPerson; from: OrgTag; x: number; y: number } | null>(null);
  const [over, setOver] = useState<OrgTag | null>(null);
  const [department, setDepartment] = useState('Department');
  const [branch, setBranch] = useState('Branch');
  const [groups, setGroups] = useState<Groups>(initialGroups);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [hoverTag, setHoverTag] = useState<OrgTag | null>(null);
  const [lastMove, setLastMove] = useState<Move | null>(null);

  const columns = orgChart.columns.filter((c) => department === 'Department' || c.department === department);

  /* fit: largest zoom up to 100% that shows the whole width, centred */
  const fit = useCallback((smooth = true) => {
    const box = canvas.current;
    const chart = content.current;
    if (!box || !chart) return;
    const zoom = clampZoom(Math.min(1, (box.clientWidth - 48) / chart.offsetWidth));
    setAnimate(smooth);
    setView({ x: (box.clientWidth - chart.offsetWidth * zoom) / 2, y: 24, zoom });
  }, []);

  useEffect(() => {
    fit(false);
    const box = canvas.current;
    if (!box) return;
    const ro = new ResizeObserver(() => fit(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [fit]);

  useEffect(() => {
    requestAnimationFrame(() => fit(true));
  }, [department, fit]);

  /* zoom keeping the point under (cx, cy) still */
  const zoomAt = useCallback((next: number, cx?: number, cy?: number, smooth = false) => {
    const box = canvas.current;
    if (!box) return;
    setAnimate(smooth);
    setView((v) => {
      const zoom = clampZoom(next);
      const px = cx ?? box.clientWidth / 2;
      const py = cy ?? box.clientHeight / 2;
      const k = zoom / v.zoom;
      return { zoom, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
    });
  }, []);

  /* wheel: scroll pans, Ctrl / ⌘ (and trackpad pinch) zooms. Not passive, so the page itself doesn't scroll or zoom. */
  useEffect(() => {
    const box = canvas.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = box.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        setView((v) => {
          const zoom = clampZoom(v.zoom * Math.exp(-e.deltaY * 0.0025));
          const px = e.clientX - r.left;
          const py = e.clientY - r.top;
          const k = zoom / v.zoom;
          return { zoom, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
        });
      } else {
        setView((v) => ({ ...v, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX), y: v.y - (e.shiftKey ? 0 : e.deltaY) }));
      }
      setAnimate(false);
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, []);

  /* the Undo note clears itself */
  useEffect(() => {
    if (!lastMove) return;
    const t = setTimeout(() => setLastMove(null), 5000);
    return () => clearTimeout(t);
  }, [lastMove]);

  function moveTo(person: OrgPerson, from: OrgTag, to: OrgTag) {
    setGroups((g) => ({
      ...g,
      [from]: g[from].filter((p) => p.id !== person.id),
      [to]: [person, ...g[to]],
    }));
  }

  function undo() {
    if (!lastMove) return;
    moveTo(lastMove.person, lastMove.to, lastMove.from);
    setLastMove(null);
  }

  /* One pointer system for both gestures. Window listeners (not pointer
     capture) so a plain click still lands on the card's link. */
  function onPointerDown(e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, select, [data-no-pan]')) return;
    dragged.current = false;

    const card = target.closest<HTMLElement>('[data-person]');
    if (card) {
      const from = card.dataset.from as OrgTag;
      const person = (groups[from] ?? []).find((p) => p.id === card.dataset.person);
      if (person) gesture.current = { kind: 'card', startX: e.clientX, startY: e.clientY, person, from, active: false };
    } else {
      gesture.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, viewX: view.x, viewY: view.y, active: false };
    }

    const onMove = (ev: PointerEvent) => {
      const g = gesture.current;
      if (!g) return;
      const dx = ev.clientX - g.startX;
      const dy = ev.clientY - g.startY;
      if (!g.active) {
        if (Math.hypot(dx, dy) < DRAG_START) return;
        g.active = true;
        dragged.current = true;
        document.body.style.userSelect = 'none';
        if (g.kind === 'pan') setPanning(true);
      }
      if (g.kind === 'pan') {
        setAnimate(false);
        setView((v) => ({ ...v, x: g.viewX + dx, y: g.viewY + dy }));
      } else {
        setGhost({ person: g.person, from: g.from, x: ev.clientX, y: ev.clientY });
        const col = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-column]');
        const tag = (col?.dataset.column as OrgTag | undefined) ?? null;
        setOver(tag && tag !== g.from ? tag : null);
      }
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      const g = gesture.current;
      gesture.current = null;
      setPanning(false);
      if (g?.kind === 'card' && g.active) {
        const col = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-column]');
        const to = col?.dataset.column as OrgTag | undefined;
        if (to && to !== g.from) {
          moveTo(g.person, g.from, to);
          setLastMove({ person: g.person, from: g.from, to });
        }
        setGhost(null);
        setOver(null);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  /* a drag ends with a click; don't let it open a profile */
  function onClickCapture(e: ReactMouseEvent) {
    if (!dragged.current) return;
    e.preventDefault();
    e.stopPropagation();
    dragged.current = false;
  }

  /* arrow keys move the chart when it has focus */
  function onKeyDown(e: ReactKeyboardEvent) {
    const d = e.shiftKey ? 120 : 40;
    const step: Record<string, [number, number]> = { ArrowLeft: [d, 0], ArrowRight: [-d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] };
    if (e.target !== e.currentTarget) return;
    if (step[e.key]) {
      e.preventDefault();
      setAnimate(true);
      setView((v) => ({ ...v, x: v.x + step[e.key][0], y: v.y + step[e.key][1] }));
    } else if (e.key === '+' || e.key === '=') zoomAt(view.zoom + STEP, undefined, undefined, true);
    else if (e.key === '-') zoomAt(view.zoom - STEP, undefined, undefined, true);
    else if (e.key === '0') fit();
  }

  const moved = JSON.stringify(groups) !== JSON.stringify(initialGroups());
  const holding = ghost !== null;

  return (
    <div className="px-4 pb-8 sm:px-8">
      <EmployeeStats />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <ViewSwitcher />
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {moved && (
            <button
              type="button"
              onClick={() => setGroups(initialGroups())}
              className="animate-[rise_250ms_ease-out_both] text-label-xs text-text-sub-600 underline-offset-2 hover:text-text-strong-950 hover:underline"
            >
              Reset chart
            </button>
          )}
          <Select
            size="sm"
            options={['Branch', ...orgChart.branches]}
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            aria-label="Branch"
            className="w-[160px]"
          />
          <Select
            size="sm"
            options={['Department', ...orgChart.columns.map((c) => c.department)]}
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            aria-label="Department"
            className="w-[200px]"
          />
        </div>
      </div>

      <section
        ref={canvas}
        tabIndex={0}
        aria-label="Organization chart. Drag to move around, arrow keys to move, plus and minus to zoom, 0 to fit."
        onPointerDown={onPointerDown}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        onKeyDown={onKeyDown}
        className={cn(
          'relative mt-5 h-[clamp(480px,70vh,760px)] touch-none select-none overflow-hidden rounded-xl bg-[radial-gradient(#DCDCDC_1px,transparent_1px)] outline-none focus-visible:ring-2 focus-visible:ring-primary-base/30',
          panning || holding ? 'cursor-grabbing' : 'cursor-grab',
        )}
        style={{
          backgroundSize: `${14 * view.zoom}px ${14 * view.zoom}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
      >
        <div
          ref={content}
          className={cn('absolute left-0 top-0 flex w-max origin-top-left flex-col items-center px-6 pb-24', animate && 'transition-transform duration-300 ease-out')}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
        >
          {/* head of officers */}
          <Link
            href={employeeHref(orgChart.head.id)}
            draggable={false}
            className={cn(
              'relative flex h-[92px] w-[249px] animate-[rise_400ms_ease-out_both] items-center gap-3 rounded-2xl bg-bg-white-0 px-[9px] shadow-regular-sm ring-1 ring-inset ring-stroke-soft-200',
              cardHover,
              focusRing,
            )}
          >
            <Avatar name={orgChart.head.name} size={48} className="size-[57px] text-label-md" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="flex items-start justify-between gap-2">
                <PersonText person={orgChart.head} size="lg" />
                <TagChip tag={orgChart.head.tag} large />
              </span>
              <IdChip id={orgChart.head.id} large />
            </span>
          </Link>

          {/* connectors: a stem, a bar across the column centres, a drop to each lead */}
          <span aria-hidden className="h-[29px] w-px origin-top animate-[grow-y_300ms_ease-out_both] bg-[#AEAEAE]" />
          <div className="flex gap-9">
            {columns.map((col, i) => {
              const reports = groups[col.tag] ?? [];
              const open = expanded[col.tag];
              const shown = open ? reports : reports.slice(0, MAX_REPORTS);
              const target = ghost !== null && ghost.from !== col.tag;
              const lit = hoverTag === col.tag || over === col.tag;
              return (
                <div
                  key={col.tag}
                  data-column={col.tag}
                  onMouseEnter={() => setHoverTag(col.tag)}
                  onMouseLeave={() => setHoverTag(null)}
                  className="relative flex w-[216px] animate-[rise_450ms_ease-out_both] flex-col items-center"
                  style={{ animationDelay: `${120 + i * 70}ms` }}
                >
                  {columns.length > 1 && (
                    <span
                      aria-hidden
                      className={cn(
                        'absolute top-0 h-px transition-colors duration-200',
                        lit ? 'bg-primary-base' : 'bg-[#AEAEAE]',
                        i === 0 ? 'left-1/2 right-[-18px]' : i === columns.length - 1 ? 'left-[-18px] right-1/2' : 'left-[-18px] right-[-18px]',
                      )}
                    />
                  )}
                  <span aria-hidden className={cn('h-[29px] w-px transition-colors duration-200', lit ? 'bg-primary-base' : 'bg-[#AEAEAE]')} />

                  <Link
                    href={employeeHref(col.lead.id)}
                    draggable={false}
                    className={cn(
                      'relative flex h-[79px] w-full items-center gap-[11px] rounded-[13.5px] bg-bg-white-0 px-[11px] shadow-regular-sm ring-1 ring-inset',
                      lit ? 'ring-primary-base/50' : 'ring-stroke-soft-200',
                      cardHover,
                      focusRing,
                    )}
                  >
                    <Avatar name={col.lead.name} size={48} />
                    <span className="flex min-w-0 flex-1 flex-col gap-2 pr-10">
                      <PersonText person={col.lead} size="md" />
                      <IdChip id={col.lead.id} />
                    </span>
                    <span className="absolute right-3 top-[11px]">
                      <TagChip tag={col.tag} />
                    </span>
                  </Link>

                  {/* the reports list lights up while a card is held over its column */}
                  <ul
                    className={cn(
                      'mt-[21px] flex w-full flex-col gap-[13px] rounded-[16px] outline-offset-4 transition duration-200 ease-out',
                      target && 'outline-dashed outline-1 outline-[#BFBFBF]',
                      over === col.tag && 'bg-primary-base/[.06] outline-primary-base',
                    )}
                  >
                    {over === col.tag && ghost && (
                      <li aria-hidden className="h-[57px] animate-[rise_200ms_ease-out_both] rounded-[13.5px] border border-dashed border-primary-base/60 bg-primary-base/[.04]" />
                    )}
                    {shown.map((p, j) => (
                      <li
                        key={p.id}
                        className="animate-[rise_300ms_ease-out_both]"
                        style={{ animationDelay: `${Math.min(j, 6) * 40}ms` }}
                      >
                        <Link
                          href={employeeHref(p.id)}
                          draggable={false}
                          data-person={p.id}
                          data-from={col.tag}
                          title="Drag to another department, or click to open"
                          className={cn(
                            'group relative block rounded-[13.5px]',
                            cardHover,
                            focusRing,
                            ghost?.person.id === p.id && 'scale-95 opacity-30',
                          )}
                        >
                          <ReportCard person={p} />
                          <RiDragMove2Line
                            aria-hidden
                            className="absolute bottom-2 right-3 size-3.5 text-text-soft-400 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                          />
                        </Link>
                      </li>
                    ))}
                    {reports.length === 0 && over !== col.tag && (
                      <li className="flex h-[57px] items-center justify-center rounded-[13.5px] border border-dashed border-[#D0D0D0] bg-bg-white-0 text-[10px] font-medium text-[#777777]">
                        {target ? 'Drop here' : 'No one else listed yet'}
                      </li>
                    )}
                  </ul>

                  {reports.length > MAX_REPORTS ? (
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setExpanded((x) => ({ ...x, [col.tag]: !open }))}
                      className={cn(
                        'mt-[15px] flex h-7 w-full items-center justify-center gap-1 rounded-[13.5px] bg-bg-white-0 text-[11px] font-medium text-[#292929] ring-1 ring-inset ring-[#BFBFBF] transition duration-200 ease-out hover:bg-bg-weak-50',
                        focusRing,
                      )}
                    >
                      {open ? 'See Less' : `See More (${reports.length - MAX_REPORTS})`}
                      <RiArrowDownSLine aria-hidden className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} />
                    </button>
                  ) : (
                    <Link
                      href={`/employee?department=${encodeURIComponent(col.department)}`}
                      draggable={false}
                      className={cn(
                        'mt-[15px] flex h-7 w-full items-center justify-center rounded-[13.5px] bg-bg-white-0 text-[11px] font-medium text-[#292929] ring-1 ring-inset ring-[#BFBFBF] transition duration-200 ease-out hover:bg-bg-weak-50',
                        focusRing,
                      )}
                    >
                      See More
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* the card being carried follows the pointer */}
        {ghost && (
          <div
            aria-hidden
            className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2"
            style={{ left: ghost.x, top: ghost.y }}
          >
            <ReportCard person={ghost.person} className="rotate-2 scale-105 shadow-custom-md ring-primary-base/50" />
          </div>
        )}

        {/* legend, moved note and zoom stay put while the chart moves */}
        <div data-no-pan className="absolute inset-x-0 bottom-0 flex cursor-default flex-wrap items-end justify-between gap-2 p-2">
          <ul className="flex flex-wrap items-center gap-5 rounded-lg bg-bg-white-0/80 px-2 py-1 backdrop-blur-sm">
            {(Object.keys(orgTags) as OrgTag[]).map((tag) => (
              <li
                key={tag}
                onMouseEnter={() => setHoverTag(tag)}
                onMouseLeave={() => setHoverTag(null)}
                className={cn(
                  'flex items-center gap-1.5 text-[11.8px] font-medium leading-[14px] text-[#181818] transition-opacity duration-200',
                  hoverTag && hoverTag !== tag && 'opacity-40',
                )}
              >
                <span aria-hidden className={cn('size-4 rounded-full', orgTags[tag].dot)} />
                {tag}
              </li>
            ))}
          </ul>

          <div role="status" aria-live="polite">
            {lastMove && (
              <div className="flex animate-[rise_250ms_ease-out_both] items-center gap-3 rounded-lg bg-[#181818] px-3 py-2 text-label-xs text-text-white-0 shadow-custom-md">
                {lastMove.person.name} moved to {lastMove.to}
                <button type="button" onClick={undo} className="font-semibold text-[#E9B7E0] hover:underline">
                  Undo
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button type="button" aria-label="Fit chart" title="Fit chart (0)" onClick={() => fit()} className={toolButton}>
              <RiFocus3Line className="size-[18px]" />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              disabled={view.zoom <= MIN_ZOOM}
              onClick={() => zoomAt(view.zoom - STEP, undefined, undefined, true)}
              className={toolButton}
            >
              <RiSubtractLine className="size-5" />
            </button>
            <button
              type="button"
              title="Back to 100%"
              onClick={() => zoomAt(1, undefined, undefined, true)}
              className={cn(toolButton, 'w-14 text-[11px] font-medium tabular-nums')}
            >
              {Math.round(view.zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={view.zoom >= MAX_ZOOM}
              onClick={() => zoomAt(view.zoom + STEP, undefined, undefined, true)}
              className={toolButton}
            >
              <RiAddLine className="size-5" />
            </button>
          </div>
        </div>
      </section>

      <p className="mt-2 text-paragraph-xs text-text-soft-400">
        Drag to move around · Ctrl / ⌘ + scroll to zoom · Drag a person onto another department to move them
      </p>
    </div>
  );
}
