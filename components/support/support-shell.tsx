'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { RiAddLine, RiAttachment2, RiCloseLine, RiCustomerService2Line, RiNotification3Line, RiSearch2Line } from '@remixicon/react';
import { Textarea } from '@/components/admin/revision-drawer';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import { useNotifications } from '@/components/notifications/notifications-store';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Badge } from '@/components/ui/feedback';
import { FieldSelect } from '@/components/ui/field-select';
import { Input } from '@/components/ui/input';
import {
  initialRequests,
  isOpen,
  ME_NAME,
  REQUEST_PRIORITIES,
  TEAM_FOR,
  TOPICS,
  type Message,
  type RequestPriority,
  type SupportRequest,
  type Topic,
} from '@/lib/data/support';
import { cn } from '@/lib/cn';

/* ——— the request list ———
   Kept outside React so it survives moving to other pages (the service
   desk's demo reply can arrive while you're elsewhere; the bell tells
   you). Resets on reload. */
let requests = initialRequests;
const listeners = new Set<() => void>();
function setRequests(update: (list: SupportRequest[]) => SupportRequest[]) {
  requests = update(requests);
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useRequests = () => useSyncExternalStore(subscribe, () => requests, () => initialRequests);

const now = () => new Date().toISOString();
const DEMO_DELAY = 6000;

type Draft = { topic: Topic | ''; subject: string; priority: RequestPriority; description: string };
type SupportContext = {
  toast: (message: string) => void;
  startRequest: (prefill?: Partial<Draft>) => void;
  reply: (id: string, text: string) => void;
  setStatus: (id: string, status: SupportRequest['status']) => void;
};

const Ctx = createContext<SupportContext | null>(null);

export function useSupport() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSupport must be used inside the Support layout');
  return ctx;
}

const TABS = [
  { label: 'Help centre', href: '/support' },
  { label: 'My requests', href: '/support/requests' },
];

export function SupportShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const list = useRequests();
  const { push } = useNotifications();
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);
  const [draft, setDraft] = useState<Partial<Draft> | null>(null);

  const toast = useCallback((text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 })), []);

  /* the demo service desk answers a few seconds later, even if you've moved on */
  const staffReply = useCallback(
    (id: string, text: string, status: SupportRequest['status']) => {
      window.setTimeout(() => {
        const r = requests.find((x) => x.id === id);
        if (!r || !isOpen(r)) return;
        const from = r.assignee === 'Payroll team' ? 'Rahel · Payroll' : r.assignee === 'HR operations' ? 'Meron · HR' : 'Samuel · IT';
        setRequests((all) => all.map((x) => (x.id === id ? { ...x, status, updated: now(), messages: [...x.messages, { from, staff: true, at: now(), text }] } : x)));
        push({
          title: `New reply on ${id}`,
          body: `${from}: ${text}`,
          category: 'Support',
          entity: r.subject,
          priority: 'Normal',
          action: { label: 'Open request', href: `/support/requests?open=${id}` },
        });
      }, DEMO_DELAY);
    },
    [push],
  );

  const create = useCallback(
    (d: Draft & { topic: Topic; attachment?: string }) => {
      const id = `SR-${String(Math.max(...requests.map((r) => Number(r.id.slice(3)))) + 1).padStart(4, '0')}`;
      const assignee = TEAM_FOR[d.topic];
      const first: Message = { from: ME_NAME, staff: false, at: now(), text: d.description };
      setRequests((all) => [
        { id, subject: d.subject, topic: d.topic, priority: d.priority, status: 'Open', opened: now(), updated: now(), assignee, messages: [first], attachment: d.attachment },
        ...all,
      ]);
      toast(`${id} sent to ${assignee}`);
      staffReply(id, 'Thanks, we’ve picked this up and will update you here.', 'In progress');
      return id;
    },
    [staffReply, toast],
  );

  const reply = useCallback(
    (id: string, text: string) => {
      setRequests((all) =>
        all.map((x) => (x.id === id ? { ...x, status: 'In progress', updated: now(), messages: [...x.messages, { from: ME_NAME, staff: false, at: now(), text }] } : x)),
      );
      toast('Reply sent');
      staffReply(id, 'Thanks for the details. That’s all we needed — we’ll confirm here once it’s fixed.', 'In progress');
    },
    [staffReply, toast],
  );

  const setStatus = useCallback(
    (id: string, status: SupportRequest['status']) => {
      setRequests((all) => all.map((x) => (x.id === id ? { ...x, status, updated: now() } : x)));
      toast(status === 'Closed' ? `${id} closed` : `${id} reopened`);
    },
    [toast],
  );

  const startRequest = useCallback((prefill?: Partial<Draft>) => setDraft(prefill ?? {}), []);
  const open = list.filter(isOpen).length;

  return (
    <Ctx.Provider value={{ toast, startRequest, reply, setStatus }}>
      <PageHeader
        icon={<RiCustomerService2Line />}
        title="Support"
        description="Guides for every module, the people to call, and your support requests."
        actions={
          <>
            <TopbarButton label="Search">
              <RiSearch2Line />
            </TopbarButton>
            <TopbarButton label="Notifications">
              <RiNotification3Line />
            </TopbarButton>
            <Button onClick={() => startRequest()}>
              <RiAddLine />
              New request
            </Button>
          </>
        }
      />
      <div className="px-4 pb-10 sm:px-8">
        <nav aria-label="Support sections" className="flex h-12 items-stretch gap-6 overflow-x-auto border-y border-stroke-soft-200">
          {TABS.map((t) => {
            const active = t.href === '/support' ? pathname === t.href : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex shrink-0 items-center gap-1.5 text-label-sm outline-none transition duration-200 ease-out focus-visible:text-text-strong-950',
                  active ? 'text-text-strong-950' : 'text-text-sub-600 hover:text-text-strong-950',
                )}
              >
                {t.label}
                {t.href === '/support/requests' && open > 0 && (
                  <Badge key={open} tone={active ? 'primary' : 'primary-lighter'} size="sm" className="animate-[menu-in_200ms_ease-out]">
                    {open}
                  </Badge>
                )}
                <span aria-hidden className={cn('absolute inset-x-0 -bottom-px h-0.5 bg-primary-base transition-transform duration-300 ease-out', active ? 'scale-x-100' : 'scale-x-0')} />
              </Link>
            );
          })}
        </nav>
        {children}
      </div>

      <NewRequestDrawer
        prefill={draft}
        onClose={() => setDraft(null)}
        onSubmit={(d) => {
          const id = create(d);
          setDraft(null);
          router.push(`/support/requests?open=${id}`);
        }}
      />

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

const MAX_SUBJECT = 80;
const MAX_DESCRIPTION = 500;
const MAX_FILE_MB = 10;
const FILE_TYPES = [
  { ext: '.png', mime: 'image/png' },
  { ext: '.jpg', mime: 'image/jpeg' },
  { ext: '.jpeg', mime: 'image/jpeg' },
  { ext: '.pdf', mime: 'application/pdf' },
];

/* New request: topic, subject, priority, what happened, an optional file.
   The topic decides which team gets it. */
function NewRequestDrawer({
  prefill,
  onClose,
  onSubmit,
}: {
  prefill: Partial<Draft> | null;
  onClose: () => void;
  onSubmit: (d: Draft & { topic: Topic; attachment?: string }) => void;
}) {
  const [d, setD] = useState<Draft>({ topic: '', subject: '', priority: 'Normal', description: '' });
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [tried, setTried] = useState(false);

  /* each time it opens, start from the prefill (e.g. from a guide) */
  useEffect(() => {
    if (!prefill) return;
    setD({ topic: '', subject: '', priority: 'Normal', description: '', ...prefill });
    setFile(null);
    setFileError('');
    setTried(false);
  }, [prefill]);

  const bad = { topic: !d.topic, subject: !d.subject.trim(), description: d.description.trim().length < 10 };

  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (bad.topic || bad.subject || bad.description || !d.topic) return;
    onSubmit({ ...d, topic: d.topic, subject: d.subject.trim(), description: d.description.trim(), attachment: file?.name });
  }

  return (
    <Drawer
      open={!!prefill}
      onClose={onClose}
      title="New support request"
      subtitle={d.topic ? `Goes to ${TEAM_FOR[d.topic]}` : 'Pick a topic and we’ll send it to the right team.'}
      footer={
        <>
          <Button variant="neutral-stroke" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="new-request">
            Send request
          </Button>
        </>
      }
    >
      <form id="new-request" onSubmit={submit} noValidate className="flex flex-col gap-4 p-5">
        <FieldSelect
          label="Topic"
          required
          placeholder="Select a topic"
          options={TOPICS}
          value={d.topic}
          onChange={(e) => setD({ ...d, topic: e.target.value as Topic })}
          invalid={tried && bad.topic}
          hint={tried && bad.topic ? 'Choose a topic' : undefined}
        />
        <Input
          label="Subject"
          required
          value={d.subject}
          maxLength={MAX_SUBJECT}
          placeholder="e.g. Payslip shows the wrong account"
          onChange={(e) => setD({ ...d, subject: e.target.value })}
          invalid={tried && bad.subject}
          hint={tried && bad.subject ? 'Add a short subject' : `${d.subject.length}/${MAX_SUBJECT}`}
        />
        <FieldSelect
          label="Priority"
          placeholder="Select priority"
          options={REQUEST_PRIORITIES}
          value={d.priority}
          onChange={(e) => setD({ ...d, priority: e.target.value as RequestPriority })}
          hint={d.priority === 'High' ? 'Use High when you can’t work or pay is affected.' : undefined}
        />
        <Textarea
          label="What happened?"
          required
          max={MAX_DESCRIPTION}
          value={d.description}
          onChange={(v) => setD({ ...d, description: v })}
          placeholder="What you were doing, what you expected, and what you saw instead."
          invalid={tried && bad.description}
          hint={tried && bad.description ? 'Describe it in at least 10 characters' : undefined}
        />

        <div className="flex flex-col gap-1">
          <span className="text-label-sm text-text-strong-950">Attachment</span>
          {file ? (
            <div className="flex animate-[menu-in_200ms_ease-out] items-center gap-2 rounded-10 bg-bg-weak-50 px-3 py-2 text-paragraph-sm text-text-strong-950">
              <RiAttachment2 className="size-4 shrink-0 text-text-sub-600" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-paragraph-xs text-text-soft-400">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
              <button
                type="button"
                aria-label="Remove file"
                onClick={() => setFile(null)}
                className="rounded text-text-sub-600 outline-none transition duration-200 ease-out hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40"
              >
                <RiCloseLine className="size-4" />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-10 border border-dashed border-stroke-sub-300 px-3 py-4 text-paragraph-sm text-text-sub-600 transition duration-200 ease-out hover:border-primary-base hover:bg-primary-base/5 hover:text-text-strong-950 focus-within:ring-2 focus-within:ring-primary-base/40">
              <RiAttachment2 className="size-5" />
              Add a screenshot or PDF (up to {MAX_FILE_MB} MB)
              <input
                type="file"
                accept={FILE_TYPES.map((t) => t.ext).join(',')}
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
                  /* both the extension and the browser's type must match, so "invoice.pdf.exe" or a renamed script is refused */
                  if (!FILE_TYPES.some((t) => t.ext === ext && t.mime === f.type)) return setFileError('Use a PNG, JPEG or PDF file.');
                  if (f.size > MAX_FILE_MB * 1024 * 1024) return setFileError(`That file is over ${MAX_FILE_MB} MB.`);
                  if (f.size === 0) return setFileError('That file is empty.');
                  setFileError('');
                  setFile(f);
                }}
              />
            </label>
          )}
          {fileError && <p className="text-paragraph-xs text-state-error">{fileError}</p>}
        </div>
      </form>
    </Drawer>
  );
}
