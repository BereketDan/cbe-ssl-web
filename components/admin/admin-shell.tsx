'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { RiNotification3Line, RiSearch2Line, RiShieldUserLine } from '@remixicon/react';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import { PayrollSubLayout } from '@/components/payroll/payroll-shell';
import { Button } from '@/components/ui/button';
import {
  DEMO_REVIEWER,
  initialAccounts,
  initialAudit,
  initialChanges,
  initialJobs,
  initialMatrix,
  initialPolicies,
  initialRoutes,
  initialTemplates,
  initialUnits,
  ME,
  PARAMETER_MENU,
  stamp,
  type Account,
  type AuditEntry,
  type BackupJob,
  type Change,
  type Matrix,
  type Policies,
  type Route,
  type Template,
  type Unit,
} from '@/lib/data/admin';
import { cn } from '@/lib/cn';

/* Shared state for every Administration tab. Proposals wait in Change
   reviews; approving one applies its patch (policy, route, unit, account
   or role) and everything reading that value updates. Every action is
   written to the audit log. Sample data only; it resets on reload. */
type Proposal = Omit<Change, 'id' | 'maker' | 'submitted' | 'status'>;

type AdminContext = {
  accounts: Account[];
  matrix: Matrix;
  routes: Route[];
  policies: Policies;
  units: Unit[];
  templates: Template[];
  jobs: BackupJob[];
  changes: Change[];
  audit: AuditEntry[];
  pending: Change[];
  propose: (p: Proposal) => string;
  decide: (id: string, approve: boolean, note: string) => void;
  saveTemplate: (family: string, patch: Partial<Template>) => void;
  simulateBackup: () => void;
  log: (module: string, action: string, record: string) => void;
  toast: (message: string) => void;
};

const Ctx = createContext<AdminContext | null>(null);

export function useAdmin() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAdmin must be used inside the Administration layout');
  return ctx;
}

const TABS = [
  { label: 'Overview', href: '/administration' },
  { label: 'Access', href: '/administration/access' },
  { label: 'Workflows', href: '/administration/workflows' },
  { label: 'Parameters', href: '/administration/parameters' },
  { label: 'Organisation', href: '/administration/organisation' },
  { label: 'System', href: '/administration/system' },
];

const AREA_MODULE: Record<Change['area'], string> = {
  workflow: 'Workflows',
  parameters: 'Parameters',
  organisation: 'Organisation',
  access: 'Access',
  security: 'Security',
  backup: 'Backup',
};

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [accounts, setAccounts] = useState(initialAccounts);
  const [matrix, setMatrix] = useState(initialMatrix);
  const [routes, setRoutes] = useState(initialRoutes);
  const [policies, setPolicies] = useState(initialPolicies);
  const [units, setUnits] = useState(initialUnits);
  const [templates, setTemplates] = useState(initialTemplates);
  const [jobs, setJobs] = useState(initialJobs);
  const [changes, setChanges] = useState(initialChanges);
  const [audit, setAudit] = useState(initialAudit);
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);

  const toast = useCallback((text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 })), []);
  const log = useCallback((module: string, action: string, record: string) => setAudit((a) => [{ at: stamp(), actor: ME, module, action, record }, ...a]), []);

  const propose = useCallback<AdminContext['propose']>(
    (p) => {
      const id = `CHG-${String(changes.length + 1).padStart(3, '0')}`;
      setChanges((list) => [{ ...p, id, maker: ME, submitted: stamp(), status: 'Pending' }, ...list]);
      log(AREA_MODULE[p.area], 'Proposed change', id);
      toast(`${p.title} sent for review · ${id}`);
      return id;
    },
    [changes.length, log, toast],
  );

  const apply = useCallback((c: Change) => {
    const p = c.patch;
    if (p.kind === 'policy') setPolicies((x) => ({ ...x, [p.key]: p.value }));
    if (p.kind === 'route') setRoutes((x) => (x.some((r) => r.process === p.process) ? x.map((r) => (r.process === p.process ? p.value : r)) : [...x, p.value]));
    if (p.kind === 'unit') setUnits((x) => (x.some((u) => u.id === p.value.id) ? x.map((u) => (u.id === p.value.id ? p.value : u)) : [...x, p.value]));
    if (p.kind === 'account') setAccounts((x) => x.map((a) => (a.id === p.id ? { ...a, ...p.value } : a)));
    if (p.kind === 'matrix') setMatrix((x) => ({ ...x, [p.role]: p.value }));
  }, []);

  const decide = useCallback(
    (id: string, ok: boolean, note: string) => {
      const c = changes.find((x) => x.id === id);
      if (!c) return;
      /* the maker can't approve their own change; the demo approves as an independent reviewer */
      const decider = c.maker === ME ? DEMO_REVIEWER : ME;
      setChanges((list) => list.map((x) => (x.id === id ? { ...x, status: ok ? 'Approved' : 'Rejected', decidedBy: decider, note: note || undefined } : x)));
      if (ok) apply(c);
      setAudit((a) => [{ at: stamp(), actor: decider, module: AREA_MODULE[c.area], action: ok ? 'Approved & applied' : 'Rejected change', record: id }, ...a]);
      toast(ok ? `${c.title} approved and applied` : `${c.title} rejected`);
    },
    [changes, apply, toast],
  );

  const saveTemplate = useCallback(
    (family: string, patch: Partial<Template>) => {
      setTemplates((list) => list.map((t) => (t.family === family ? { ...t, ...patch, version: t.version + 1 } : t)));
      log('Templates', 'Saved new version', family);
      toast(`${family} template saved as a new version`);
    },
    [log, toast],
  );

  const simulateBackup = useCallback(() => {
    const id = `SS-BK${String(jobs.length + 1).padStart(2, '0')}`;
    const d = new Date();
    const time = `${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })} ${d.getFullYear()} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    setJobs((list) => [{ id, time, type: 'Manual backup (simulation)', status: 'Running', detail: 'Copying database and documents…' }, ...list]);
    log('Backup', 'Started backup', id);
    setTimeout(() => {
      setJobs((list) => list.map((j) => (j.id === id ? { ...j, status: 'Success', detail: 'Simulated full backup · 14.3 GB · nothing was copied.' } : j)));
      toast(`${id} finished · Success`);
    }, 1800);
  }, [jobs.length, log, toast]);

  const pending = useMemo(() => changes.filter((c) => c.status === 'Pending'), [changes]);

  const value = useMemo(
    () => ({ accounts, matrix, routes, policies, units, templates, jobs, changes, audit, pending, propose, decide, saveTemplate, simulateBackup, log, toast }),
    [accounts, matrix, routes, policies, units, templates, jobs, changes, audit, pending, propose, decide, saveTemplate, simulateBackup, log, toast],
  );

  return (
    <Ctx.Provider value={value}>
      <PageHeader
        icon={<RiShieldUserLine />}
        title="Administration"
        description="Access, policies and operational controls across your organization."
        actions={
          <>
            <TopbarButton label="Search">
              <RiSearch2Line />
            </TopbarButton>
            <TopbarButton label="Notifications">
              <RiNotification3Line />
            </TopbarButton>
            <Button onClick={() => router.push('/administration/workflows/reviews')}>
              Review change · <span key={pending.length} className="inline-block animate-[rise_250ms_ease-out_both] tabular-nums">{pending.length}</span>
            </Button>
          </>
        }
      />
      <div className="px-4 pb-10 sm:px-8">
        <nav aria-label="Administration sections" className="flex h-12 items-stretch gap-6 overflow-x-auto border-y border-stroke-soft-200">
          {TABS.map((t) => {
            const active = t.href === '/administration' ? pathname === t.href : pathname.startsWith(t.href);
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
                <span aria-hidden className={cn('absolute inset-x-0 -bottom-px h-0.5 bg-primary-base transition-transform duration-300 ease-out', active ? 'scale-x-100' : 'scale-x-0')} />
              </Link>
            );
          })}
        </nav>
        {children}
      </div>
      {message && (
        <div
          key={message.n}
          role="status"
          onAnimationEnd={() => setMessage(null)}
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-[toast_3s_ease-out_both] rounded-10 bg-text-strong-950 px-4 py-2.5 text-label-sm text-text-white-0 shadow-custom-md"
        >
          {message.text}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function AccessMenu({ children }: { children: ReactNode }) {
  return (
    <PayrollSubLayout
      items={[
        { label: 'User accounts', href: '/administration/access' },
        { label: 'Role & permissions', href: '/administration/access/roles' },
      ]}
    >
      {children}
    </PayrollSubLayout>
  );
}

export function WorkflowsMenu({ children }: { children: ReactNode }) {
  const { pending } = useAdmin();
  return (
    <PayrollSubLayout
      items={[
        { label: 'Approval routes', href: '/administration/workflows' },
        { label: 'Change reviews', href: '/administration/workflows/reviews', count: pending.length },
      ]}
    >
      {children}
    </PayrollSubLayout>
  );
}

export function ParametersMenu({ children }: { children: ReactNode }) {
  const { pending } = useAdmin();
  return (
    <PayrollSubLayout
      items={PARAMETER_MENU.map((m) => ({
        label: m.label,
        href: m.href,
        count: pending.filter((c) => c.patch.kind === 'policy' && c.patch.key === m.key).length,
      }))}
    >
      {children}
    </PayrollSubLayout>
  );
}

export function SystemMenu({ children }: { children: ReactNode }) {
  return (
    <PayrollSubLayout
      items={[
        { label: 'Audit', href: '/administration/system' },
        { label: 'Security & MFA', href: '/administration/system/security' },
        { label: 'Notification templates', href: '/administration/system/templates' },
        { label: 'Backup & recovery', href: '/administration/system/backup' },
      ]}
    >
      {children}
    </PayrollSubLayout>
  );
}
