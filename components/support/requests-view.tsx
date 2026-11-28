'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RiAttachment2, RiFilter3Fill, RiSendPlane2Line } from '@remixicon/react';
import { Textarea } from '@/components/admin/revision-drawer';
import { useReceivedFormat } from '@/components/notifications/notifications-store';
import { useRequests, useSupport } from '@/components/support/support-shell';
import { Button } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { isOpen, REQUEST_PRIORITIES, type SupportRequest } from '@/lib/data/support';
import { cn } from '@/lib/cn';

const SHOW = ['Open requests', 'Resolved & closed', 'All requests'];

/* Support / My requests: every request you've raised, newest activity
   first. Click one for the conversation; reply, close or reopen it. */
export function RequestsView() {
  const requests = useRequests();
  const { startRequest } = useSupport();
  const format = useReceivedFormat();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState('');
  const [show, setShow] = useState(SHOW[0]);
  const [openId, setOpenId] = useState<string | null>(null);
  /* latest list, read by the link handler below without re-running it on every list update */
  const requestsRef = useRef(requests);
  requestsRef.current = requests;

  /* links from the Help centre and the notification bell arrive with ?open=SR-0104 */
  useEffect(() => {
    const id = params.get('open');
    if (!id) return;
    setOpenId(id);
    const r = requestsRef.current.find((x) => x.id === id);
    if (r && !isOpen(r)) setShow(SHOW[2]);
    router.replace(pathname, { scroll: false });
  }, [params, pathname, router]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests
      .filter((r) => (show === SHOW[0] ? isOpen(r) : show === SHOW[1] ? !isOpen(r) : true))
      .filter((r) => !q || [r.id, r.subject, r.topic, r.assignee].some((s) => s.toLowerCase().includes(q)))
      .sort((a, b) => b.updated.localeCompare(a.updated));
  }, [requests, query, show]);

  const columns: Column<SupportRequest>[] = [
    { key: 'id', header: 'Reference', width: 110, sort: (r) => r.id, render: (r) => <span className="text-label-sm text-text-strong-950">{r.id}</span> },
    {
      key: 'subject',
      header: 'Subject',
      width: 300,
      sort: (r) => r.subject,
      render: (r) => (
        <span className="min-w-0">
          <span className="block truncate text-text-strong-950">{r.subject}</span>
          <span className="block truncate text-paragraph-xs text-text-soft-400">
            {r.topic} · {r.messages.length} message{r.messages.length === 1 ? '' : 's'}
          </span>
        </span>
      ),
    },
    { key: 'priority', header: 'Priority', width: 110, sort: (r) => REQUEST_PRIORITIES.indexOf(r.priority), render: (r) => <StatusBadge status={r.priority} /> },
    { key: 'status', header: 'Status', width: 140, sort: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
    { key: 'assignee', header: 'Assigned to', width: 150, sort: (r) => r.assignee, render: (r) => <span className="truncate">{r.assignee}</span> },
    { key: 'updated', header: 'Last update', width: 150, sort: (r) => r.updated, render: (r) => <span className="truncate">{format(r.updated)}</span> },
    { key: 'view', header: '', width: 70, align: 'end', render: (r) => <RowLink label={`View ${r.id}`} onClick={() => setOpenId(r.id)}>View</RowLink> },
  ];

  const awaiting = requests.filter((r) => r.status === 'Awaiting you').length;

  return (
    <>
      {awaiting > 0 && (
        <div className="mt-6 flex animate-[rise_260ms_ease-out_both] flex-wrap items-center gap-3 rounded-2xl bg-state-warning/10 px-4 py-3 text-paragraph-sm text-text-strong-950 ring-1 ring-inset ring-state-warning/20">
          <span className="size-2 shrink-0 animate-pulse rounded-full bg-state-warning" />
          <span className="flex-1">
            {awaiting} request{awaiting === 1 ? ' is' : 's are'} waiting for your reply.
          </span>
          <button
            type="button"
            onClick={() => setOpenId(requests.find((r) => r.status === 'Awaiting you')?.id ?? null)}
            className="rounded text-label-sm text-primary-base outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
          >
            Reply now
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <SearchField
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search reference, subject or team.."
          aria-label="Search requests"
          className="min-w-[240px] flex-1 sm:max-w-[433px]"
        />
        <div className="ml-auto flex items-center gap-3">
          <Select size="sm" icon={<RiFilter3Fill />} options={SHOW} value={show} onChange={(e) => setShow(e.target.value)} aria-label="Show" className="w-[190px]" />
          <Button size="sm" onClick={() => startRequest()}>
            New request
          </Button>
        </div>
      </div>

      <div className="mt-6">
        <DataTable
          label="Support requests"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          onRowClick={(r) => setOpenId(r.id)}
          empty={query ? 'No requests match this search.' : show === SHOW[0] ? 'Nothing open. Raise a request from New request.' : 'No requests here yet.'}
          minWidth={960}
          pageSize={8}
        />
      </div>

      <RequestDrawer request={requests.find((r) => r.id === openId) ?? null} format={format} onClose={() => setOpenId(null)} />
    </>
  );
}

function RequestDrawer({ request, format, onClose }: { request: SupportRequest | null; format: (iso: string) => string; onClose: () => void }) {
  const { reply, setStatus } = useSupport();
  const [text, setText] = useState('');
  const thread = useRef<HTMLDivElement>(null);
  const r = request;

  useEffect(() => setText(''), [r?.id]);

  /* keep the newest message in view, including the demo reply when it lands */
  useEffect(() => {
    const el = thread.current;
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [r?.messages.length]);

  const open = r ? isOpen(r) : false;

  return (
    <Drawer
      open={!!r}
      onClose={onClose}
      title={r?.subject ?? ''}
      subtitle={r ? `${r.id} · ${r.topic}` : undefined}
      className="w-[480px]"
      footer={
        r &&
        (open ? (
          <>
            <Button variant="neutral-stroke" onClick={() => setStatus(r.id, 'Closed')}>
              Close request
            </Button>
            <Button
              disabled={!text.trim()}
              onClick={() => {
                reply(r.id, text.trim());
                setText('');
              }}
            >
              <RiSendPlane2Line />
              Send reply
            </Button>
          </>
        ) : (
          <>
            <Button variant="neutral-stroke" onClick={() => setStatus(r.id, 'Open')}>
              Reopen
            </Button>
            <Button onClick={onClose}>Done</Button>
          </>
        ))
      }
    >
      {r && (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 pb-5 text-paragraph-sm">
            <div>
              <dt className="text-paragraph-xs text-text-sub-600">Status</dt>
              <dd className="mt-1">
                <StatusBadge status={r.status} />
              </dd>
            </div>
            <div>
              <dt className="text-paragraph-xs text-text-sub-600">Priority</dt>
              <dd className="mt-1">
                <StatusBadge status={r.priority} />
              </dd>
            </div>
            <div>
              <dt className="text-paragraph-xs text-text-sub-600">Assigned to</dt>
              <dd className="mt-1 text-text-strong-950">{r.assignee}</dd>
            </div>
            <div>
              <dt className="text-paragraph-xs text-text-sub-600">Opened</dt>
              <dd className="mt-1 text-text-strong-950">{format(r.opened)}</dd>
            </div>
            {r.attachment && (
              <div className="col-span-2">
                <dt className="text-paragraph-xs text-text-sub-600">Attachment</dt>
                <dd className="mt-1 flex items-center gap-1.5 text-text-strong-950">
                  <RiAttachment2 className="size-4 text-text-sub-600" />
                  {r.attachment}
                </dd>
              </div>
            )}
          </dl>

          <DrawerSection label="Conversation" />
          <div className="flex flex-col gap-3 p-5" aria-live="polite">
            {r.messages.map((m, i) => (
              <div
                key={`${m.at}-${i}`}
                className={cn('flex max-w-[85%] animate-[rise_260ms_ease-out_both] flex-col gap-1', m.staff ? 'self-start' : 'self-end items-end')}
              >
                <span className="text-paragraph-xs text-text-soft-400">
                  {m.staff ? m.from : 'You'} · {format(m.at)}
                </span>
                <p
                  className={cn(
                    'rounded-2xl px-3.5 py-2.5 text-paragraph-sm',
                    m.staff ? 'rounded-tl-md bg-bg-weak-50 text-text-strong-950' : 'rounded-tr-md bg-primary-base text-text-white-0',
                  )}
                >
                  {m.text}
                </p>
              </div>
            ))}
            {open && r.messages[r.messages.length - 1]?.staff === false && (
              <p className="flex items-center gap-2 self-start text-paragraph-xs text-text-soft-400">
                <span className="flex gap-0.5" aria-hidden>
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="size-1.5 animate-bounce rounded-full bg-text-soft-400" style={{ animationDelay: `${d * 120}ms` }} />
                  ))}
                </span>
                {r.assignee} will reply here
              </p>
            )}
            <div ref={thread} />
          </div>

          {open ? (
            <div className="px-5 pb-5">
              <Textarea label="Your reply" value={text} onChange={setText} max={500} placeholder={r.status === 'Awaiting you' ? 'Answer the question above…' : 'Add more details…'} />
            </div>
          ) : (
            <p className="px-5 pb-5 text-paragraph-sm text-text-sub-600">This request is {r.status.toLowerCase()}. Reopen it if the problem comes back.</p>
          )}
        </>
      )}
    </Drawer>
  );
}
