'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { RiBarChartBoxLine, RiDeleteBin6Line, RiEyeLine, RiSave3Line } from '@remixicon/react';
import { ReportSection, useReports } from '@/components/report/report-shell';
import { FigureTable, ReportViewer, type ViewerReport } from '@/components/report/report-viewer';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { FieldSelect } from '@/components/ui/field-select';
import { Input } from '@/components/ui/input';
import { CATEGORIES, GROUP_BYS, MEASURES, buildRows, type GroupBy, type ReportCategory, type ReportDefinition } from '@/lib/data/report';
import { cn } from '@/lib/cn';

/* Report / Custom Reports / Builder before Preview and Department Preview
   Results. The builder card is ~300px on the left (it stacks on top under
   1024px); Live preview and Saved definitions fill the rest. The preview
   updates as you tick measures once it has been run; Save adds (or
   updates) a saved definition; Open on a saved one loads it back. The file
   labels the measures list "Group by" a second time; it reads "Measures". */
const PREVIEW_ROWS = 8;

type Draft = { id?: string; name: string; category: ReportCategory; groupBy: GroupBy; measures: string[]; order: 'Desc' | 'Asc' };

const blank: Draft = { name: '', category: 'Payroll', groupBy: 'Dept', measures: ['Gross pay', 'Deductions', 'Net pay'], order: 'Desc' };
const example: Draft = { name: 'Department leave position', category: 'Payroll', groupBy: 'Dept', measures: ['Gross pay', 'Deductions', 'Net pay'], order: 'Desc' };

export function CustomReportsView() {
  const params = useSearchParams();
  const router = useRouter();
  const { definitions, saveDefinition, toast } = useReports();
  const [draft, setDraft] = useState<Draft>(example);
  const [previewed, setPreviewed] = useState(false);
  const [running, setRunning] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; measures?: string }>({});
  const [full, setFull] = useState<ViewerReport | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  /* Create Report (header button or N) lands here with ?new=1: start blank */
  useEffect(() => {
    if (params.get('new') !== '1') return;
    setDraft(blank);
    setPreviewed(false);
    setErrors({});
    router.replace('/report/custom', { scroll: false });
    requestAnimationFrame(() => nameRef.current?.focus());
  }, [params, router]);

  const options = MEASURES[draft.category].map((m) => m.label).filter((l, i, a) => a.indexOf(l) === i);
  const rows = useMemo(() => buildRows(draft.groupBy, draft.measures, draft.order), [draft.groupBy, draft.measures, draft.order]);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => {
      const next = { ...d, [key]: value };
      /* a new subject keeps the measures it shares, or falls back to its first two */
      if (key === 'category') {
        const allowed = MEASURES[value as unknown as ReportCategory].map((m) => m.label);
        const kept = d.measures.filter((m) => allowed.includes(m));
        next.measures = kept.length ? kept : allowed.slice(0, 2);
      }
      return next;
    });
    if (key === 'name') setErrors((e) => ({ ...e, name: undefined }));
  }

  function toggleMeasure(label: string) {
    setDraft((d) => {
      const has = d.measures.includes(label);
      /* keep the subject's order, so columns don't jump around */
      const next = has ? d.measures.filter((m) => m !== label) : options.filter((o) => o === label || d.measures.includes(o));
      return { ...d, measures: next };
    });
    setErrors((e) => ({ ...e, measures: undefined }));
  }

  function validate(needName: boolean) {
    const next: typeof errors = {};
    if (needName && !draft.name.trim()) next.name = 'Give the report a name to save it.';
    if (!draft.measures.length) next.measures = 'Tick at least one measure.';
    setErrors(next);
    return !Object.keys(next).length;
  }

  function preview(e?: FormEvent) {
    e?.preventDefault();
    if (!validate(false)) return;
    setRunning(true);
    setPreviewed(true);
    setTimeout(() => setRunning(false), 450);
  }

  function save() {
    if (!validate(true)) return;
    const id = saveDefinition({ ...draft, name: draft.name.trim() });
    setDraft((d) => ({ ...d, id }));
    toast(draft.id ? `“${draft.name.trim()}” updated` : `“${draft.name.trim()}” saved to your definitions`);
  }

  function load(def: ReportDefinition) {
    setDraft({ id: def.id, name: def.name, category: def.category, groupBy: def.groupBy, measures: def.measures, order: def.order });
    setErrors({});
    setPreviewed(true);
    setRunning(true);
    setTimeout(() => setRunning(false), 450);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const defColumns: Column<ReportDefinition>[] = [
    {
      key: 'name',
      header: 'Name',
      width: 240,
      sort: (d) => d.name,
      render: (d) => (
        <span className={cn('truncate text-label-sm', draft.id === d.id ? 'text-primary-base' : 'text-text-strong-950')} title={d.name}>
          {d.name}
        </span>
      ),
    },
    { key: 'category', header: 'Category', width: 216, sort: (d) => d.category, render: (d) => d.category },
    { key: 'subject', header: 'Subject', width: 171, sort: (d) => d.groupBy, render: (d) => `${d.groupBy} · ${d.measures.length} measure${d.measures.length === 1 ? '' : 's'}` },
    { key: 'open', header: '', width: 80, align: 'end', render: (d) => <RowLink label={`Open ${d.name}`} onClick={() => load(d)}>Open</RowLink> },
  ];

  return (
    <div className="mt-7 flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* Build a report */}
      <form
        onSubmit={preview}
        noValidate
        className="w-full shrink-0 animate-[rise_400ms_ease-out_both] rounded-2xl bg-bg-white-0 p-5 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 lg:sticky lg:top-6 lg:w-[296px]"
      >
        <h2 className="text-label-md text-text-strong-950">Build a report</h2>
        <div className="mt-5 flex flex-col gap-4">
          <Input
            ref={nameRef}
            label="Report name"
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Department leave position"
            invalid={!!errors.name}
            hint={errors.name}
          />
          <FieldSelect label="Subject" placeholder="Choose a subject" options={CATEGORIES} value={draft.category} onChange={(e) => set('category', e.target.value as ReportCategory)} />
          <FieldSelect label="Group by" placeholder="Choose a grouping" options={GROUP_BYS} value={draft.groupBy} onChange={(e) => set('groupBy', e.target.value as GroupBy)} />
          <fieldset>
            <legend className="text-label-sm text-text-strong-950">Measures</legend>
            <div className="mt-2 flex flex-col gap-2" key={draft.category}>
              {options.map((m, i) => (
                <div key={m} className="animate-[rise_250ms_ease-out_both]" style={{ animationDelay: `${i * 25}ms` }}>
                  <Checkbox label={m} checked={draft.measures.includes(m)} onChange={() => toggleMeasure(m)} />
                </div>
              ))}
            </div>
            {errors.measures && <p className="mt-2 text-paragraph-xs text-state-error">{errors.measures}</p>}
          </fieldset>
          <FieldSelect label="Order by first measure" placeholder="Order" options={['Desc', 'Asc']} value={draft.order} onChange={(e) => set('order', e.target.value as 'Desc' | 'Asc')} />
        </div>
        <div className="mt-6 grid grid-cols-[auto_1fr] gap-3">
          <Button variant="neutral-stroke" onClick={save}>
            <RiSave3Line />
            {draft.id ? 'Update' : 'Save'}
          </Button>
          <Button type="submit">
            <RiEyeLine />
            Preview report
          </Button>
        </div>
      </form>

      <div className="flex min-w-0 flex-1 flex-col gap-10">
        <ReportSection title="Live preview" delay={80}>
          {!previewed ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-stroke-sub-300 px-6 py-16 text-center">
              <RiBarChartBoxLine aria-hidden className="size-8 animate-[rise_500ms_ease-out_both] text-text-soft-400" />
              <p className="max-w-[340px] text-paragraph-sm text-text-sub-600">Choose your measures and preview. Current branch and department filters apply.</p>
            </div>
          ) : running ? (
            <div aria-busy className="flex flex-col gap-2">
              <div className="h-4 w-64 animate-pulse rounded bg-bg-weak-50" />
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="h-[46px] animate-pulse rounded-xl bg-bg-weak-50" style={{ animationDelay: `${i * 80}ms` }} />
              ))}
            </div>
          ) : (
            <div className="animate-[rise_300ms_ease-out_both]">
              <p className="mb-3 text-paragraph-sm text-text-sub-600" aria-live="polite">
                {rows.length} rows · preview shows first {PREVIEW_ROWS} · SSP
              </p>
              <FigureTable key={draft.measures.join() + draft.groupBy + draft.order} groupBy={draft.groupBy} measures={draft.measures} rows={rows} limit={PREVIEW_ROWS} />
              <Button
                className="mt-5"
                onClick={() =>
                  setFull({
                    id: draft.id ?? 'draft',
                    reportId: draft.id ?? 'custom',
                    name: draft.name.trim() || 'Untitled report',
                    groupBy: draft.groupBy,
                    measures: draft.measures,
                    order: draft.order,
                  })
                }
              >
                Open full report
              </Button>
            </div>
          )}
        </ReportSection>

        <ReportSection
          title="Saved definitions"
          delay={160}
          action={
            draft.id && (
              <button
                type="button"
                onClick={() => {
                  setDraft(blank);
                  setPreviewed(false);
                  nameRef.current?.focus();
                }}
                className="flex items-center gap-1 text-label-xs text-text-sub-600 transition duration-200 ease-out hover:text-text-strong-950"
              >
                <RiDeleteBin6Line className="size-4" />
                Clear form
              </button>
            )
          }
        >
          <DataTable label="Saved definitions" columns={defColumns} rows={definitions} rowKey={(d) => d.id} onRowClick={load} empty="Nothing saved yet. Build a report and press Save." minWidth={560} pageSize={5} />
        </ReportSection>
      </div>

      <ReportViewer report={full} onClose={() => setFull(null)} />
    </div>
  );
}
