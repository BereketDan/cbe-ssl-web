'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { RiNotification3Line, RiSearch2Line, RiSettings2Line } from '@remixicon/react';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import { PayrollSubLayout } from '@/components/payroll/payroll-shell';
import { loadPreferences, savePreferences } from '@/components/settings/preferences';
import { Button } from '@/components/ui/button';
import {
  DEFAULT_EVENTS,
  DEFAULT_PREFERENCES,
  initialEvents,
  initialMethods,
  initialProfile,
  initialRequests,
  initialSessions,
  PASSWORD_CHANGED,
  type AuthMethod,
  type ChangeRequest,
  type EventGroup,
  type Preferences,
  type ProfileField,
  type SecurityEvent,
  type Session,
} from '@/lib/data/settings';
import { cn } from '@/lib/cn';

/* Shared state for the Settings tabs. Preferences are saved in this
   browser and survive a reload; everything else is sample data that
   resets. Security actions add to Security activity so you can see them. */
type SettingsContext = {
  preferences: Preferences;
  setPreferences: (p: Preferences) => void;
  events: EventGroup[];
  setEvents: (e: EventGroup[]) => void;
  cadence: string;
  setCadence: (c: string) => void;
  methods: AuthMethod[];
  addMethod: (m: Omit<AuthMethod, 'id' | 'added' | 'primary'>) => void;
  removeMethod: (id: string) => void;
  makePrimary: (id: string) => void;
  sessions: Session[];
  endSession: (id: string) => void;
  endOthers: () => void;
  activity: SecurityEvent[];
  record: (activity: string, detail: string, result?: SecurityEvent['result']) => void;
  passwordChanged: string;
  changePassword: () => void;
  recoveryCodes: string[] | null;
  generateCodes: () => string[];
  profile: ProfileField[];
  requests: ChangeRequest[];
  requestChange: (fields: ChangeRequest['fields'], effective: string) => void;
  decideRequest: (id: string, ok: boolean, note?: string) => void;
  toast: (message: string) => void;
};

const Ctx = createContext<SettingsContext | null>(null);

export function useSettings() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSettings must be used inside the Settings layout');
  return ctx;
}

const TABS = [
  { label: 'Overview', href: '/settings' },
  { label: 'My profile', href: '/settings/profile' },
  { label: 'Preferences', href: '/settings/preferences' },
  { label: 'Security & MFA', href: '/settings/security' },
  { label: 'Notifications', href: '/settings/notifications' },
];

const DEVICE = 'Edge · Windows / 10.20.xxx';

/* recovery codes come from the browser's secure random generator, never
   Math.random (which can be predicted) */
function makeCodes() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 characters, so % stays unbiased
  const bytes = crypto.getRandomValues(new Uint8Array(80));
  const pick = (start: number) => Array.from(bytes.slice(start, start + 4), (b) => chars[b % chars.length]).join('');
  return Array.from({ length: 10 }, (_, i) => `${pick(i * 8)}-${pick(i * 8 + 4)}`);
}

export function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [preferences, setPrefsState] = useState<Preferences>(DEFAULT_PREFERENCES);
  /* saved preferences load after the first render, so server and browser HTML match */
  useEffect(() => setPrefsState(loadPreferences()), []);
  const [events, setEvents] = useState(DEFAULT_EVENTS);
  const [cadence, setCadence] = useState('Daily');
  const [methods, setMethods] = useState(initialMethods);
  const [sessions, setSessions] = useState(initialSessions);
  const [activity, setActivity] = useState(initialEvents);
  const [passwordChanged, setPasswordChanged] = useState(PASSWORD_CHANGED);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [profile, setProfile] = useState(initialProfile);
  const [requests, setRequests] = useState(initialRequests);
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);

  const toast = useCallback((text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 })), []);
  const record = useCallback(
    (a: string, detail: string, result: SecurityEvent['result'] = 'Success') =>
      setActivity((list) => [{ id: `E-${list.length + 10}`, at: new Date().toISOString(), activity: a, result, device: DEVICE, detail }, ...list]),
    [],
  );

  const setPreferences = useCallback((p: Preferences) => {
    setPrefsState(p);
    savePreferences(p);
  }, []);

  const addMethod = useCallback<SettingsContext['addMethod']>(
    (m) => {
      setMethods((list) => [...list, { ...m, id: `M-${list.length + 2}`, added: new Date().toISOString().slice(0, 10), primary: list.length === 0 }]);
      record('MFA method added', `${m.kind} “${m.label}”.`);
      toast(`${m.label} added`);
    },
    [record, toast],
  );

  const removeMethod = useCallback(
    (id: string) => {
      setMethods((list) => {
        const gone = list.find((m) => m.id === id);
        const rest = list.filter((m) => m.id !== id);
        if (gone?.primary && rest[0]) rest[0] = { ...rest[0], primary: true };
        if (gone) record('MFA method removed', `${gone.kind} “${gone.label}”.`);
        return rest;
      });
      toast('Method removed');
    },
    [record, toast],
  );

  const makePrimary = useCallback((id: string) => setMethods((list) => list.map((m) => ({ ...m, primary: m.id === id }))), []);

  const endSession = useCallback(
    (id: string) => {
      setSessions((list) => {
        const s = list.find((x) => x.id === id);
        if (s) record('Session ended', `${s.device} · ${s.connection}.`);
        return list.filter((x) => x.id !== id);
      });
      toast('Session ended · that device is signed out');
    },
    [record, toast],
  );

  const endOthers = useCallback(() => {
    setSessions((list) => {
      const n = list.filter((s) => !s.current).length;
      if (n) record('Other sessions ended', `${n} device${n === 1 ? '' : 's'} signed out.`);
      return list.filter((s) => s.current);
    });
    toast('All other sessions ended');
  }, [record, toast]);

  const changePassword = useCallback(() => {
    setPasswordChanged(new Date().toISOString().slice(0, 10));
    record('Password changed', 'Changed from Settings › Security & MFA. Nothing was saved or sent (demo).');
    toast('Password updated');
  }, [record, toast]);

  const generateCodes = useCallback(() => {
    const codes = makeCodes();
    setRecoveryCodes(codes);
    record('Recovery codes generated', 'A new set of 10; any earlier set stops working.');
    return codes;
  }, [record]);

  const requestChange = useCallback<SettingsContext['requestChange']>(
    (fields, effective) => {
      const id = `PR-${String(requests.length + 11).padStart(4, '0')}`;
      setRequests((list) => [{ id, employee: 'Fiker Besufikad · EMP-001', fields, submitted: new Date().toISOString(), effective, status: 'Pending', mine: true }, ...list]);
      toast(`${id} sent to HR for review`);
    },
    [requests.length, toast],
  );

  const decideRequest = useCallback(
    (id: string, ok: boolean, note?: string) => {
      const r = requests.find((x) => x.id === id);
      if (!r) return;
      setRequests((list) => list.map((x) => (x.id === id ? { ...x, status: ok ? 'Approved' : 'Rejected', note } : x)));
      /* approving your own request (as HR in the demo) updates your profile */
      if (ok && r.mine) setProfile((p) => p.map((f) => { const c = r.fields.find((x) => x.label === f.label); return c ? { ...f, value: c.after } : f; }));
      toast(ok ? `${id} approved` : `${id} rejected`);
    },
    [requests, toast],
  );

  const value = useMemo(
    () => ({
      preferences, setPreferences, events, setEvents, cadence, setCadence, methods, addMethod, removeMethod, makePrimary, sessions, endSession, endOthers,
      activity, record, passwordChanged, changePassword, recoveryCodes, generateCodes, profile, requests, requestChange, decideRequest, toast,
    }),
    [
      preferences, setPreferences, events, cadence, methods, addMethod, removeMethod, makePrimary, sessions, endSession, endOthers,
      activity, record, passwordChanged, changePassword, recoveryCodes, generateCodes, profile, requests, requestChange, decideRequest, toast,
    ],
  );

  return (
    <Ctx.Provider value={value}>
      <PageHeader
        icon={<RiSettings2Line />}
        title="Settings"
        description="Your account, preferences and workspace readiness."
        actions={
          <>
            <TopbarButton label="Search">
              <RiSearch2Line />
            </TopbarButton>
            <TopbarButton label="Notifications">
              <RiNotification3Line />
            </TopbarButton>
            <Button onClick={() => router.push('/settings/profile')}>My profile</Button>
          </>
        }
      />
      <div className="px-4 pb-10 sm:px-8">
        <nav aria-label="Settings sections" className="flex h-12 items-stretch gap-6 overflow-x-auto border-y border-stroke-soft-200">
          {TABS.map((t) => {
            const active = t.href === '/settings' ? pathname === t.href : pathname.startsWith(t.href);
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

export function SecurityMenu({ children }: { children: ReactNode }) {
  const { sessions, activity } = useSettings();
  const failed = activity.filter((a) => a.result === 'Failed').length;
  return (
    <PayrollSubLayout
      items={[
        { label: 'Sign-in & MFA', href: '/settings/security' },
        { label: 'Sessions & devices', href: '/settings/security/sessions', count: sessions.filter((s) => !s.current).length },
        { label: 'Security activity', href: '/settings/security/activity', count: failed },
      ]}
    >
      {children}
    </PayrollSubLayout>
  );
}
