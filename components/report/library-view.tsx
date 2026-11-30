'use client';

import { useMemo, useState } from 'react';
import { ReportSection } from '@/components/report/report-shell';
import { FigureTable, ReportViewer, type ViewerReport } from '@/components/report/report-viewer';
import { StatStrip, trendCaption } from '@/components/overview/stat-strip';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Menu } from '@/components/ui/menu';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { buttonClass } from '@/components/ui/button';
import { CATEGORIES, PERIODS, buildRows, libraryReports, reportStats, type LibraryReport, type Period } from '@/lib/data/report';
import { RiFilter3Fill } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Report / Library / Workforce Reporting Snapshot. Figures 24px under the
   tabs; the snapshot table with its period picker; the library list with
   search (⌘1). The file's snapshot repeats one department three times; it
   shows every department here, and the period picker redraws it. */
const SNAPSHOT_MEASURES = ['Gross pay', 'Net pay', 'Leave available · days', 'Leave liability'];

const CATEGORY_TONE: Record<string, string> = {
  Payroll: 'bg-[#F7E8F4] text-primary-darker',
  Leave: 'bg-[#E1F3FF] text-[#124B68]',
  Workforce: 'bg-[#E0FAEC] text-[#0B4627]',
};

export function LibraryView() {
  const [period, setPeriod] = useState<Period>('Year to date');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');
  const [open, setOpen] = useState<ViewerReport | null>(null);

  const snapshot = useMemo(() => buildRows('Dept', SNAPSHOT_MEASURES, 'Desc', period), [period]);

  const reports = useMemo(() => {
    const q = query.trim().toLowerCase();
    return libraryReports.filter(
      (r) => (category === 'All categories' || r.category === category) && (!q || `${r.name} ${r.category} ${r.description}`.toLowerCase().includes(q)),
    );
  }, [query, category]);

  const openReport = (r: LibraryReport) => setOpen({ id: r.id, reportId: r.id, name: r.name, description: r.description, groupBy: r.groupBy, measures: r.measures });

  const columns: Column<LibraryReport>[] = [
    {
      key: 'name',
      header: 'Report',
      width: 365,
      sort: (r) => r.name,
      render: (r) => (
        <span className="min-w-0">
          <span className="block truncate text-label-sm text-text-strong-950" title={r.name}>
            {r.name}
          </span>
          <span className="block truncate text-paragraph-xs text-text-soft-400">{r.description}</span>
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      width: 341,
      sort: (r) => r.category,
      render: (r) => <span className={cn('inline-flex h-6 items-center rounded-full px-2.5 text-label-xs', CATEGORY_TONE[r.category])}>{r.category}</span>,
    },
    { key: 'scope', header: 'Scope', width: 208, sort: (r) => r.scope, render: (r) => r.scope },
    { key: 'open', header: '', width: 178, render: (r) => <RowLink label={`Open ${r.name}`} onClick={() => openReport(r)}>Open</RowLink> },
  ];

  return (
    <>
      <StatStrip
        items={reportStats.map((s) => ({
          label: s.label,
          value: s.value,
          caption: (
            <>
              {'caption' in s && <span className="text-text-sub-600">{s.caption} </span>}
              {trendCaption(s.delta, s.comparison, s.trend)}
            </>
          ),
        }))}
      />

      <ReportSection
        title="Workforce reporting snapshot"
        className="mt-6"
        delay={120}
        action={<Select size="sm" options={PERIODS} value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Snapshot period" className="w-[150px]" />}
      >
        <div key={period}>
          <FigureTable groupBy="Dept" measures={SNAPSHOT_MEASURES} rows={snapshot} />
        </div>
      </ReportSection>

      <ReportSection
        title="Report library"
        className="mt-10"
        delay={220}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <Menu
              label={category === 'All categories' ? 'Filter by category' : `Category: ${category}`}
              menuClassName="min-w-[160px]"
              triggerClassName={buttonClass({ variant: 'neutral-stroke', size: 'sm', className: cn(category !== 'All categories' && 'text-text-strong-950 ring-primary-base/40') })}
              trigger={
                <>
                  <RiFilter3Fill />
                  <span className="px-1">{category === 'All categories' ? 'Filter' : category}</span>
                </>
              }
              items={['All categories', ...CATEGORIES].map((c) => ({ label: c, onSelect: () => setCategory(c) }))}
            />
            <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search reports..." aria-label="Search reports" className="w-[266px] max-w-full" />
          </div>
        }
      >
        <DataTable
          label="Report library"
          columns={columns}
          rows={reports}
          rowKey={(r) => r.id}
          onRowClick={openReport}
          empty="No reports match. Try another word, or build one in Custom reports."
          minWidth={720}
          pageSize={6}
        />
      </ReportSection>

      <ReportViewer report={open} onClose={() => setOpen(null)} />
    </>
  );
}
