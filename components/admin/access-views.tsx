'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { RiCheckboxCircleFill, RiCloseCircleFill, RiDownload2Line, RiErrorWarningFill, RiShieldCheckLine } from '@remixicon/react';
import { downloadCsv } from '@/components/leave/leave-toolbar';
import { useAdmin } from '@/components/admin/admin-shell';
import { diffOf, fieldClass, FieldRow, RevisionDrawer } from '@/components/admin/revision-drawer';
import { PaySection } from '@/components/payroll/payroll-shell';
import { Button, buttonClass } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Drawer } from '@/components/ui/drawer';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { ADMIN_DEPARTMENTS, PERMISSIONS, ROLES, SCOPES, type Account, type AccountStatus, type DataScope, type Grant, type Role } from '@/lib/data/admin';
import { cn } from '@/lib/cn';

/* ——— Administration / Access / Workforce Accounts ———
   Search (⌘1), department and MFA filters (Overview links here filtered),
   Export visible scope, Details opens the account drawer, and Propose
   access change sends role / scope / status to review. The file shows
   one account four times; this lists 36. */
function Mfa({ on }: { on: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      {on ? <RiCheckboxCircleFill aria-hidden className="size-4 text-state-success" /> : <RiCloseCircleFill aria-hidden className="size-4 text-state-error" />}
      {on ? 'Enrolled' : 'Not enrolled'}
    </span>
  );
}

function Status({ status }: { status: AccountStatus }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn('size-2 rounded-full', status === 'Active' ? 'bg-state-success' : 'bg-state-warning')} />
      {status}
    </span>
  );
}

function AccessDrawer({ account, onClose }: { account: Account | null; onClose: () => void }) {
  const [form, setForm] = useState<{ role: Role; scope: DataScope; status: AccountStatus }>({ role: 'Employee self-service', scope: 'Own record', status: 'Active' });
  useEffect(() => {
    if (account) setForm({ role: account.role, scope: account.scope, status: account.status });
  }, [account]);
  const before = account ? { role: account.role, scope: account.scope, status: account.status } : form;
  const diff = diffOf(before, form, { role: 'Role', scope: 'Data scope', status: 'Status' });

  return (
    <RevisionDrawer
      open={!!account}
      onClose={onClose}
      title="Propose account access change"
      subtitle={account ? `${account.name} · ${account.id} · ${account.department}` : ''}
      area="access"
      changeTitle={account ? `${account.name} access` : ''}
      diff={diff}
      patch={account ? { kind: 'account', id: account.id, value: form } : null}
      validate={() => (form.role === 'Administrator' && form.scope !== 'Entity' ? 'Administrators need Entity scope.' : form.role === 'Employee self-service' && form.scope !== 'Own record' ? 'Self-service accounts only see their own record.' : null)}
    >
      <FieldRow label="Role">
        <select className={fieldClass} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
      </FieldRow>
      <FieldRow label="Data scope">
        <select className={fieldClass} value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as DataScope })}>
          {SCOPES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </FieldRow>
      <FieldRow label="Status">
        <select className={fieldClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AccountStatus })}>
          <option>Active</option>
          <option>Suspended</option>
        </select>
      </FieldRow>
    </RevisionDrawer>
  );
}

export function AccountsView() {
  const params = useSearchParams();
  const { accounts, pending, log } = useAdmin();
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState(params.get('department') ?? 'All departments');
  const [mfa, setMfa] = useState(params.get('mfa') === 'gaps' ? 'Not enrolled' : 'All MFA');
  const [details, setDetails] = useState<Account | null>(null);
  const [changing, setChanging] = useState<Account | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter(
      (a) =>
        (department === 'All departments' || a.department === department) &&
        (mfa === 'All MFA' || (mfa === 'Enrolled') === a.mfa) &&
        (!q || `${a.id} ${a.name} ${a.role} ${a.department}`.toLowerCase().includes(q)),
    );
  }, [accounts, query, department, mfa]);

  const shown = details ? accounts.find((a) => a.id === details.id) ?? null : null;
  const waiting = shown && pending.find((c) => c.patch.kind === 'account' && c.patch.id === shown.id);

  function exportIt() {
    downloadCsv('workforce-accounts.csv', ['Account', 'Employee', 'Department', 'Branch', 'Role', 'Data scope', 'MFA', 'Status', 'Last sign in'], rows.map((a) => [a.id, a.name, a.department, a.branch, a.role, a.scope, a.mfa ? 'Enrolled' : 'Not enrolled', a.status, a.lastSignIn]));
    log('Access', 'Export', `${rows.length} accounts`);
  }

  const columns: Column<Account>[] = [
    { key: 'e', header: 'Employee', width: 128, sort: (a) => a.name, render: (a) => <span className="truncate text-label-sm text-text-strong-950">{a.name}</span> },
    { key: 'd', header: 'Department', width: 160, sort: (a) => a.department, render: (a) => <span className="truncate">{a.department}</span> },
    { key: 'r', header: 'Role', width: 138, sort: (a) => a.role, render: (a) => <span className="truncate">{a.role}</span> },
    { key: 's', header: 'Data scope', width: 134, sort: (a) => a.scope, render: (a) => a.scope },
    { key: 'm', header: 'MFA', width: 124, sort: (a) => Number(a.mfa), render: (a) => <Mfa on={a.mfa} /> },
    { key: 't', header: 'Status', width: 110, sort: (a) => a.status, render: (a) => <Status status={a.status} /> },
    { key: 'x', header: '', width: 70, align: 'end', render: (a) => <RowLink label={`Details for ${a.name}`} onClick={() => setDetails(a)}>Details</RowLink> },
  ];

  return (
    <PaySection
      title="Workforce accounts"
      action={
        <button type="button" onClick={exportIt} className={buttonClass({ variant: 'neutral-stroke', size: 'sm' })}>
          <RiDownload2Line />
          Export visible scope
        </button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search employee / ID" aria-label="Search employee or ID" className="min-w-[220px] flex-1 sm:max-w-[400px]" />
        <div className="ml-auto flex flex-wrap gap-3">
          <Select size="sm" options={['All departments', ...ADMIN_DEPARTMENTS]} value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department" className="w-[170px]" />
          <Select size="sm" options={['All MFA', 'Enrolled', 'Not enrolled']} value={mfa} onChange={(e) => setMfa(e.target.value)} aria-label="MFA" className="w-[140px]" />
        </div>
      </div>
      <div className="mt-4">
        <DataTable label="Workforce accounts" columns={columns} rows={rows} rowKey={(a) => a.id} onRowClick={setDetails} empty="No matching records." minWidth={860} pageSize={8} />
      </div>

      <Drawer
        open={!!shown}
        onClose={() => setDetails(null)}
        title={shown?.name ?? ''}
        subtitle={shown ? `${shown.id} · ${shown.role}` : ''}
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setDetails(null)}>
              Close
            </Button>
            <Button
              disabled={!!waiting}
              onClick={() => {
                const a = shown;
                setDetails(null);
                setChanging(a);
              }}
            >
              Propose access change
            </Button>
          </>
        }
      >
        {shown && (
          <div className="flex flex-col gap-4 p-5">
            <dl className="divide-y divide-stroke-soft-200 rounded-xl ring-1 ring-inset ring-stroke-soft-200">
              {[
                ['Department', shown.department],
                ['Branch', shown.branch],
                ['Role', shown.role],
                ['Data scope', shown.scope],
                ['MFA', <Mfa key="m" on={shown.mfa} />],
                ['Status', <Status key="s" status={shown.status} />],
                ['Last Sign In', new Date(shown.lastSignIn).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex items-center justify-between gap-3 px-4 py-2.5 text-paragraph-sm">
                  <dt className="text-text-sub-600">{k}</dt>
                  <dd className="text-right text-label-sm text-text-strong-950">{v}</dd>
                </div>
              ))}
            </dl>
            {waiting && (
              <p className="flex items-center gap-2 rounded-lg bg-[#FFF3EB] p-3 text-paragraph-xs text-[#C2540A]">
                <RiErrorWarningFill className="size-4 shrink-0" />
                {waiting.id} is waiting for review on this account.
              </p>
            )}
            <p className="text-paragraph-xs text-text-soft-400">Actual authentication and account provisioning are not connected.</p>
          </div>
        )}
      </Drawer>

      <AccessDrawer account={changing} onClose={() => setChanging(null)} />
    </PaySection>
  );
}

/* ——— Administration / Roles and Permissions / Payroll Preparer Matrix ———
   Pick a role; each permission shows Granted, Scoped or Not granted with
   its control boundary. Clicking a grant cycles it in the draft; Propose
   access change sends the changed ones to review. Separation of duties is
   checked: no role can both prepare and verify payroll. */
const CYCLE: Grant[] = ['Granted', 'Scoped', 'Not granted'];
const GRANT_TONE: Record<Grant, string> = {
  Granted: 'bg-[#E0FAEC] text-[#0B4627] ring-state-success/20',
  Scoped: 'bg-[#E1F3FF] text-[#124B68] ring-[#47C2FF]/30',
  'Not granted': 'bg-bg-weak-50 text-text-soft-400 ring-stroke-soft-200',
};

export function RolesView() {
  const { matrix, pending, accounts } = useAdmin();
  const [role, setRole] = useState<Role>('Payroll preparer');
  const [draft, setDraft] = useState<Record<string, Grant>>(matrix[role]);
  const [proposing, setProposing] = useState(false);

  useEffect(() => setDraft(matrix[role]), [role, matrix]);

  const diff = PERMISSIONS.filter((p) => matrix[role][p.key] !== draft[p.key]).map((p) => ({ field: p.label, before: matrix[role][p.key], after: draft[p.key] }));
  const waiting = pending.find((c) => c.patch.kind === 'matrix' && c.patch.role === role);
  const people = accounts.filter((a) => a.role === role).length;

  return (
    <PaySection
      title="Permission matrix"
      action={
        <div className="flex flex-wrap items-center gap-3">
          <Select size="sm" options={ROLES} value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Selected role" className="w-[200px]" />
          <Button size="sm" disabled={!diff.length || !!waiting} onClick={() => setProposing(true)}>
            Propose access change{diff.length ? ` · ${diff.length}` : ''}
          </Button>
        </div>
      }
    >
      <p className="mb-3 flex items-center gap-1.5 text-paragraph-xs text-text-sub-600">
        <RiShieldCheckLine className="size-4 text-text-soft-400" />
        {people} account{people === 1 ? '' : 's'} hold this role. Click a grant to change it, then propose.
        {waiting && <span className="text-state-warning"> {waiting.id} is waiting for review on this role.</span>}
      </p>
      <DataTable
        label={`${role} permissions`}
        rows={PERMISSIONS}
        rowKey={(p) => p.key}
        minWidth={700}
        pageSize={10}
        columns={[
          { key: 'p', header: 'Permission', width: 281, render: (p) => <span className="text-label-sm text-text-strong-950">{p.label}</span> },
          {
            key: 'g',
            header: 'Selected role',
            width: 277,
            render: (p) => {
              const grant = draft[p.key];
              const changed = grant !== matrix[role][p.key];
              return (
                <button
                  type="button"
                  disabled={!!waiting}
                  onClick={() => setDraft((d) => ({ ...d, [p.key]: CYCLE[(CYCLE.indexOf(d[p.key]) + 1) % CYCLE.length] }))}
                  className={cn(
                    'inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-label-xs ring-1 ring-inset transition duration-200 ease-out hover:scale-[1.04] active:scale-95 disabled:pointer-events-none',
                    GRANT_TONE[grant],
                    changed && 'outline outline-2 outline-offset-1 outline-primary-base/50',
                  )}
                  aria-label={`${p.label}: ${grant}. Click to change.`}
                >
                  {grant}
                  {changed && <span className="size-1.5 rounded-full bg-primary-base" />}
                </button>
              );
            },
          },
          { key: 'b', header: 'Control boundary', width: 300, render: (p) => <span className="truncate">{p.boundary}</span> },
        ]}
      />

      <RevisionDrawer
        open={proposing}
        onClose={() => setProposing(false)}
        title="Propose access change"
        subtitle={`${role} · ${people} accounts affected`}
        area="access"
        changeTitle={`${role} permissions`}
        diff={diff}
        patch={{ kind: 'matrix', role, value: draft }}
        validate={() =>
          draft.preparePayroll !== 'Not granted' && draft.verifyPayroll !== 'Not granted'
            ? 'Separation of duties: one role can’t both prepare and verify payroll.'
            : draft.verifyPayroll !== 'Not granted' && draft.approvePayroll !== 'Not granted'
              ? 'Separation of duties: one role can’t both verify and approve payroll.'
              : null
        }
      >
        <p className="text-paragraph-sm text-text-sub-600">The changes below apply to every account with the {role} role once the review is approved.</p>
      </RevisionDrawer>
    </PaySection>
  );
}
