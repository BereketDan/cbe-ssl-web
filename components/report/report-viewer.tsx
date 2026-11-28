'use client';

import { useMemo, useState } from 'react';
import { RiDownload2Line, RiExpandUpDownFill } from '@remixicon/react';
import { downloadReport, useReports } from '@/components/report/report-shell';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { Select } from '@/components/ui/select';
import { FORMATS, GROUP_BYS, PERIODS, buildRows, fmt, type ExportFormat, type GroupBy, type Period, type ReportRow } from '@/lib/data/report';
import { cn } from '@/lib/cn';

const GROUP_HEADER: Record<GroupBy, string> = { Dept: 'Department', Branch: 'Branch', 'Employment type': 'Employment type' };

/* The figure table the Report screens share: grey 36px header with sort
   buttons, 46px rows, figures right-aligned in tabular digits, a total row.
   Clicking a header sorts by it; clicking again flips it. Hovering a row
   highlights it and shows each figure's share of the column. */
export function FigureTable({
  groupBy,
  measures,
  rows,
  limit,
  totals = true,
  className,
}: {
  groupBy: GroupBy;
  measures: string[];
  rows: ReportRow[];
  limit?: number;
  totals?: boolean;
  className?: string;
}) {
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null); // col -1 = group, 0 = employees, 1.. = measures
  const [hover, setHover] = useState<number | null>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const key = (r: ReportRow) => (sort.col === -1 ? r.group : sort.col === 0 ? r.employees : r.values[sort.col - 1]);
    return [...rows].sort((a, b) => {
      const x = key(a);
      const y = key(b);
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.dir;
    });
  }, [rows, sort]);

  const shown = limit ? sorted.slice(0, limit) : sorted;
  const sums = [rows.reduce((s, r) => s + r.employees, 0), ...measures.map((_, i) => rows.reduce((s, r) => s + r.values[i], 0))];
  const headers = [GROUP_HEADER[groupBy], 'Employees', ...measures];
  const template = { gridTemplateColumns: `minmax(140px,1.4fr) repeat(${headers.length - 1}, minmax(100px,1fr))` };

  function toggle(col: number) {
    setSort((s) => (s?.col === col ? { col, dir: s.dir === 1 ? -1 : 1 } : { col, dir: col === -1 ? 1 : -1 }));
  }

  return (
    <div className={cn('overflow-x-auto', className)}>
      <div role="table" aria-label={`${headers.slice(1).join(', ')} by ${GROUP_HEADER[groupBy].toLowerCase()}`} className="min-w-[560px]">
        <div role="row" className="grid h-9 rounded-lg bg-bg-weak-50" style={template}>
          {headers.map((h, i) => {
            const col = i - 1;
            return (
              <div key={h + i} role="columnheader" aria-sort={sort?.col === col ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined} className={cn('flex min-w-0 items-center px-3', i > 0 && 'justify-end')}>
                <button
                  type="button"
                  onClick={() => toggle(col)}
                  className="flex min-w-0 items-center gap-0.5 rounded text-paragraph-sm text-text-sub-600 outline-none transition duration-200 ease-out hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40"
                >
                  <span className="truncate">{h}</span>
                  <RiExpandUpDownFill aria-hidden className={cn('size-5 shrink-0', sort?.col === col ? 'text-text-sub-600' : 'text-text-soft-400')} />
                </button>
              </div>
            );
          })}
        </div>

        <div role="rowgroup" className="mt-1">
          {shown.map((r, i) => (
            <div
              key={r.group}
              role="row"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              className="grid h-[46px] animate-[rise_250ms_ease-out_both] items-center rounded-xl border-b border-stroke-soft-200 transition-colors duration-200 last:border-b-0 hover:bg-bg-weak-50"
              style={{ ...template, animationDelay: `${i * 30}ms` }}
            >
              <div role="cell" className="truncate px-3 text-label-sm text-text-strong-950">
                {r.group}
              </div>
              {[r.employees, ...r.values].map((v, j) => (
                <div key={j} role="cell" className="relative px-3 text-right text-paragraph-sm tabular-nums text-text-sub-600">
                  {fmt(v)}
                  <span
                    aria-hidden
                    className={cn(
                      'absolute bottom-1.5 right-3 h-0.5 origin-right rounded-full bg-primary-base/60 transition-transform duration-300 ease-out',
                      hover === i ? 'scale-x-100' : 'scale-x-0',
                    )}
                    style={{ width: `${Math.max(6, (v / (sums[j] || 1)) * 100)}%`, maxWidth: 'calc(100% - 24px)' }}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>

        {totals && rows.length > 1 && (
          <div role="row" className="mt-1 grid h-10 items-center rounded-lg bg-bg-weak-50" style={template}>
            <div role="cell" className="px-3 text-label-sm text-text-strong-950">
              Total
            </div>
            {sums.map((s, j) => (
              <div key={j} role="cell" className="px-3 text-right text-label-sm tabular-nums text-text-strong-950">
                {fmt(s)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export type ViewerReport = { id: string; reportId: string; name: string; description?: string; groupBy: GroupBy; measures: string[]; order?: 'Desc' | 'Asc' };

/* Opens a report: period and grouping can change, the table redraws, and
   Export downloads it and records it in Export history. */
export function ReportViewer({ report, onClose }: { report: ViewerReport | null; onClose: () => void }) {
  const { addExport, toast } = useReports();
  const [period, setPeriod] = useState<Period>('Year to date');
  const [groupBy, setGroupBy] = useState<GroupBy | null>(null);
  const [format, setFormat] = useState<ExportFormat>('Excel XML');

  const group = groupBy ?? report?.groupBy ?? 'Dept';
  const rows = useMemo(() => (report ? buildRows(group, report.measures, report.order ?? 'Desc', period) : []), [report, group, period]);

  function close() {
    setGroupBy(null);
    setPeriod('Year to date');
    onClose();
  }

  function exportIt() {
    if (!report) return;
    const header = [GROUP_HEADER[group], 'Employees', ...report.measures];
    downloadReport(report.name, format, header, rows.map((r) => [r.group, r.employees, ...r.values]));
    const scope = `${period === 'Year to date' ? 'YTD' : period === 'This quarter' ? 'Q4' : '2026-11'} · All`;
    addExport({ name: report.name, reportId: report.reportId, scope, rows: rows.length, format });
    toast(`${report.name} exported · ${rows.length} rows · ${format}`);
  }

  return (
    <Drawer
      open={!!report}
      onClose={close}
      title={report?.name ?? ''}
      subtitle={report?.description ?? 'Amounts in SSP. Current branch and department filters apply.'}
      className="w-[760px]"
      footer={
        <>
          <Select size="md" options={FORMATS} value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)} aria-label="Export format" className="!flex-none w-[140px]" />
          <Button onClick={exportIt}>
            <RiDownload2Line />
            Export report
          </Button>
        </>
      }
    >
      <DrawerSection label="Scope" />
      <div className="flex flex-wrap gap-3 p-5">
        <label className="flex flex-col gap-1 text-label-sm text-text-strong-950">
          Period
          <Select options={PERIODS} value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="w-[180px]" />
        </label>
        <label className="flex flex-col gap-1 text-label-sm text-text-strong-950">
          Group by
          <Select options={GROUP_BYS} value={group} onChange={(e) => setGroupBy(e.target.value as GroupBy)} className="w-[180px]" />
        </label>
      </div>
      <DrawerSection label={`${rows.length} rows · SSP`} />
      <div className="p-5" key={`${group}-${period}`}>
        {report && <FigureTable groupBy={group} measures={report.measures} rows={rows} />}
      </div>
    </Drawer>
  );
}
