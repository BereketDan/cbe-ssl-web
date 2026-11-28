'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { RiAddLine, RiDownload2Line, RiLoader4Line, RiPencilLine } from '@remixicon/react';
import { downloadCsv } from '@/components/leave/leave-toolbar';
import { useAdmin } from '@/components/admin/admin-shell';
import { diffOf, fieldClass, FieldRow, RevisionDrawer, Textarea } from '@/components/admin/revision-drawer';
import { PaySection } from '@/components/payroll/payroll-shell';
import { StatStrip } from '@/components/overview/stat-strip';
import { Button, buttonClass } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { fmt, GRADES, MODULES, UNIT_TYPES, type AuditEntry, type BackupJob, type Grade, type Policies, type Template, type Unit, type UnitType } from '@/lib/data/admin';
import { cn } from '@/lib/cn';

/* ——— Administration / Organization / Unit Directory and Add Unit Drawer ———
   Search, Unit type filter, Add unit (and Edit on a row) send the unit to
   review; it appears here once approved. Parents come from the list, so a
   unit can't be its own parent. */
const blankUnit = (n: number): Unit => ({ id: `U-${String(n).padStart(2, '0')}`, name: '', type: 'Department', parent: 'CBE South Sudan', manager: '', grade: 'G4', accounts: 0 });

function UnitDrawer({ unit, isNew, onClose }: { unit: Unit | null; isNew: boolean; onClose: () => void }) {
  const { units } = useAdmin();
  const [form, setForm] = useState<Unit | null>(unit);
  useEffect(() => setForm(unit), [unit]);
  const f = form ?? unit;
  const labels = { name: 'Unit name', type: 'Type', parent: 'Parent', manager: 'Manager / reporting line', grade: 'Grade' };
  const diff = unit && f ? (isNew ? (Object.keys(labels) as (keyof typeof labels)[]).filter((k) => f[k]).map((k) => ({ field: labels[k], before: '', after: String(f[k]) })) : diffOf(unit, f, labels)) : [];

  return (
    <RevisionDrawer
      open={!!unit}
      onClose={onClose}
      title={isNew ? 'Add unit' : `Edit ${unit?.name ?? ''}`}
      subtitle="Organization directory · appears once the review is approved"
      area="organisation"
      changeTitle={isNew ? `New unit · ${f?.name || 'unnamed'}` : `${unit?.name ?? ''} unit`}
      diff={diff}
      patch={f ? { kind: 'unit', value: { ...f, name: f.name.trim(), manager: f.manager.trim() } } : null}
      validate={() => {
        if (!f) return null;
        if (f.name.trim().length < 2) return 'Give the unit a name.';
        if (units.some((u) => u.id !== f.id && u.name.toLowerCase() === f.name.trim().toLowerCase())) return 'A unit with that name already exists.';
        if (f.parent === f.name.trim()) return 'A unit can’t be its own parent.';
        if (!f.manager.trim()) return 'Name the manager or reporting line.';
        return null;
      }}
    >
      {f && (
        <>
          <Input label="Unit name" required autoFocus value={f.name} onChange={(e) => setForm({ ...f, name: e.target.value })} placeholder="e.g. Treasury" />
          <div className="grid grid-cols-2 gap-3">
            <FieldRow label="Unit type">
              <select className={fieldClass} value={f.type} onChange={(e) => setForm({ ...f, type: e.target.value as UnitType })}>
                {UNIT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </FieldRow>
            <FieldRow label="Grade">
              <select className={fieldClass} value={f.grade} onChange={(e) => setForm({ ...f, grade: e.target.value as Grade })}>
                {GRADES.map((g) => <option key={g}>{g}</option>)}
              </select>
            </FieldRow>
          </div>
          <FieldRow label="Parent unit">
            <select className={fieldClass} value={f.parent} onChange={(e) => setForm({ ...f, parent: e.target.value })}>
              {['CBE Group', ...units.filter((u) => u.id !== f.id).map((u) => u.name)].map((n) => <option key={n}>{n}</option>)}
            </select>
          </FieldRow>
          <Input label="Manager / reporting line" required value={f.manager} onChange={(e) => setForm({ ...f, manager: e.target.value })} placeholder="e.g. Dagim Misrak" />
        </>
      )}
    </RevisionDrawer>
  );
}

export function UnitsView() {
  const { units, pending } = useAdmin();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('Unit type');
  const [editing, setEditing] = useState<{ unit: Unit; isNew: boolean } | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return units.filter((u) => (type === 'Unit type' || u.type === type) && (!q || `${u.id} ${u.name} ${u.parent} ${u.manager}`.toLowerCase().includes(q)));
  }, [units, query, type]);
  const waitingNew = pending.filter((c) => c.patch.kind === 'unit' && !units.some((u) => c.patch.kind === 'unit' && u.id === c.patch.value.id));

  const columns: Column<Unit>[] = [
    { key: 'n', header: 'Unit', width: 195, sort: (u) => u.name, render: (u) => <span className="truncate text-label-sm text-text-strong-950">{u.name}</span> },
    { key: 't', header: 'Type', width: 186, sort: (u) => u.type, render: (u) => u.type },
    { key: 'p', header: 'Parent', width: 186, sort: (u) => u.parent, render: (u) => <span className="truncate">{u.parent}</span> },
    { key: 'm', header: 'Manager', width: 196, sort: (u) => u.manager, render: (u) => <span className="truncate">{u.manager}</span> },
    { key: 'g', header: 'Grade', width: 120, sort: (u) => u.grade, render: (u) => u.grade },
    { key: 'a', header: 'Accounts', width: 110, sort: (u) => u.accounts, render: (u) => <span className="tabular-nums">{fmt(u.accounts)}</span> },
    {
      key: 'x',
      header: '',
      width: 70,
      align: 'end',
      render: (u) =>
        pending.some((c) => c.patch.kind === 'unit' && c.patch.value.id === u.id) ? (
          <StatusBadge status="Pending" />
        ) : (
          <RowLink label={`Edit ${u.name}`} onClick={() => setEditing({ unit: u, isNew: false })}>
            <RiPencilLine className="size-4" />
          </RowLink>
        ),
    },
  ];

  return (
    <div className="mt-6">
      <PaySection
        title="Organization directory"
        action={
          <Button size="sm" onClick={() => setEditing({ unit: blankUnit(units.length + waitingNew.length + 1), isNew: true })}>
            <RiAddLine />
            Add unit
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, reference or keywords.." aria-label="Search units" className="min-w-[220px] flex-1 sm:max-w-[460px]" />
          <Select size="sm" options={['Unit type', ...UNIT_TYPES]} value={type} onChange={(e) => setType(e.target.value)} aria-label="Unit type" className="ml-auto w-[150px]" />
        </div>
        {waitingNew.length > 0 && (
          <p className="mt-3 animate-[rise_250ms_ease-out_both] rounded-lg bg-[#F7E8F4]/70 px-3 py-2 text-paragraph-xs text-primary-darker">
            {waitingNew.length} new unit{waitingNew.length === 1 ? '' : 's'} waiting for review: {waitingNew.map((c) => (c.patch.kind === 'unit' ? c.patch.value.name : '')).join(', ')}.
          </p>
        )}
        <div className="mt-4">
          <DataTable label="Organization directory" columns={columns} rows={rows} rowKey={(u) => u.id} empty="No matching records." minWidth={960} pageSize={8} onRowClick={(u) => setEditing({ unit: u, isNew: false })} />
        </div>
      </PaySection>
      <UnitDrawer unit={editing?.unit ?? null} isNew={!!editing?.isNew} onClose={() => setEditing(null)} />
    </div>
  );
}

/* ——— Administration / System / Read Only Audit Log ———
   Read only: search (Overview's Inspect links here with the record filled
   in), Module filter, Export visible scope (which is itself logged). */
export function AuditView() {
  const params = useSearchParams();
  const { audit, log } = useAdmin();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [module, setModule] = useState('Module');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return audit.filter((a) => (module === 'Module' || a.module === module) && (!q || `${a.actor} ${a.module} ${a.action} ${a.record}`.toLowerCase().includes(q)));
  }, [audit, query, module]);

  function exportIt() {
    downloadCsv('audit-log.csv', ['Time', 'Actor', 'Module', 'Action', 'Record'], rows.map((a) => [a.at, a.actor, a.module, a.action, a.record]));
    log('Audit', 'Export', 'AUDIT-EXPORT');
  }

  const columns: Column<AuditEntry>[] = [
    { key: 't', header: 'Time', width: 206, render: (a) => <span className="tabular-nums">{a.at}</span> },
    { key: 'a', header: 'Actor', width: 238, sort: (a) => a.actor, render: (a) => <span className="truncate">{a.actor}</span> },
    { key: 'm', header: 'Module / action', width: 216, sort: (a) => a.module, render: (a) => <span className="truncate">{`${a.module} / ${a.action}`}</span> },
    { key: 'r', header: 'Record', width: 200, sort: (a) => a.record, render: (a) => <span className="text-label-sm text-text-strong-950">{a.record}</span> },
  ];

  return (
    <PaySection
      title="Read-only audit log"
      action={
        <button type="button" onClick={exportIt} className={buttonClass({ variant: 'neutral-stroke', size: 'sm' })}>
          <RiDownload2Line />
          Export visible scope
        </button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, reference or keywords.." aria-label="Search audit log" className="min-w-[220px] flex-1 sm:max-w-[400px]" />
        <Select size="sm" options={['Module', ...MODULES]} value={module} onChange={(e) => setModule(e.target.value)} aria-label="Module" className="ml-auto w-[150px]" />
      </div>
      <div className="mt-4">
        <DataTable label="Audit log" columns={columns} rows={rows} rowKey={(a) => a.at + a.record + a.action + a.actor} empty="No matching records." minWidth={760} pageSize={10} />
      </div>
      <p className="mt-3 text-paragraph-xs text-text-soft-400">Entries can’t be edited or deleted. Every action in Administration is added here.</p>
    </PaySection>
  );
}

/* ——— Administration / Security and MFA / Session Policy Summary and Revision Drawer ——— */
export function SecurityView() {
  const { policies, accounts, pending } = useAdmin();
  const p = policies.session;
  const [d, set] = useState(p);
  const [open, setOpen] = useState(false);
  const gaps = accounts.filter((a) => a.status === 'Active' && !a.mfa).length;
  const waiting = pending.find((c) => c.patch.kind === 'policy' && c.patch.key === 'session');
  const labels = { mfa: 'Multi-factor authentication', timeout: 'Session timeout · minutes', owner: 'Policy owner' };

  return (
    <PaySection
      title="Session & MFA policy"
      action={
        <Button
          size="sm"
          disabled={!!waiting}
          onClick={() => {
            set(p);
            setOpen(true);
          }}
        >
          Propose session policy
        </Button>
      }
    >
      {waiting && <p className="mb-3 text-paragraph-xs text-state-warning">{waiting.id} is waiting for review.</p>}
      <dl className="divide-y divide-stroke-soft-200 rounded-2xl ring-1 ring-inset ring-stroke-soft-200">
        {[
          ['Multi-factor authentication', p.mfa],
          ['Session timeout', `${p.timeout} minutes · sample`],
          ['Policy owner', p.owner],
          ['Active users not enrolled in MFA', String(gaps)],
        ].map(([k, v]) => (
          <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-2">
            <dt className="text-paragraph-sm text-text-sub-600">{k}</dt>
            <dd className="text-label-sm text-text-strong-950">{v}</dd>
          </div>
        ))}
      </dl>
      <RevisionDrawer
        open={open}
        onClose={() => setOpen(false)}
        title="Revise session policy"
        area="security"
        changeTitle="Session & MFA policy"
        diff={diffOf(p, d, labels)}
        patch={{ kind: 'policy', key: 'session', value: d }}
        validate={() => (!(d.timeout >= 5 && d.timeout <= 240) ? 'Timeout must be 5–240 minutes.' : !d.mfa.startsWith('Required') && d.timeout > 60 ? 'Without required MFA, the timeout can’t exceed 60 minutes.' : null)}
      >
        <FieldRow label="Multi-factor authentication">
          <select className={fieldClass} value={d.mfa} onChange={(e) => set({ ...d, mfa: e.target.value })}>
            {['Required for all users', 'Required for privileged roles', 'Optional'].map((o) => <option key={o}>{o}</option>)}
          </select>
        </FieldRow>
        <Input label="Session timeout · minutes" type="number" min={5} max={240} value={Number.isFinite(d.timeout) ? String(d.timeout) : ''} onChange={(e) => set({ ...d, timeout: Number(e.target.value) })} />
        <FieldRow label="Owner">
          <select className={fieldClass} value={d.owner} onChange={(e) => set({ ...d, owner: e.target.value })}>
            {['Security operations', 'IT operations', 'Internal Control'].map((o) => <option key={o}>{o}</option>)}
          </select>
        </FieldRow>
      </RevisionDrawer>
    </PaySection>
  );
}

/* ——— Administration / System / Notification Templates ———
   Edit opens the template with a live preview; Save makes a new version.
   Placeholders are {{name}} and {{reference}}; unknown ones are flagged. */
const PLACEHOLDERS = ['name', 'reference'];

export function TemplatesView() {
  const { templates, saveTemplate } = useAdmin();
  const [open, setOpen] = useState<Template | null>(null);
  const [form, setForm] = useState<Pick<Template, 'title' | 'body' | 'channel'>>({ title: '', body: '', channel: 'In-app' });

  const unknown = [...`${form.title} ${form.body}`.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).filter((p) => !PLACEHOLDERS.includes(p));
  const preview = (s: string) => s.replace(/{{\s*name\s*}}/g, 'Fiker Besufikad').replace(/{{\s*reference\s*}}/g, open?.family === 'Payroll' ? 'SS-2026-11' : 'LV-1004');
  const changed = open && (form.title !== open.title || form.body !== open.body || form.channel !== open.channel);

  return (
    <PaySection title="Notification templates">
      <DataTable
        label="Notification templates"
        rows={templates}
        rowKey={(t) => t.family}
        minWidth={760}
        pageSize={8}
        onRowClick={(t) => {
          setOpen(t);
          setForm({ title: t.title, body: t.body, channel: t.channel });
        }}
        columns={[
          { key: 'f', header: 'Event family', width: 142, render: (t) => <span className="text-label-sm text-text-strong-950">{t.family}</span> },
          { key: 't', header: 'Title', width: 385, render: (t) => <span className="truncate font-mono text-[13px]">{t.title}</span> },
          { key: 'c', header: 'Channel', width: 152, render: (t) => t.channel },
          { key: 'v', header: 'Version', width: 90, render: (t) => <span key={t.version} className="inline-block animate-[rise_250ms_ease-out_both]">v{t.version}</span> },
          {
            key: 'x',
            header: '',
            width: 70,
            align: 'end',
            render: (t) => (
              <RowLink
                label={`Edit ${t.family} template`}
                onClick={() => {
                  setOpen(t);
                  setForm({ title: t.title, body: t.body, channel: t.channel });
                }}
              >
                Edit
              </RowLink>
            ),
          },
        ]}
      />

      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? `${open.family} template` : ''}
        subtitle={open ? `v${open.version} · saving makes v${open.version + 1}` : ''}
        className="w-[460px]"
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setOpen(null)}>
              Cancel
            </Button>
            <Button
              disabled={!changed || unknown.length > 0 || !form.title.trim()}
              onClick={() => {
                if (!open) return;
                saveTemplate(open.family, { title: form.title.trim(), body: form.body.trim(), channel: form.channel });
                setOpen(null);
              }}
            >
              Save version
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 p-5">
          <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Message" value={form.body} onChange={(v) => setForm({ ...form, body: v })} max={400} />
          <FieldRow label="Channel">
            <select className={fieldClass} value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value as Template['channel'] })}>
              {['In-app', 'Email', 'In-app + email'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </FieldRow>
          <p className={cn('text-paragraph-xs', unknown.length ? 'text-state-error' : 'text-text-sub-600')}>
            {unknown.length ? `Unknown placeholder: ${unknown.map((u) => `{{${u}}}`).join(', ')}. ` : ''}Use {'{{name}}'} and {'{{reference}}'}.
          </p>
        </div>
        <DrawerSection label="Preview" />
        <div className="p-5">
          <div className="animate-[rise_250ms_ease-out_both] rounded-xl bg-bg-weak-50 p-4">
            <p className="text-label-sm text-text-strong-950">{preview(form.title)}</p>
            <p className="mt-1 text-paragraph-sm text-text-sub-600">{preview(form.body)}</p>
          </div>
        </div>
      </Drawer>
    </PaySection>
  );
}

/* ——— Administration / Backup and Recovery / Schedule and Job History and
   the Backup Policy Revision Drawer ———
   Simulate backup adds a running job that finishes a moment later; Edit
   schedule sends the policy to review; Inspect shows a job's detail. */
export function BackupView() {
  const { policies, jobs, pending, simulateBackup } = useAdmin();
  const p = policies.backup;
  const [d, set] = useState<Policies['backup']>(p);
  const [open, setOpen] = useState(false);
  const [inspect, setInspect] = useState<BackupJob | null>(null);
  const running = jobs.some((j) => j.status === 'Running');
  const latest = jobs.find((j) => j.status !== 'Running');
  const waiting = pending.find((c) => c.patch.kind === 'policy' && c.patch.key === 'backup');
  const labels = { time: 'Time · EAT', retention: 'Retention · days', owner: 'Owner', rpo: 'RPO target · hours', rto: 'RTO target · hours' };

  return (
    <>
      <StatStrip
        className="pt-0"
        items={[
          { label: 'Latest backup', value: <span className={latest?.status === 'Failed' ? 'text-state-error' : ''}>{latest?.status ?? '—'}</span> },
          { label: 'Retention', value: `${p.retention} days` },
          { label: 'Recovery point target', value: `${p.rpo} hours` },
          { label: 'Recovery time target', value: `${p.rto} hours` },
        ]}
      />
      <PaySection
        title="Backup schedule & recovery"
        className="mt-5"
        action={
          <div className="flex gap-3">
            <Button size="sm" variant="neutral-stroke" disabled={!!waiting} onClick={() => { set(p); setOpen(true); }}>
              Edit schedule
            </Button>
            <Button size="sm" onClick={simulateBackup} disabled={running}>
              {running && <RiLoader4Line className="animate-spin" />}
              {running ? 'Backing up…' : 'Simulate backup'}
            </Button>
          </div>
        }
      >
        {waiting && <p className="mb-3 text-paragraph-xs text-state-warning">{waiting.id} is waiting for review.</p>}
        <dl className="divide-y divide-stroke-soft-200 rounded-2xl ring-1 ring-inset ring-stroke-soft-200">
          {[
            ['Schedule', `Daily · ${p.time} EAT`],
            ['Owner', p.owner],
            ['Last restore drill', '2026-10-30'],
          ].map(([k, v]) => (
            <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-2">
              <dt className="text-paragraph-sm text-text-sub-600">{k}</dt>
              <dd className="text-label-sm text-text-strong-950">{v}</dd>
            </div>
          ))}
        </dl>
      </PaySection>

      <PaySection title="Job history" className="mt-8">
        <DataTable
          label="Backup job history"
          rows={jobs}
          rowKey={(j) => j.id}
          onRowClick={setInspect}
          minWidth={760}
          pageSize={6}
          columns={[
            { key: 'j', header: 'Job', width: 142, render: (j) => <span className="text-label-sm text-text-strong-950">{j.id}</span> },
            { key: 't', header: 'Time', width: 208, render: (j) => j.time },
            { key: 'y', header: 'Type', width: 263, render: (j) => <span className="truncate">{j.type}</span> },
            {
              key: 's',
              header: 'Status',
              width: 140,
              render: (j) =>
                j.status === 'Running' ? (
                  <span className="flex items-center gap-1.5 text-text-sub-600">
                    <RiLoader4Line className="size-4 animate-spin text-primary-base" />
                    Running
                  </span>
                ) : (
                  <StatusBadge status={j.status === 'Success' ? 'Completed' : 'Failed'} />
                ),
            },
            { key: 'x', header: '', width: 80, align: 'end', render: (j) => <RowLink label={`Inspect ${j.id}`} onClick={() => setInspect(j)}>Inspect</RowLink> },
          ]}
        />
      </PaySection>

      <Dialog open={!!inspect} onClose={() => setInspect(null)} title={inspect ? `${inspect.id} · ${inspect.type}` : ''} description={inspect?.time}>
        {inspect && (
          <div className="flex flex-col gap-3">
            <StatusBadge status={inspect.status === 'Success' ? 'Completed' : inspect.status === 'Failed' ? 'Failed' : 'Running'} />
            <p className="text-paragraph-sm text-text-sub-600">{inspect.detail}</p>
          </div>
        )}
      </Dialog>

      <RevisionDrawer
        open={open}
        onClose={() => setOpen(false)}
        title="Revise backup policy"
        area="backup"
        changeTitle="Backup schedule"
        diff={diffOf(p, d, labels)}
        patch={{ kind: 'policy', key: 'backup', value: d }}
        validate={() =>
          !(d.retention >= 7 && d.retention <= 365) ? 'Retention must be 7–365 days.' : !(d.rpo >= 1 && d.rpo <= 48) ? 'RPO must be 1–48 hours.' : !(d.rto >= 1 && d.rto <= 72) ? 'RTO must be 1–72 hours.' : d.rpo < 24 ? 'A daily backup can’t meet an RPO under 24 hours.' : null
        }
      >
        <Input label="Time · EAT" type="time" value={d.time} onChange={(e) => set({ ...d, time: e.target.value })} />
        <Input label="Retention · days" type="number" min={7} max={365} value={Number.isFinite(d.retention) ? String(d.retention) : ''} onChange={(e) => set({ ...d, retention: Number(e.target.value) })} />
        <FieldRow label="Owner">
          <select className={fieldClass} value={d.owner} onChange={(e) => set({ ...d, owner: e.target.value })}>
            {['IT operations', 'IT operator', 'Security operations'].map((o) => <option key={o}>{o}</option>)}
          </select>
        </FieldRow>
        <div className="grid grid-cols-2 gap-3">
          <Input label="RPO target · hours" type="number" min={1} max={48} value={Number.isFinite(d.rpo) ? String(d.rpo) : ''} onChange={(e) => set({ ...d, rpo: Number(e.target.value) })} />
          <Input label="RTO target · hours" type="number" min={1} max={72} value={Number.isFinite(d.rto) ? String(d.rto) : ''} onChange={(e) => set({ ...d, rto: Number(e.target.value) })} />
        </div>
      </RevisionDrawer>
    </>
  );
}
