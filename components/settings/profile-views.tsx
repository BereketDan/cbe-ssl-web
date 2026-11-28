'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { RiCalendarCheckLine, RiErrorWarningFill, RiMailLine, RiPencilLine, RiUserLine } from '@remixicon/react';
import { StatStrip, trendCaption } from '@/components/overview/stat-strip';
import { DiffList, Textarea } from '@/components/admin/revision-drawer';
import { ArrowLink, PaySection } from '@/components/payroll/payroll-shell';
import { useSettings } from '@/components/settings/settings-shell';
import { DetailSection } from '@/components/employee/detail-section';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { SearchField } from '@/components/ui/search-field';
import { StatusBadge } from '@/components/ui/status-badge';
import { initialAccounts } from '@/lib/data/admin';
import { EDUCATION, formatWith, ME, SCOPE_FIGURES, WORK_EMAIL, type ChangeRequest, type SecurityEvent } from '@/lib/data/settings';
import { cn } from '@/lib/cn';

/* ——— Settings / Overview / Account and Workspace Readiness ———
   The figures cover the scope this person administers. MFA gaps and the
   review count come from the same lists as Administration and the review
   queue, so they agree. */
export function SettingsOverview() {
  const router = useRouter();
  const { methods, sessions, activity, cadence, requests, preferences } = useSettings();
  const gaps = initialAccounts.filter((a) => a.status === 'Active' && !a.mfa).length;
  const toReview = requests.filter((r) => r.status === 'Pending' && !r.mine).length;

  const priorities = [
    { icon: RiUserLine, tone: 'bg-[#E1F3FF] text-[#124B68]', title: `${gaps} active accounts without MFA`, text: 'Follow up before the next payroll approval cycle.', href: '/administration/access?mfa=gaps', action: 'Review' },
    { icon: RiCalendarCheckLine, tone: 'bg-[#E0FAEC] text-[#0B4627]', title: `${toReview} profile change${toReview === 1 ? '' : 's'} awaiting review`, text: 'Phone, address and emergency contact updates from staff.', href: '/settings/profile/review', action: 'Inspect' },
    { icon: RiMailLine, tone: 'bg-[#F7E8F4] text-primary-darker', title: `${SCOPE_FIGURES.unverifiedEmails} work email addresses unverified`, text: 'Payslips and alerts may not reach these accounts.', href: '/settings/notifications', action: 'View policy' },
  ];

  const recent = activity.slice(0, 3);
  const columns: Column<SecurityEvent>[] = [
    { key: 'w', header: 'When', width: 200, render: (e) => <span className="tabular-nums">{formatWith(preferences, new Date(e.at))}</span> },
    { key: 'a', header: 'Activity', width: 220, render: (e) => <span className="text-label-sm text-text-strong-950">{e.activity}</span> },
    { key: 'r', header: 'Result', width: 130, render: (e) => <StatusBadge status={e.result === 'Failed' ? 'Failed' : 'Completed'} /> },
    { key: 'd', header: 'Device / network', width: 260, render: (e) => <span className="truncate">{e.device}</span> },
    { key: 'x', header: '', width: 80, align: 'end', render: (e) => <RowLink label={`Inspect ${e.activity}`} onClick={() => router.push(`/settings/security/activity?open=${e.id}`)}>Inspect</RowLink> },
  ];

  return (
    <>
      <StatStrip
        items={[
          { label: 'Active accounts', value: (SCOPE_FIGURES.activeAccounts).toLocaleString('en-US'), caption: trendCaption('+12%', 'vs Last year', 'up') },
          { label: 'MFA enrollment gaps', value: String(gaps), caption: trendCaption('+2%', 'vs Last year', 'up') },
          { label: 'Incomplete contact records', value: SCOPE_FIGURES.incompleteContacts.toLocaleString('en-US') },
          { label: 'Profile changes to review', value: String(toReview) },
        ]}
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,1fr)]">
        <section className="animate-[rise_450ms_ease-out_both] rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200" style={{ animationDelay: '80ms' }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-label-md text-text-strong-950">Needs attention</h2>
              <p className="text-paragraph-sm text-text-sub-600">Prioritized across all branches in South Sudan</p>
            </div>
            <span className="rounded-md bg-[#F7E8F4] px-2 py-0.5 text-label-xs text-primary-darker">3 priorities</span>
          </div>
          <ul className="mt-4 divide-y divide-stroke-soft-200">
            {priorities.map((p) => (
              <li key={p.action} className="group flex items-center gap-3 py-3">
                <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full transition-transform duration-200 ease-out group-hover:scale-110', p.tone)}>
                  <p.icon className="size-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-label-sm text-text-strong-950">{p.title}</p>
                  <p className="text-paragraph-xs text-text-sub-600">{p.text}</p>
                </div>
                <ArrowLink href={p.href}>{p.action}</ArrowLink>
              </li>
            ))}
          </ul>
        </section>

        <section className="animate-[rise_450ms_ease-out_both] rounded-2xl p-5 ring-1 ring-inset ring-stroke-soft-200" style={{ animationDelay: '140ms' }}>
          <h2 className="text-label-md text-text-strong-950">Your account at a glance</h2>
          <p className="text-paragraph-sm text-text-sub-600">Monitoring values are demo fixtures.</p>
          <div className="mt-3 divide-y divide-stroke-soft-200">
            {[
              ['Account access', 'Assigned entity', '/settings/profile'],
              ['MFA methods', `${methods.length} enrolled · required`, '/settings/security'],
              ['Other active sessions', String(sessions.filter((s) => !s.current).length), '/settings/security/sessions'],
              ['Optional email cadence', `${cadence} · simulated`, '/settings/notifications'],
              ['Country / payroll currency', 'SS / SSP', '/settings/preferences'],
            ].map(([k, v, href]) => (
              <Link key={k} href={href} className="group flex items-center justify-between gap-3 py-2.5 text-paragraph-sm transition-[padding] duration-200 ease-out hover:pl-1">
                <span className="text-text-sub-600 group-hover:text-text-strong-950">{k}</span>
                <span className="text-right text-label-sm text-text-strong-950">{v}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <PaySection title="Your recent account activity" className="mt-8 animate-[rise_450ms_ease-out_both]" action={<ArrowLink href="/settings/security/activity">View all activity</ArrowLink>}>
        <DataTable label="Your recent account activity" columns={columns} rows={recent} rowKey={(e) => e.id} minWidth={820} pageSize={3} />
      </PaySection>
    </>
  );
}

/* ——— Settings / My Profile: the header, avatar and the three sub-tabs ——— */
const PROFILE_TABS = [
  { label: 'Profile details', href: '/settings/profile' },
  { label: 'My change requests', href: '/settings/profile/requests' },
  { label: 'Review queue', href: '/settings/profile/review' },
];

export function ProfileFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { requests } = useSettings();
  const counts: Record<string, number> = {
    '/settings/profile/requests': requests.filter((r) => r.mine && r.status === 'Pending').length,
    '/settings/profile/review': requests.filter((r) => !r.mine && r.status === 'Pending').length,
  };
  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={ME.name} size={64} className="animate-[rise_350ms_ease-out_both]" />
        <div className="min-w-0">
          <h2 className="text-label-lg text-text-strong-950">{ME.name}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-paragraph-sm text-text-sub-600">
            {ME.title}
            <span className="rounded-md bg-bg-weak-50 px-2 py-0.5 text-label-xs text-text-sub-600">{ME.id}</span>
          </p>
        </div>
      </div>
      <nav aria-label="My profile" className="mt-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-10 bg-bg-weak-50 p-1">
        {PROFILE_TABS.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-label-sm transition duration-200 ease-out',
                active ? 'bg-bg-white-0 text-text-strong-950 shadow-regular-xs' : 'text-text-soft-400 hover:text-text-sub-600',
              )}
            >
              {t.label}
              {!!counts[t.href] && <span className="flex size-5 items-center justify-center rounded-full bg-[#F7E8F4] text-label-xs text-primary-darker">{counts[t.href]}</span>}
            </Link>
          );
        })}
      </nav>
      <div key={pathname} className="mt-5 animate-[rise_300ms_ease-out_both]">
        {children}
      </div>
    </div>
  );
}

/* ——— Settings / My Profile / Fiker Besufikad Details ———
   Request change opens a drawer with the fields staff may change; HR
   reviews it in the Review queue before the profile updates. The file
   repeats "Department / branch · Operations" on every row; each row is
   its own field here. */
const PHONE = /^\+?[\d\s]{9,16}$/;

export function ProfileDetails() {
  const { profile, requests, requestChange } = useSettings();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [effective, setEffective] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const editable = profile.filter((f) => f.editable);
  const waiting = requests.find((r) => r.mine && r.status === 'Pending');
  const fields = editable.filter((f) => (draft[f.key] ?? f.value).trim() !== f.value).map((f) => ({ label: f.label, before: f.value, after: (draft[f.key] ?? f.value).trim() }));

  function start() {
    setDraft(Object.fromEntries(editable.map((f) => [f.key, f.value])));
    setEffective(new Date().toISOString().slice(0, 10));
    setErrors({});
    setOpen(true);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!fields.length) next.form = 'Change at least one field.';
    const phone = draft.phone?.trim();
    if (phone && !PHONE.test(phone)) next.phone = 'Use digits and spaces, e.g. +211 912 345 678.';
    if (draft.emergency !== undefined && draft.emergency.trim().length < 5) next.emergency = 'Give a name and a phone number.';
    if (!effective || effective < new Date().toISOString().slice(0, 10)) next.effective = 'Pick today or a later date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    requestChange(fields, effective);
    setOpen(false);
  }

  const personal = profile.filter((f) => f.section === 'personal');
  const contact = profile.filter((f) => f.section === 'contact');

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-paragraph-sm text-text-sub-600">Fields from your HR record. Changes to contact details go to HR for review.</p>
        <Button size="sm" variant="neutral-stroke" onClick={start} disabled={!!waiting} title={waiting ? `${waiting.id} is waiting for review` : undefined}>
          <RiPencilLine />
          Request change
        </Button>
      </div>
      {waiting && (
        <p className="mb-4 flex animate-[rise_250ms_ease-out_both] items-center gap-2 rounded-lg bg-[#FFF3EB] px-3 py-2 text-paragraph-xs text-[#C2540A]">
          <RiErrorWarningFill className="size-4 shrink-0" />
          {waiting.id} is with HR: {waiting.fields.map((f) => f.label).join(', ')}. <Link href="/settings/profile/requests" className="underline">See request</Link>
        </p>
      )}
      <div className="flex flex-col gap-2">
        <DetailSection title="Personal Information" defaultOpen items={personal.map((f) => ({ label: f.label, value: f.value }))} />
        <DetailSection title="Contact Details" defaultOpen items={contact.map((f) => ({ label: f.label, value: f.value }))} />
        <DetailSection title="Education Background" items={EDUCATION} />
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Request a profile change"
        subtitle="HR reviews it before your record changes."
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="profile-change">
              Submit for review
            </Button>
          </>
        }
      >
        <form id="profile-change" onSubmit={submit} noValidate>
          <div className="flex flex-col gap-3 p-5">
            {editable.map((f) => (
              <Input
                key={f.key}
                label={f.label}
                value={draft[f.key] ?? ''}
                onChange={(e) => {
                  setDraft({ ...draft, [f.key]: e.target.value });
                  setErrors((x) => ({ ...x, [f.key]: '', form: '' }));
                }}
                inputMode={f.key === 'phone' ? 'tel' : undefined}
                invalid={!!errors[f.key]}
                hint={errors[f.key]}
              />
            ))}
            <Input label="Work email" value={WORK_EMAIL} disabled hint="Bank-managed. Ask IT to change it." />
          </div>
          <DrawerSection label="Before / after" />
          <div className="p-5">
            <DiffList diff={fields.map((f) => ({ field: f.label, before: f.before, after: f.after }))} />
            {errors.form && <p className="mt-2 text-paragraph-xs text-state-error">{errors.form}</p>}
          </div>
          <div className="px-5 pb-5">
            <Input label="Effective from" type="date" min={new Date().toISOString().slice(0, 10)} value={effective} onChange={(e) => setEffective(e.target.value)} invalid={!!errors.effective} hint={errors.effective} />
          </div>
        </form>
      </Drawer>
    </>
  );
}

/* ——— Settings / My Change Requests (empty) and Profile Review Queue
   (Approved Phone Change) share one table. The review queue lets an HR
   reviewer approve or reject; your own requests can be approved there too
   in the demo, which updates your profile. */
function RequestsTable({ mine }: { mine: boolean }) {
  const { requests, decideRequest, preferences } = useSettings();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ChangeRequest | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => (mine ? r.mine : true) && (!q || `${r.id} ${r.employee} ${r.fields.map((f) => f.label).join(' ')}`.toLowerCase().includes(q)));
  }, [requests, mine, query]);

  const current = open ? requests.find((r) => r.id === open.id) ?? null : null;

  const columns: Column<ChangeRequest>[] = [
    {
      key: 'r',
      header: 'Request / employee',
      width: 212,
      sort: (r) => r.employee,
      render: (r) => (
        <span className="min-w-0">
          <span className="block truncate text-label-sm text-text-strong-950">{r.employee}</span>
          <span className="block text-paragraph-xs text-text-soft-400">{r.id}</span>
        </span>
      ),
    },
    { key: 'f', header: 'Changed fields', width: 203, render: (r) => <span className="truncate">{r.fields.map((f) => f.label).join(', ')}</span> },
    { key: 's', header: 'Submitted', width: 203, sort: (r) => r.submitted, render: (r) => <span className="tabular-nums">{formatWith(preferences, new Date(r.submitted))}</span> },
    { key: 'e', header: 'Effective', width: 160, sort: (r) => r.effective, render: (r) => <span className="tabular-nums">{formatWith(preferences, new Date(r.effective), false)}</span> },
    { key: 't', header: 'Status', width: 140, sort: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
    { key: 'x', header: '', width: 80, align: 'end', render: (r) => <RowLink label={`Open ${r.id}`} onClick={() => setOpen(r)}>{!mine && r.status === 'Pending' ? 'Review' : 'View'}</RowLink> },
  ];

  function close() {
    setOpen(null);
    setNote('');
    setError('');
  }

  return (
    <>
      <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, reference or keywords.." aria-label="Search change requests" className="w-full sm:max-w-[460px]" />
      <div className="mt-4">
        <DataTable label={mine ? 'My change requests' : 'Profile review queue'} columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={setOpen} empty={mine && !query ? 'No matching records. Use Request change on Profile details.' : 'No matching records.'} minWidth={900} pageSize={preferences.rowsPerPage} />
      </div>

      <Drawer
        open={!!current}
        onClose={close}
        title={current ? `${current.id} · ${current.employee}` : ''}
        subtitle={current ? `Submitted ${formatWith(preferences, new Date(current.submitted))} · effective ${current.effective}` : ''}
        footer={
          !mine && current?.status === 'Pending' ? (
            <>
              <Button
                variant="neutral-stroke"
                className="text-state-error"
                onClick={() => {
                  if (note.trim().length < 5) return setError('Say why it’s rejected (at least 5 characters).');
                  decideRequest(current.id, false, note.trim());
                  close();
                }}
              >
                Reject
              </Button>
              <Button
                onClick={() => {
                  decideRequest(current.id, true, note.trim() || undefined);
                  close();
                }}
              >
                Approve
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
          <div className="flex flex-col gap-4 p-5">
            <DiffList diff={current.fields.map((f) => ({ field: f.label, before: f.before, after: f.after }))} />
            <StatusBadge status={current.status} />
            {current.note && <p className="text-paragraph-sm text-text-sub-600">Note: {current.note}</p>}
            {!mine && current.status === 'Pending' && (
              <>
                {current.mine && <p className="text-paragraph-xs text-text-soft-400">This is your own request. In the demo you can approve it here as HR.</p>}
                <Textarea label="Reviewer note" value={note} onChange={(v) => { setNote(v); setError(''); }} placeholder="Required when rejecting..." invalid={!!error} hint={error} />
              </>
            )}
          </div>
        )}
      </Drawer>
    </>
  );
}

export function MyRequests() {
  return <RequestsTable mine />;
}

export function ReviewQueue() {
  return <RequestsTable mine={false} />;
}
