'use client';

import { useEffect, useMemo, useState } from 'react';
import { RiErrorWarningFill } from '@remixicon/react';
import { useAdmin } from '@/components/admin/admin-shell';
import { DiffList, diffOf, fieldClass, FieldRow, RevisionDrawer, Textarea } from '@/components/admin/revision-drawer';
import { PaySection } from '@/components/payroll/payroll-shell';
import { Button } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { APPROVER_OPTIONS, DEMO_REVIEWER, ME, ROUTE_SCOPES, type Change, type Route } from '@/lib/data/admin';

/* ——— Administration / Workflows / Approval Routes ———
   Who submits, reviews and finally approves each process. Inspect opens
   the Leave Approval Route Revision Drawer for that process. A route can't
   have the same person reviewing and approving. */
function RouteDrawer({ route, onClose }: { route: Route | null; onClose: () => void }) {
  const [form, setForm] = useState<Route | null>(route);
  useEffect(() => setForm(route), [route]);
  const f = form ?? route;
  const diff = route && f ? diffOf(route, f, { maker: 'Maker / submitter', reviewer: 'Reviewer', approver: 'Final approver', scope: 'Routing scope' }) : [];
  const options = (current: string) => (APPROVER_OPTIONS.includes(current) ? APPROVER_OPTIONS : [current, ...APPROVER_OPTIONS]);

  return (
    <RevisionDrawer
      open={!!route}
      onClose={onClose}
      title={`Revise ${route?.process.toLowerCase() ?? ''} route`}
      subtitle="Approval route · changes apply to new submissions"
      area="workflow"
      changeTitle={route?.process ?? ''}
      diff={diff}
      patch={route && f ? { kind: 'route', process: route.process, value: f } : null}
      validate={() => (f && f.reviewer === f.approver ? 'The reviewer and final approver must be different people.' : f && f.maker === f.reviewer ? 'The maker can’t review their own submission.' : null)}
    >
      {f &&
        (
          [
            ['maker', 'Maker / submitter'],
            ['reviewer', 'Reviewer'],
            ['approver', 'Final approver'],
          ] as const
        ).map(([key, label]) => (
          <FieldRow key={key} label={label}>
            <select className={fieldClass} value={f[key]} onChange={(e) => setForm({ ...f, [key]: e.target.value })}>
              {options(f[key]).map((o) => <option key={o}>{o}</option>)}
            </select>
          </FieldRow>
        ))}
      {f && (
        <FieldRow label="Routing scope">
          <select className={fieldClass} value={f.scope} onChange={(e) => setForm({ ...f, scope: e.target.value })}>
            {ROUTE_SCOPES.map((o) => <option key={o}>{o}</option>)}
          </select>
        </FieldRow>
      )}
    </RevisionDrawer>
  );
}

export function RoutesView() {
  const { routes, pending } = useAdmin();
  const [open, setOpen] = useState<Route | null>(null);
  const waiting = (p: string) => pending.find((c) => c.patch.kind === 'route' && c.patch.process === p);

  const columns: Column<Route>[] = [
    { key: 'p', header: 'Process', width: 144, sort: (r) => r.process, render: (r) => <span className="truncate text-label-sm text-text-strong-950">{r.process}</span> },
    { key: 'm', header: 'Maker / submitter', width: 176, render: (r) => r.maker },
    { key: 'r', header: 'Reviewer', width: 154, render: (r) => r.reviewer },
    { key: 'a', header: 'Final approver', width: 150, render: (r) => <span className="truncate">{r.approver}</span> },
    { key: 's', header: 'Routing scope', width: 140, render: (r) => r.scope },
    {
      key: 'x',
      header: '',
      width: 110,
      align: 'end',
      render: (r) => (waiting(r.process) ? <StatusBadge status="Pending" /> : <RowLink label={`Inspect ${r.process} route`} onClick={() => setOpen(r)}>Inspect</RowLink>),
    },
  ];

  return (
    <PaySection title="Process routing">
      <DataTable label="Process routing" columns={columns} rows={routes} rowKey={(r) => r.process} minWidth={820} pageSize={8} />
      <p className="mt-3 text-paragraph-xs text-text-sub-600">Changes to a route wait in Change reviews and apply to new submissions once approved.</p>
      <RouteDrawer route={open} onClose={() => setOpen(null)} />
    </PaySection>
  );
}

/* ——— Administration / Workflows / Pending Change Reviews and the
   Leave Request Before and After Drawer ———
   Search, status filter, Compare opens before → after with the maker's
   reason. A decision note is required to reject. Approve & apply applies
   the change everywhere. Your own changes are approved "as" an independent
   reviewer, so the demo can finish without a second login. */
const STATUSES = ['Pending', 'Approved', 'Rejected', 'All'];

export function ReviewsView() {
  const { changes, decide } = useAdmin();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('Pending');
  const [open, setOpen] = useState<Change | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return changes.filter((c) => (status === 'All' || c.status === status) && (!q || `${c.id} ${c.title} ${c.area} ${c.maker} ${c.reason}`.toLowerCase().includes(q)));
  }, [changes, query, status]);

  const current = open ? changes.find((c) => c.id === open.id) ?? null : null;
  const own = current?.maker === ME;

  function close() {
    setOpen(null);
    setNote('');
    setError('');
  }

  const columns: Column<Change>[] = [
    {
      key: 'c',
      header: 'Change',
      width: 144,
      sort: (c) => c.title,
      render: (c) => (
        <span className="min-w-0">
          <span className="block truncate text-label-sm text-text-strong-950">{c.title}</span>
          <span className="block text-paragraph-xs text-text-soft-400">{c.id}</span>
        </span>
      ),
    },
    { key: 'a', header: 'Area', width: 145, sort: (c) => c.area, render: (c) => c.area },
    { key: 'm', header: 'Maker', width: 186, sort: (c) => c.maker, render: (c) => <span className="truncate">{c.maker}</span> },
    { key: 'e', header: 'Effective', width: 150, sort: (c) => c.effective, render: (c) => <span className="tabular-nums">{c.effective}</span> },
    { key: 's', header: 'Status', width: 140, sort: (c) => c.status, render: (c) => <StatusBadge status={c.status} /> },
    { key: 'x', header: '', width: 90, align: 'end', render: (c) => <RowLink label={`Compare ${c.id}`} onClick={() => setOpen(c)}>{c.status === 'Pending' ? 'Compare' : 'View'}</RowLink> },
  ];

  return (
    <PaySection title="Change reviews">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, reference or keywords.." aria-label="Search changes" className="min-w-[220px] flex-1 sm:max-w-[400px]" />
        <Select size="sm" options={STATUSES} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className="ml-auto w-[140px]" />
      </div>
      <div className="mt-4">
        <DataTable
          label="Change reviews"
          columns={columns}
          rows={rows}
          rowKey={(c) => c.id}
          onRowClick={setOpen}
          empty={status === 'Pending' && !query ? 'Nothing waiting for review. Proposals from any Administration tab land here.' : 'No matching records.'}
          minWidth={820}
          pageSize={8}
        />
      </div>

      <Drawer
        open={!!current}
        onClose={close}
        title={current ? `${current.title} · ${current.id}` : ''}
        subtitle={current ? `${current.area} · ${current.maker} · submitted ${current.submitted}` : ''}
        className="w-[460px]"
        footer={
          current?.status === 'Pending' ? (
            <>
              <Button
                variant="neutral-stroke"
                className="text-state-error"
                onClick={() => {
                  if (note.trim().length < 5) return setError('Say why it’s rejected (at least 5 characters).');
                  decide(current.id, false, note.trim());
                  close();
                }}
              >
                Reject
              </Button>
              <Button
                onClick={() => {
                  decide(current.id, true, note.trim());
                  close();
                }}
              >
                {own ? 'Approve as reviewer' : 'Approve & apply'}
              </Button>
            </>
          ) : (
            <Button variant="neutral-stroke" onClick={close}>
              Close
            </Button>
          )
        }
      >
        {current && (
          <>
            <div className="p-5">
              <DiffList diff={current.diff} />
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-paragraph-sm">
                <dt className="text-text-sub-600">Effective</dt>
                <dd className="text-text-strong-950">{current.effective}</dd>
                <dt className="text-text-sub-600">Reason</dt>
                <dd className="text-text-strong-950">{current.reason}</dd>
                {current.decidedBy && (
                  <>
                    <dt className="text-text-sub-600">{current.status === 'Approved' ? 'Approved by' : 'Rejected by'}</dt>
                    <dd className="text-text-strong-950">{current.decidedBy}</dd>
                  </>
                )}
                {current.note && (
                  <>
                    <dt className="text-text-sub-600">Decision note</dt>
                    <dd className="text-text-strong-950">{current.note}</dd>
                  </>
                )}
              </dl>
            </div>
            {current.status === 'Pending' && (
              <>
                <DrawerSection label="Decision" />
                <div className="flex flex-col gap-3 p-5">
                  {own && (
                    <p className="flex items-start gap-2 rounded-lg bg-[#FFF3EB] p-3 text-paragraph-xs text-[#C2540A]">
                      <RiErrorWarningFill className="mt-px size-4 shrink-0" />
                      You made this change, so you can’t approve it yourself. In this demo it is approved as {DEMO_REVIEWER}.
                    </p>
                  )}
                  <Textarea
                    label="Decision note"
                    value={note}
                    onChange={(v) => {
                      setNote(v);
                      setError('');
                    }}
                    placeholder="Required when rejecting..."
                    invalid={!!error}
                    hint={error}
                  />
                </div>
              </>
            )}
          </>
        )}
      </Drawer>
    </PaySection>
  );
}
