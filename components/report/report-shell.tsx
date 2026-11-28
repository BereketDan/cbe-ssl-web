'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { RiAddLine, RiFileChartLine, RiNotification3Line, RiSearch2Line } from '@remixicon/react';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import {
  exportHistory,
  savedDefinitions,
  schedules as initialSchedules,
  type ExportFormat,
  type ExportRecord,
  type ReportDefinition,
  type Schedule,
} from '@/lib/data/report';
import { cn } from '@/lib/cn';
import { escapeHtml, safeFileName, saveBlob, toCsv } from '@/lib/download';

/* Shared state for the Report tabs, so a report saved in Custom reports,
   a schedule run, or a download shows up on the other tabs straight away.
   Sample data only; it resets on reload. */
type NewExport = { name: string; reportId: string; scope: string; rows: number; format: ExportFormat; by?: string; status?: ExportRecord['status'] };

type ReportContext = {
  definitions: ReportDefinition[];
  saveDefinition: (d: Omit<ReportDefinition, 'id'> & { id?: string }) => string;
  schedules: Schedule[];
  saveSchedule: (s: Omit<Schedule, 'id' | 'status' | 'lastResult'> & { id?: string }) => string;
  updateSchedule: (id: string, patch: Partial<Schedule>) => void;
  removeSchedule: (id: string) => void;
  exports: ExportRecord[];
  addExport: (e: NewExport) => ExportRecord;
  toast: (message: string) => void;
};

const Ctx = createContext<ReportContext | null>(null);

export function useReports() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useReports must be used inside the Report layout');
  return ctx;
}

/* Tab Menu Horizontal [1.1]: 48px, 24px apart, 2px purple line under the current tab */
const TABS = [
  { label: 'Report library', href: '/report' },
  { label: 'Custom reports', href: '/report/custom' },
  { label: 'Schedules', href: '/report/schedules' },
  { label: 'Export history', href: '/report/exports' },
];

function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  return (
    <div
      role="status"
      onAnimationEnd={onDone}
      className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-[toast_3s_ease-out_both] rounded-10 bg-text-strong-950 px-4 py-2.5 text-label-sm text-text-white-0 shadow-custom-md"
    >
      {message}
    </div>
  );
}

const nextId = (prefix: string, ids: string[]) => `${prefix}-${Math.max(0, ...ids.map((i) => Number(i.split('-')[1]) || 0)) + 1}`;

export function ReportShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [definitions, setDefinitions] = useState(savedDefinitions);
  const [schedules, setSchedules] = useState(initialSchedules);
  const [exports, setExports] = useState(exportHistory);
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);

  /* "N" anywhere on a Report tab (outside a field) starts a new report */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey || t.closest('input, textarea, select, [contenteditable]')) return;
      router.push('/report/custom?new=1');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  const toast = useCallback((text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 })), []);

  const saveDefinition = useCallback<ReportContext['saveDefinition']>(
    (d) => {
      const id = d.id ?? nextId('DEF', definitions.map((x) => x.id));
      setDefinitions((list) => (list.some((x) => x.id === id) ? list.map((x) => (x.id === id ? { ...d, id } : x)) : [{ ...d, id }, ...list]));
      return id;
    },
    [definitions],
  );

  const saveSchedule = useCallback<ReportContext['saveSchedule']>(
    (s) => {
      const id = s.id ?? nextId('SCH', schedules.map((x) => x.id));
      setSchedules((list) =>
        list.some((x) => x.id === id)
          ? list.map((x) => (x.id === id ? { ...x, ...s, id } : x))
          : [{ ...s, id, status: 'Active', lastResult: 'Not run' }, ...list],
      );
      return id;
    },
    [schedules],
  );

  const updateSchedule = useCallback((id: string, patch: Partial<Schedule>) => {
    setSchedules((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }, []);

  const removeSchedule = useCallback((id: string) => setSchedules((list) => list.filter((x) => x.id !== id)), []);

  const addExport = useCallback<ReportContext['addExport']>(
    (e) => {
      const now = new Date();
      const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
      const record: ExportRecord = { id: nextId('EXP', exports.map((x) => x.id)), by: 'Dawit Getachew', status: 'Completed', at: local, ...e };
      setExports((list) => [record, ...list]);
      return record;
    },
    [exports],
  );

  const value = useMemo(
    () => ({ definitions, saveDefinition, schedules, saveSchedule, updateSchedule, removeSchedule, exports, addExport, toast }),
    [definitions, saveDefinition, schedules, saveSchedule, updateSchedule, removeSchedule, exports, addExport, toast],
  );

  return (
    <Ctx.Provider value={value}>
      <PageHeader
        icon={<RiFileChartLine />}
        title="Report"
        description="Organization-wide reporting with traceable records and controlled distribution."
        actions={
          <>
            <TopbarButton label="Search">
              <RiSearch2Line />
            </TopbarButton>
            <TopbarButton label="Notifications">
              <RiNotification3Line />
            </TopbarButton>
            <Button onClick={() => router.push('/report/custom?new=1')} title="Create Report (N)">
              <RiAddLine />
              Create Report
            </Button>
          </>
        }
      />
      <div className="px-4 pb-10 sm:px-8">
        <nav aria-label="Report sections" className="flex h-12 items-stretch gap-6 overflow-x-auto border-y border-stroke-soft-200">
          {TABS.map((t) => {
            const active = t.href === '/report' ? pathname === t.href : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex shrink-0 items-center text-label-sm outline-none transition duration-200 ease-out focus-visible:text-text-strong-950',
                  active ? 'text-text-strong-950' : 'text-text-sub-600 hover:text-text-strong-950',
                )}
              >
                {t.label}
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-x-0 -bottom-px h-0.5 origin-center bg-primary-base transition-transform duration-300 ease-out',
                    active ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </Link>
            );
          })}
        </nav>
        {children}
      </div>
      {message && <Toast key={message.n} message={message.text} onDone={() => setMessage(null)} />}
    </Ctx.Provider>
  );
}

/* the 16px section title row with an optional control on the right */
export function ReportSection({ title, action, children, className, delay = 0 }: { title: string; action?: ReactNode; children: ReactNode; className?: string; delay?: number }) {
  return (
    <section className={cn('animate-[rise_450ms_ease-out_both]', className)} style={{ animationDelay: `${delay}ms` }}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h2 className="text-label-md text-text-strong-950">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/* downloads rows as a file. CSV for CSV; Excel opens the same CSV; PDF
   gets a printable HTML page until a real PDF service exists. Every value
   is escaped (HTML) or made formula-safe (CSV); see lib/download. */
export function downloadReport(name: string, format: ExportFormat, header: string[], rows: (string | number)[][]) {
  if (format === 'PDF') {
    const cell = escapeHtml;
    const html = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>${cell(name)}</title><style>body{font:13px system-ui;margin:32px}h1{font-size:18px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #e5e5e5;padding:8px;text-align:left}th{background:#f7f7f7}</style><h1>${cell(name)}</h1><p>Commercial Bank of Ethiopia · South Sudan · generated ${cell(new Date().toLocaleString())}</p><table><tr>${header.map((h) => `<th>${cell(h)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((v) => `<td>${cell(v)}</td>`).join('')}</tr>`).join('')}</table><script>print()</script>`;
    saveBlob(new Blob([html], { type: 'text/html' }), safeFileName(name, 'html'));
    return;
  }
  saveBlob(new Blob([toCsv(header, rows)], { type: 'text/csv;charset=utf-8' }), safeFileName(name, 'csv'));
}
