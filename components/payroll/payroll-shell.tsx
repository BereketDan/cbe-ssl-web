'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { RiNotification3Line, RiSearch2Line, RiWalletLine } from '@remixicon/react';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import {
  APPROVERS,
  INPUT_SOURCES,
  initialInputs,
  initialRates,
  payEmployees,
  payLine,
  RUN,
  stamp,
  totals,
  type FxRate,
  type HistoryEntry,
  type InputSource,
  type InputStatus,
  type PayEmployee,
  type PayInput,
  type PayLine,
  type RunStatus,
} from '@/lib/data/payroll';
import { cn } from '@/lib/cn';

/* Shared state for every Payroll tab, so resolving an issue, approving an
   input or approving the run shows on the other tabs straight away.
   Sample data only; it resets on reload.

   The run follows the file's four steps: Draft → In review → Verified →
   Approved. Changing inputs while In review sends it back to Draft (a new
   version); once Verified, inputs are locked until it is returned. */
export type OutputKey = 'bank' | 'gl' | 'statutory' | 'payslips';
export type OutputRecord = { key: OutputKey; label: string; at: string; by: string; scope: string };
export type Issue = { id: string; issue: string; employee: PayEmployee; severity: 'Blocking' | 'Warning'; next: string };

type PayrollState = {
  employees: PayEmployee[];
  inputs: PayInput[];
  lines: PayLine[];
  sum: ReturnType<typeof totals>;
  issues: Issue[];
  pendingChecks: number;
  awaitingImport: number;
  status: RunStatus;
  version: number;
  locked: boolean;
  history: HistoryEntry[];
  checklist: boolean[];
  outputs: Record<OutputKey, boolean>;
  outputHistory: OutputRecord[];
  payment: { ref: string; at: string } | null;
  remittance: { paye: string | null; nsif: string | null };
  rates: FxRate[];
  rate: FxRate | undefined;
};

type PayrollActions = {
  resolvePayment: (employeeId: string, account: string) => void;
  addInput: (input: Omit<PayInput, 'ref' | 'status'>) => string;
  setInputStatus: (ref: string, status: InputStatus) => void;
  tick: (i: number, value: boolean) => void;
  submitForReview: () => void;
  verify: () => void;
  approve: () => void;
  returnForCorrection: (note: string) => void;
  generate: (key: OutputKey, label: string) => void;
  recordPayment: (ref: string) => void;
  confirmRemittance: (kind: 'paye' | 'nsif', ref: string) => void;
  addRate: (rate: Omit<FxRate, 'id' | 'status' | 'maker' | 'pair'>) => void;
  decideRate: (id: string, approve: boolean) => void;
  toast: (message: string) => void;
};

const Ctx = createContext<(PayrollState & PayrollActions) | null>(null);

export function usePayroll() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePayroll must be used inside the Payroll layout');
  return ctx;
}

const TABS = [
  { label: 'Overview', href: '/payroll' },
  { label: 'Payroll runs', href: '/payroll/run' },
  { label: 'Inputs', href: '/payroll/inputs' },
  { label: 'Statutory', href: '/payroll/statutory' },
  { label: 'Payslips', href: '/payroll/payslips' },
  { label: 'FX register', href: '/payroll/fx' },
];

export const ME = 'Dawit Getachew';
export const FX_CHECKER = 'Martha · Internal Control';
const PREFIX: Record<InputSource, string> = { compensation: 'CP', overtime: 'OT', recurring: 'RD', arrears: 'AR', unpaid: 'UL', settlement: 'ST' };

export function PayrollShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [employees, setEmployees] = useState(payEmployees);
  const [inputs, setInputs] = useState(initialInputs);
  const [status, setStatus] = useState<RunStatus>('Draft');
  const [version, setVersion] = useState(RUN.version);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [checklist, setChecklist] = useState([false, false, false]);
  const [outputs, setOutputs] = useState<Record<OutputKey, boolean>>({ bank: false, gl: false, statutory: false, payslips: false });
  const [outputHistory, setOutputHistory] = useState<OutputRecord[]>([]);
  const [payment, setPayment] = useState<PayrollState['payment']>(null);
  const [remittance, setRemittance] = useState<PayrollState['remittance']>({ paye: null, nsif: null });
  const [rates, setRates] = useState(initialRates);
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);

  const toast = useCallback((text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 })), []);
  const log = useCallback((action: string, who: string, note?: string) => setHistory((h) => [{ at: stamp(), who, action, note }, ...h]), []);

  const lines = useMemo(() => employees.map((e) => payLine(e, inputs)), [employees, inputs]);
  const sum = useMemo(() => totals(lines), [lines]);
  const issues = useMemo<Issue[]>(
    () =>
      employees
        .filter((e) => !e.bankAccount)
        .map((e) => ({ id: `PAY-${e.id}`, issue: 'Missing payment details', employee: e, severity: 'Blocking', next: 'Verify source payment record' })),
    [employees],
  );
  const pendingChecks = inputs.filter((i) => i.status === 'Pending').length;
  const awaitingImport = inputs.filter((i) => i.status === 'Awaiting import').length;
  const locked = status === 'Verified' || status === 'Approved';
  const rate = rates.find((r) => r.status === 'Approved');

  /* any change to pay while In review starts a new draft version */
  const touched = useCallback(
    (what: string) => {
      if (status !== 'In review') return;
      setStatus('Draft');
      setVersion((v) => v + 1);
      setChecklist([false, false, false]);
      log('Returned to draft', 'System', `${what} changed during review`);
    },
    [status, log],
  );

  const resolvePayment = useCallback(
    (employeeId: string, account: string) => {
      setEmployees((list) => list.map((e) => (e.id === employeeId ? { ...e, bankAccount: account } : e)));
      touched('Payment details');
      toast('Payment details verified');
    },
    [touched, toast],
  );

  const addInput = useCallback<PayrollActions['addInput']>(
    (input) => {
      const prefix = PREFIX[input.source];
      const n = inputs.filter((i) => i.source === input.source).length + 1;
      const ref = `SS-${prefix}${String(n).padStart(2, '0')}`;
      setInputs((list) => [{ ...input, ref, status: input.source === 'unpaid' ? 'Awaiting import' : 'Pending' }, ...list]);
      toast(`${ref} added · waiting for review`);
      return ref;
    },
    [inputs, toast],
  );

  const setInputStatus = useCallback(
    (ref: string, next: InputStatus) => {
      setInputs((list) => list.map((i) => (i.ref === ref ? { ...i, status: next } : i)));
      if (next === 'Approved' || next === 'Imported') touched('An input');
      toast(`${ref} ${next.toLowerCase()}`);
    },
    [touched, toast],
  );

  const tick = useCallback((i: number, value: boolean) => setChecklist((c) => c.map((x, j) => (j === i ? value : x))), []);

  const submitForReview = useCallback(() => {
    setStatus('In review');
    log('Submitted for review', APPROVERS.maker);
    toast('Run submitted for review');
  }, [log, toast]);

  const verify = useCallback(() => {
    setStatus('Verified');
    log('Verified', APPROVERS.reviewer, 'Register, variance, inputs and configuration checked');
    toast('Run verified · ready for approval');
  }, [log, toast]);

  const approve = useCallback(() => {
    setStatus('Approved');
    log('Approved payroll', APPROVERS.approver);
    toast('Payroll approved · outputs can be released');
  }, [log, toast]);

  const returnForCorrection = useCallback(
    (note: string) => {
      setStatus('Draft');
      setVersion((v) => v + 1);
      setChecklist([false, false, false]);
      setOutputs({ bank: false, gl: false, statutory: false, payslips: false });
      log('Returned for correction', status === 'Verified' ? APPROVERS.approver : APPROVERS.reviewer, note);
      toast('Run returned for correction');
    },
    [status, log, toast],
  );

  const generate = useCallback(
    (key: OutputKey, label: string) => {
      setOutputs((o) => ({ ...o, [key]: true }));
      setOutputHistory((h) => [{ key, label, at: stamp(), by: ME, scope: `${RUN.period} · All` }, ...h]);
      toast(key === 'payslips' ? `${sum.headcount} payslips published` : `${label} generated`);
    },
    [sum.headcount, toast],
  );

  const recordPayment = useCallback(
    (ref: string) => {
      setPayment({ ref, at: stamp() });
      log('Payment reference recorded', ME, ref);
      toast(`Payment recorded · ${ref}`);
    },
    [log, toast],
  );

  const confirmRemittance = useCallback(
    (kind: 'paye' | 'nsif', ref: string) => {
      setRemittance((r) => ({ ...r, [kind]: ref }));
      toast(`${kind === 'paye' ? 'NRA PAYE' : 'NSIF'} remittance confirmed · ${ref}`);
    },
    [toast],
  );

  const addRate = useCallback<PayrollActions['addRate']>(
    (r) => {
      setRates((list) => [{ ...r, id: `FX-${list.length + 1}`, pair: 'USD / SSP', maker: ME, status: 'Pending' }, ...list]);
      toast('Rate added · a second person must approve it');
    },
    [toast],
  );

  const decideRate = useCallback(
    (id: string, ok: boolean) => {
      const target = rates.find((r) => r.id === id);
      if (!target || target.status !== 'Pending') return;
      /* maker / checker: whoever entered a rate can't approve it. In the demo
         you're the maker, so the decision is recorded for the checker. */
      const by = target.maker === ME ? FX_CHECKER : ME;
      setRates((list) =>
        list.map((r) => {
          if (r.id === id) return { ...r, status: ok ? 'Approved' : 'Rejected' };
          if (ok && r.status === 'Approved') return { ...r, status: 'Superseded' };
          return r;
        }),
      );
      log(ok ? 'FX rate approved' : 'FX rate rejected', by, `${target.pair} ${target.rate} from ${target.effective}`);
      if (ok) touched('The FX rate');
      toast(ok ? `Rate approved by ${by} · the run now uses it` : `Rate rejected by ${by}`);
    },
    [rates, log, touched, toast],
  );

  const value = useMemo(
    () => ({
      employees, inputs, lines, sum, issues, pendingChecks, awaitingImport, status, version, locked, history, checklist, outputs, outputHistory, payment, remittance, rates, rate,
      resolvePayment, addInput, setInputStatus, tick, submitForReview, verify, approve, returnForCorrection, generate, recordPayment, confirmRemittance, addRate, decideRate, toast,
    }),
    [
      employees, inputs, lines, sum, issues, pendingChecks, awaitingImport, status, version, locked, history, checklist, outputs, outputHistory, payment, remittance, rates, rate,
      resolvePayment, addInput, setInputStatus, tick, submitForReview, verify, approve, returnForCorrection, generate, recordPayment, confirmRemittance, addRate, decideRate, toast,
    ],
  );

  return (
    <Ctx.Provider value={value}>
      <PageHeader
        icon={<RiWalletLine />}
        title="Payroll"
        description="Prepare, verify and release payroll across your workforce."
        actions={
          <>
            <TopbarButton label="Search">
              <RiSearch2Line />
            </TopbarButton>
            <TopbarButton label="Notifications">
              <RiNotification3Line />
            </TopbarButton>
          </>
        }
      />
      <div className="px-4 pb-10 sm:px-8">
        <nav aria-label="Payroll sections" className="flex h-12 items-stretch gap-6 overflow-x-auto border-y border-stroke-soft-200">
          {TABS.map((t) => {
            const active = t.href === '/payroll' ? pathname === t.href : pathname.startsWith(t.href);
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
                  className={cn('absolute inset-x-0 -bottom-px h-0.5 bg-primary-base transition-transform duration-300 ease-out', active ? 'scale-x-100' : 'scale-x-0')}
                />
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

/* "SELECT MENU": the file's left list inside Payroll runs, Inputs and
   Statutory (about 190px, 12px from the tab line). On narrow screens it
   becomes a row of pills above the content. */
export function PayrollSubLayout({ items, children }: { items: { label: string; href: string; count?: number }[]; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:gap-6">
      <nav aria-label="Select menu" className="shrink-0 lg:w-[190px]">
        <p className="hidden px-2 pb-2 pt-1 text-subheading-xs uppercase text-text-soft-400 lg:block">Select menu</p>
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href} className="shrink-0">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-9 items-center justify-between gap-2 rounded-lg px-3 text-label-sm outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40',
                    active ? 'bg-bg-weak-50 text-text-strong-950' : 'text-text-sub-600 hover:bg-bg-weak-50 hover:text-text-strong-950',
                  )}
                >
                  <span className="whitespace-nowrap">{item.label}</span>
                  {!!item.count && (
                    <span className="flex h-5 min-w-5 animate-[rise_250ms_ease-out_both] items-center justify-center rounded-full bg-[#F7E8F4] px-1.5 text-label-xs text-primary-darker">{item.count}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div key={pathname} className="min-w-0 flex-1 animate-[rise_350ms_ease-out_both] pt-1">
        {children}
      </div>
    </div>
  );
}

export function RunMenu({ children }: { children: ReactNode }) {
  const { issues, pendingChecks } = usePayroll();
  return (
    <PayrollSubLayout
      items={[
        { label: 'Inputs & exceptions', href: '/payroll/run', count: issues.length + pendingChecks },
        { label: 'Pay register', href: '/payroll/run/register' },
        { label: 'Variance', href: '/payroll/run/variance' },
        { label: 'Verification', href: '/payroll/run/verification' },
        { label: 'Approvals', href: '/payroll/run/approvals' },
        { label: 'Outputs', href: '/payroll/run/outputs' },
      ]}
    >
      {children}
    </PayrollSubLayout>
  );
}

export function InputsMenu({ children }: { children: ReactNode }) {
  const { inputs } = usePayroll();
  return (
    <PayrollSubLayout
      items={INPUT_SOURCES.map((s) => ({
        label: s.label,
        href: s.path,
        count: inputs.filter((i) => i.source === s.source && (i.status === 'Pending' || i.status === 'Awaiting import')).length,
      }))}
    >
      {children}
    </PayrollSubLayout>
  );
}

export function StatutoryMenu({ children }: { children: ReactNode }) {
  return (
    <PayrollSubLayout
      items={[
        { label: 'NRA PAYE', href: '/payroll/statutory' },
        { label: 'NSIF contribution', href: '/payroll/statutory/nsif' },
      ]}
    >
      {children}
    </PayrollSubLayout>
  );
}

/* the 16px section title row used across Payroll */
export function PaySection({ title, action, children, className }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h2 className="text-label-md text-text-strong-950">{title}</h2>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/* the purple "Open run >" style link */
export function ArrowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-0.5 rounded text-label-sm text-primary-base outline-none transition duration-200 ease-out hover:text-primary-darker focus-visible:ring-2 focus-visible:ring-primary-base/40"
    >
      {children}
      <span aria-hidden className="transition-transform duration-200 ease-out group-hover:translate-x-0.5">
        ›
      </span>
    </Link>
  );
}
