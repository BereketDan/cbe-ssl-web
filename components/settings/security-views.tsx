'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { RiAddLine, RiCheckboxCircleFill, RiCheckLine, RiDownload2Line, RiEyeLine, RiEyeOffLine, RiFileCopyLine, RiShieldCheckLine } from '@remixicon/react';
import { downloadCsv } from '@/components/leave/leave-toolbar';
import { StatStrip } from '@/components/overview/stat-strip';
import { PaySection } from '@/components/payroll/payroll-shell';
import { CodeInput, DemoCodeHint, useCodeCheck } from '@/components/settings/code-input';
import { useSettings } from '@/components/settings/settings-shell';
import { Button, buttonClass } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatWith, METHOD_KINDS, type AuthMethod, type MethodKind, type SecurityEvent, type Session } from '@/lib/data/settings';
import { cn } from '@/lib/cn';

/* the four figures above every Security & MFA screen */
export function SecurityStats() {
  const { methods, sessions, recoveryCodes } = useSettings();
  return (
    <StatStrip
      items={[
        { label: 'MFA status', value: <span className={methods.length ? 'text-state-success' : 'text-state-error'}>{methods.length ? 'Enrolled' : 'Not enrolled'}</span> },
        { label: 'Authentication methods', value: String(methods.length) },
        { label: 'Active sessions', value: String(sessions.length) },
        { label: 'Recovery codes', value: recoveryCodes ? `${recoveryCodes.length} ready` : 'Not generated' },
      ]}
    />
  );
}

/* ——— Add Authentication Method Drawer: two steps, details then a code ——— */
function AddMethodDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { methods, addMethod } = useSettings();
  const [step, setStep] = useState<1 | 2>(1);
  const [kind, setKind] = useState<MethodKind>('Authenticator app');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');
  const code = useCodeCheck();

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setKind('Authenticator app');
    setLabel('');
    setError('');
    code.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function next(e: FormEvent) {
    e.preventDefault();
    if (step === 1) {
      const l = label.trim();
      if (l.length < 3) return setError('Give the device a name you’ll recognise, e.g. “Work phone”.');
      if (methods.some((m) => m.label.toLowerCase() === l.toLowerCase())) return setError('You already have a method with that name.');
      return setStep(2);
    }
    if (!code.check()) return;
    addMethod({ kind, label: label.trim() });
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add an authentication method"
      subtitle={`Step ${step} of 2 · ${step === 1 ? 'method' : 'verify'}`}
      footer={
        <>
          <Button variant="neutral-stroke" onClick={step === 1 ? onClose : () => setStep(1)}>
            {step === 1 ? 'Cancel' : 'Back'}
          </Button>
          <Button type="submit" form="add-method">
            {step === 1 ? 'Continue to verification' : 'Verify and add'}
          </Button>
        </>
      }
    >
      <form id="add-method" onSubmit={next} noValidate>
        <div aria-hidden className="h-0.5 bg-bg-weak-50">
          <div className={cn('h-full bg-primary-base transition-[width] duration-300 ease-out', step === 1 ? 'w-1/2' : 'w-full')} />
        </div>
        {step === 1 ? (
          <div key="s1" className="flex animate-[rise_250ms_ease-out_both] flex-col gap-3 p-5">
            <label className="flex flex-col gap-1 text-label-sm text-text-strong-950">
              Method
              <Select options={METHOD_KINDS} value={kind} onChange={(e) => setKind(e.target.value as MethodKind)} />
            </label>
            <Input
              label="Device label"
              autoFocus
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                setError('');
              }}
              placeholder="For example, work phone..."
              invalid={!!error}
              hint={error}
            />
          </div>
        ) : (
          <div key="s2" className="flex animate-[rise_250ms_ease-out_both] flex-col gap-3 p-5">
            <p className="text-paragraph-sm text-text-sub-600">
              {kind === 'Authenticator app' ? `Open your authenticator on “${label}” and enter the 6-digit code it shows.` : kind === 'SMS to work phone' ? 'Enter the 6-digit code sent to your work phone.' : 'Touch your security key, then enter the 6-digit code shown.'}
            </p>
            <CodeInput value={code.code} onChange={code.setCode} invalid={!!code.error} />
            {code.error ? <p className="text-paragraph-xs text-state-error">{code.error}</p> : <DemoCodeHint />}
          </div>
        )}
      </form>
    </Drawer>
  );
}

/* ——— Change Password Drawer ——— */
function strength(p: string) {
  let s = 0;
  if (p.length >= 12) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}
const STRENGTH = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];

function PasswordDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { changePassword } = useSettings();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const code = useCodeCheck();

  useEffect(() => {
    if (!open) return;
    setForm({ current: '', next: '', confirm: '' });
    setErrors({});
    setShow(false);
    code.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const s = strength(form.next);

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (form.current.length < 8) next.current = 'Enter your current password.';
    if (form.next.length < 12) next.next = 'Use at least 12 characters.';
    else if (s < 3) next.next = 'Mix upper and lower case, a number and a symbol.';
    else if (form.next === form.current) next.next = 'The new password must be different.';
    if (form.confirm !== form.next) next.confirm = 'The passwords don’t match.';
    setErrors(next);
    const ok = code.check();
    if (Object.keys(next).length || !ok) return;
    changePassword();
    onClose();
  }

  const field = (key: keyof typeof form, label: string) => (
    <Input
      label={label}
      type={show ? 'text' : 'password'}
      autoComplete={key === 'current' ? 'current-password' : 'new-password'}
      value={form[key]}
      onChange={(e) => {
        setForm({ ...form, [key]: e.target.value });
        setErrors((x) => ({ ...x, [key]: '' }));
      }}
      invalid={!!errors[key]}
      hint={errors[key]}
    />
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Change password"
      subtitle="Demo credentials only. No password is saved or sent."
      footer={
        <>
          <Button variant="neutral-stroke" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="change-password">
            Update password
          </Button>
        </>
      }
    >
      <form id="change-password" onSubmit={submit} noValidate className="flex flex-col gap-3 p-5">
        {field('current', 'Current password')}
        {field('next', 'New password')}
        <div aria-hidden={!form.next} className={cn('-mt-1 transition-opacity duration-200', form.next ? 'opacity-100' : 'opacity-0')}>
          <div className="flex gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors duration-300', i < s ? (s <= 1 ? 'bg-state-error' : s === 2 ? 'bg-state-warning' : 'bg-state-success') : 'bg-bg-soft-200')} />
            ))}
          </div>
          <p className="mt-1 text-paragraph-xs text-text-sub-600">{STRENGTH[s]}</p>
        </div>
        {field('confirm', 'Confirm password')}
        <button type="button" onClick={() => setShow((v) => !v)} className="flex items-center gap-1 self-start text-label-xs text-text-sub-600 hover:text-text-strong-950">
          {show ? <RiEyeOffLine className="size-4" /> : <RiEyeLine className="size-4" />}
          {show ? 'Hide passwords' : 'Show passwords'}
        </button>
        <div className="flex flex-col gap-2 pt-2">
          <p className="text-label-sm text-text-strong-950">Verification code</p>
          <CodeInput value={code.code} onChange={code.setCode} invalid={!!code.error} autoFocus={false} />
          {code.error ? <p className="text-paragraph-xs text-state-error">{code.error}</p> : <DemoCodeHint />}
        </div>
      </form>
    </Drawer>
  );
}

/* ——— Recovery Codes / Generate Recovery Set Verification Drawer ———
   Verify with a code, then the ten codes appear once: copy or download. */
function RecoveryDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { recoveryCodes, generateCodes, toast } = useSettings();
  const [codes, setCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);
  const code = useCodeCheck();

  useEffect(() => {
    if (!open) return;
    setCodes(null);
    setCopied(false);
    code.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function verify(e: FormEvent) {
    e.preventDefault();
    if (!code.check()) return;
    setCodes(generateCodes());
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={codes ? 'Your recovery codes' : 'Generate a recovery set'}
      subtitle={codes ? 'Each code works once. Store them somewhere safe.' : recoveryCodes ? 'This replaces your current set; the old codes stop working.' : 'Use these if you lose your authenticator.'}
      footer={
        codes ? (
          <Button onClick={onClose}>
            <RiCheckLine />
            I’ve saved them
          </Button>
        ) : (
          <>
            <Button variant="neutral-stroke" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form="recovery-verify">
              Verify and generate
            </Button>
          </>
        )
      }
    >
      {codes ? (
        <div className="flex flex-col gap-4 p-5">
          <ol className="grid grid-cols-2 gap-2">
            {codes.map((c, i) => (
              <li key={c} className="animate-[rise_250ms_ease-out_both] rounded-lg bg-bg-weak-50 px-3 py-2 text-center font-mono text-[14px] tracking-wider text-text-strong-950" style={{ animationDelay: `${i * 40}ms` }}>
                {c}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="neutral-stroke"
              size="sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(codes.join('\n'));
                  setCopied(true);
                  toast('Recovery codes copied');
                } catch {
                  toast('Copy isn’t allowed here; use Download instead');
                }
              }}
            >
              {copied ? <RiCheckLine /> : <RiFileCopyLine />}
              {copied ? 'Copied' : 'Copy all'}
            </Button>
            <Button variant="neutral-stroke" size="sm" onClick={() => downloadCsv('cbe-recovery-codes.csv', ['Recovery code'], codes.map((c) => [c]))}>
              <RiDownload2Line />
              Download
            </Button>
          </div>
          <p className="text-paragraph-xs text-text-soft-400">Example codes for the demo; they don’t unlock anything.</p>
        </div>
      ) : (
        <form id="recovery-verify" onSubmit={verify} noValidate className="flex flex-col gap-3 p-5">
          <p className="text-paragraph-sm text-text-sub-600">Confirm it’s you with a code from your authenticator.</p>
          <CodeInput value={code.code} onChange={code.setCode} invalid={!!code.error} />
          {code.error ? <p className="text-paragraph-xs text-state-error">{code.error}</p> : <DemoCodeHint />}
        </form>
      )}
    </Drawer>
  );
}

/* ——— Settings / Security and MFA / Enrolled Authenticator ——— */
export function SignInView() {
  const { methods, removeMethod, makePrimary, passwordChanged, recoveryCodes, preferences } = useSettings();
  const [adding, setAdding] = useState(false);
  const [password, setPassword] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [removing, setRemoving] = useState<AuthMethod | null>(null);

  const columns: Column<AuthMethod>[] = [
    { key: 'm', header: 'Method', width: 200, sort: (m) => m.kind, render: (m) => <span className="text-label-sm text-text-strong-950">{m.kind}</span> },
    { key: 'l', header: 'Device label', width: 200, sort: (m) => m.label, render: (m) => <span className="truncate">{m.label}</span> },
    { key: 'a', header: 'Added', width: 140, sort: (m) => m.added, render: (m) => <span className="tabular-nums">{formatWith(preferences, new Date(m.added), false)}</span> },
    {
      key: 'p',
      header: 'Priority',
      width: 140,
      render: (m) =>
        m.primary ? (
          <span className="rounded-md bg-[#F7E8F4] px-2 py-0.5 text-subheading-2xs uppercase text-primary-darker">Primary</span>
        ) : (
          <RowLink label={`Make ${m.label} primary`} onClick={() => makePrimary(m.id)}>
            Make primary
          </RowLink>
        ),
    },
    { key: 'x', header: '', width: 80, align: 'end', render: (m) => <RowLink label={`Remove ${m.label}`} onClick={() => setRemoving(m)}>Remove</RowLink> },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PaySection
        title="Authentication methods"
        action={
          <Button size="sm" onClick={() => setAdding(true)}>
            <RiAddLine />
            Add method
          </Button>
        }
      >
        <DataTable label="Authentication methods" columns={columns} rows={methods} rowKey={(m) => m.id} empty="No methods. Add one to keep MFA working." minWidth={720} pageSize={6} />
      </PaySection>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="animate-[rise_400ms_ease-out_both] rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200">
          <h2 className="text-label-md text-text-strong-950">Password</h2>
          <p className="mt-3 text-paragraph-sm text-text-sub-600">
            Last changed: <span key={passwordChanged} className="inline-block animate-[rise_250ms_ease-out_both] text-label-sm text-text-strong-950">{formatWith(preferences, new Date(passwordChanged), false)}</span>
          </p>
          <p className="mt-1 text-paragraph-xs text-text-soft-400">Demo credentials only. No password is saved or sent.</p>
          <Button variant="neutral-stroke" size="sm" className="mt-4" onClick={() => setPassword(true)}>
            Change password
          </Button>
        </section>
        <section className="animate-[rise_400ms_ease-out_both] rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200" style={{ animationDelay: '60ms' }}>
          <h2 className="text-label-md text-text-strong-950">Account recovery</h2>
          <dl className="mt-3 flex justify-between gap-3 text-paragraph-sm">
            <dt className="text-text-sub-600">Account access</dt>
            <dd className="text-label-sm text-text-strong-950">Assigned entity</dd>
          </dl>
          <p className="mt-1 flex items-center gap-1.5 text-paragraph-xs text-text-soft-400">
            {recoveryCodes ? <RiCheckboxCircleFill className="size-4 text-state-success" /> : null}
            {recoveryCodes ? `${recoveryCodes.length} recovery codes ready.` : 'Generate example recovery codes after enrolling MFA.'}
          </p>
          <Button variant="neutral-stroke" size="sm" className="mt-4" onClick={() => setRecovery(true)} disabled={!methods.length} title={!methods.length ? 'Add an authentication method first' : undefined}>
            {recoveryCodes ? 'Regenerate codes' : 'Generate codes'}
          </Button>
        </section>
      </div>

      <AddMethodDrawer open={adding} onClose={() => setAdding(false)} />
      <PasswordDrawer open={password} onClose={() => setPassword(false)} />
      <RecoveryDrawer open={recovery} onClose={() => setRecovery(false)} />

      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={removing ? `Remove ${removing.label}?` : ''}
        description={methods.length === 1 ? 'This is your only method. MFA is required, so you’ll be asked to add a new one before your next sign-in.' : removing?.primary ? 'Your next method becomes primary.' : 'You can add it again later.'}
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setRemoving(null)}>
              Keep it
            </Button>
            <Button
              className="bg-state-error hover:bg-state-error/90"
              onClick={() => {
                if (removing) removeMethod(removing.id);
                setRemoving(null);
              }}
            >
              Remove
            </Button>
          </>
        }
      />
    </div>
  );
}

/* ——— Settings / Sessions and Devices / Active Device List and the
   Verification Drawer (End all other sessions asks for a code) ——— */
export function SessionsView() {
  const { sessions, endSession, endOthers, preferences } = useSettings();
  const [verify, setVerify] = useState(false);
  const code = useCodeCheck();
  const others = sessions.filter((s) => !s.current).length;

  useEffect(() => {
    if (verify) code.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verify]);

  const columns: Column<Session>[] = [
    { key: 'd', header: 'Device', width: 160, sort: (s) => s.device, render: (s) => <span className="text-label-sm text-text-strong-950">{s.device}</span> },
    { key: 'c', header: 'Connection', width: 200, render: (s) => <span className="truncate">{s.connection}</span> },
    { key: 'l', header: 'Last active', width: 190, sort: (s) => s.lastActive, render: (s) => <span className="tabular-nums">{s.current ? 'Now' : formatWith(preferences, new Date(s.lastActive))}</span> },
    { key: 's', header: 'Status', width: 120, render: () => <StatusBadge status="Active" /> },
    {
      key: 'x',
      header: '',
      width: 190,
      align: 'end',
      render: (s) =>
        s.current ? (
          <span className="flex items-center gap-1 text-label-xs text-text-sub-600">
            <RiShieldCheckLine className="size-4 text-state-success" />
            Current session protected
          </span>
        ) : (
          <RowLink label={`End session on ${s.device}`} onClick={() => endSession(s.id)}>
            End session
          </RowLink>
        ),
    },
  ];

  return (
    <PaySection
      title="Sessions & devices"
      action={
        <Button size="sm" variant="neutral-stroke" disabled={!others} onClick={() => setVerify(true)}>
          End all other sessions
        </Button>
      }
    >
      <DataTable label="Active sessions" columns={columns} rows={sessions} rowKey={(s) => s.id} minWidth={820} pageSize={preferences.rowsPerPage} />

      <Drawer
        open={verify}
        onClose={() => setVerify(false)}
        title="Verify it’s you"
        subtitle={`Ends ${others} other session${others === 1 ? '' : 's'}. Those devices will need to sign in again.`}
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setVerify(false)}>
              Cancel
            </Button>
            <Button type="submit" form="end-sessions">
              Verify and end sessions
            </Button>
          </>
        }
      >
        <form
          id="end-sessions"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!code.check()) return;
            endOthers();
            setVerify(false);
          }}
          className="flex flex-col gap-3 p-5"
        >
          <p className="text-paragraph-sm text-text-sub-600">Enter the code from your work authenticator.</p>
          <CodeInput value={code.code} onChange={code.setCode} invalid={!!code.error} />
          {code.error ? <p className="text-paragraph-xs text-state-error">{code.error}</p> : <DemoCodeHint />}
        </form>
        <DrawerSection label="Sessions that will end" />
        <ul className="flex flex-col gap-2 p-5">
          {sessions
            .filter((s) => !s.current)
            .map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-lg bg-bg-weak-50 px-3 py-2 text-paragraph-sm">
                <span className="text-text-strong-950">{s.device}</span>
                <span className="text-text-sub-600">{s.connection}</span>
              </li>
            ))}
        </ul>
      </Drawer>
    </PaySection>
  );
}

/* ——— Settings / Security Activity / Unsuccessful Sign In ———
   Search (⌘1), Status filter, Export filtered CSV and Details. The
   Overview's Inspect links here with that entry open. */
export function ActivityView() {
  const params = useSearchParams();
  const { activity, preferences } = useSettings();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('Status');
  const [open, setOpen] = useState<SecurityEvent | null>(() => activity.find((a) => a.id === params.get('open')) ?? null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activity.filter((a) => (status === 'Status' || a.result === status) && (!q || `${a.activity} ${a.device} ${a.detail}`.toLowerCase().includes(q)));
  }, [activity, query, status]);

  const columns: Column<SecurityEvent>[] = [
    { key: 'w', header: 'When', width: 180, sort: (a) => a.at, render: (a) => <span className="tabular-nums">{formatWith(preferences, new Date(a.at))}</span> },
    { key: 'a', header: 'Activity', width: 200, sort: (a) => a.activity, render: (a) => <span className="truncate text-label-sm text-text-strong-950">{a.activity}</span> },
    { key: 'r', header: 'Result', width: 120, sort: (a) => a.result, render: (a) => <StatusBadge status={a.result === 'Failed' ? 'Failed' : 'Completed'} /> },
    { key: 'd', header: 'Device / network', width: 230, render: (a) => <span className="truncate">{a.device}</span> },
    { key: 'x', header: '', width: 70, align: 'end', render: (a) => <RowLink label={`Details of ${a.activity}`} onClick={() => setOpen(a)}>Details</RowLink> },
  ];

  return (
    <PaySection title="Your activity">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, reference or keywords.." aria-label="Search activity" className="min-w-[220px] flex-1 sm:max-w-[400px]" />
        <div className="ml-auto flex gap-3">
          <Select size="sm" options={['Status', 'Success', 'Failed']} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className="w-[130px]" />
          <button
            type="button"
            onClick={() => downloadCsv('security-activity.csv', ['When', 'Activity', 'Result', 'Device / network', 'Detail'], rows.map((a) => [formatWith(preferences, new Date(a.at)), a.activity, a.result, a.device, a.detail]))}
            className={buttonClass({ variant: 'neutral-stroke', size: 'sm' })}
          >
            <RiDownload2Line />
            Export filtered CSV
          </button>
        </div>
      </div>
      <div className="mt-4">
        <DataTable label="Security activity" columns={columns} rows={rows} rowKey={(a) => a.id} onRowClick={setOpen} empty="No matching records." minWidth={800} pageSize={preferences.rowsPerPage} />
      </div>

      <Dialog open={!!open} onClose={() => setOpen(null)} title={open?.activity ?? ''} description={open ? `${formatWith(preferences, new Date(open.at))} · ${open.device}` : ''}>
        {open && (
          <div className="flex flex-col gap-3">
            <StatusBadge status={open.result === 'Failed' ? 'Failed' : 'Completed'} />
            <p className="text-paragraph-sm text-text-sub-600">{open.detail}</p>
            {open.result === 'Failed' && <p className="text-paragraph-xs text-text-soft-400">Not you? Change your password and end other sessions.</p>}
          </div>
        )}
      </Dialog>
    </PaySection>
  );
}
