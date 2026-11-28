'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { RiArchiveLine, RiArrowGoBackLine, RiCheckDoubleLine, RiFilter3Fill, RiFlagLine, RiRefreshLine } from '@remixicon/react';
import { useInboxToast } from '@/components/notifications/notifications-shell';
import { useNotifications, useReceivedFormat } from '@/components/notifications/notifications-store';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { CATEGORIES, inView, needsAction, PRIORITIES, VIEWS, type Notice, type View } from '@/lib/data/notifications';
import { cn } from '@/lib/cn';

const ALL_CATEGORIES = 'All categories';
const ALL_PRIORITIES = 'All priorities';
const plural = (n: number) => `${n} notification${n === 1 ? '' : 's'}`;

/* Notifications / Inbox / All · Unread · Action required · Archived. One
   view for all four tabs: search, category and priority filters, row
   checkboxes for the bulk buttons, and a drawer with the full message.
   Opening a notice marks it read; its action button takes you to the
   screen it is about. */
export function InboxView({ view }: { view: View }) {
  const { notices, setRead, archive, restore, complete } = useNotifications();
  const toast = useInboxToast();
  const format = useReceivedFormat();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const [priority, setPriority] = useState(ALL_PRIORITIES);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);

  /* the header bell links here with ?open=N-1234 */
  useEffect(() => {
    const id = params.get('open');
    if (!id) return;
    setOpenId(id);
    setRead([id], true);
    router.replace(pathname, { scroll: false });
  }, [params, pathname, router, setRead]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notices.filter(
      (n) =>
        inView(n, view) &&
        (category === ALL_CATEGORIES || n.category === category) &&
        (priority === ALL_PRIORITIES || n.priority === priority) &&
        (!q || [n.title, n.body, n.entity, n.id, n.category].some((s) => s.toLowerCase().includes(q))),
    );
  }, [notices, view, query, category, priority]);

  /* only rows still on this tab can stay selected */
  const picked = rows.filter((n) => selected.has(n.id)).map((n) => n.id);
  const allPicked = rows.length > 0 && picked.length === rows.length;
  const filtered = query !== '' || category !== ALL_CATEGORIES || priority !== ALL_PRIORITIES;
  const open = notices.find((n) => n.id === openId) ?? null;
  const archivedTab = view === 'archived';

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function openNotice(n: Notice) {
    setOpenId(n.id);
    if (!n.read) setRead([n.id], true);
  }

  function bulkRead() {
    setRead(picked, true);
    toast(`${plural(picked.length)} marked as read`);
    setSelected(new Set());
  }

  function bulkArchive() {
    if (archivedTab) restore(picked);
    else archive(picked);
    toast(`${plural(picked.length)} ${archivedTab ? 'moved back to the inbox' : 'archived'}`);
    setSelected(new Set());
  }

  function resetFilters() {
    setQuery('');
    setCategory(ALL_CATEGORIES);
    setPriority(ALL_PRIORITIES);
    setSelected(new Set());
  }

  const columns: Column<Notice>[] = [
    {
      key: 'select',
      header: 'Select',
      width: 44,
      headerRender: () => (
        <Checkbox
          label={<span className="sr-only">Select all on this tab</span>}
          checked={allPicked}
          disabled={rows.length === 0}
          onChange={() => setSelected(allPicked ? new Set() : new Set(rows.map((n) => n.id)))}
        />
      ),
      render: (n) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Checkbox label={<span className="sr-only">Select “{n.title}”</span>} checked={selected.has(n.id)} onChange={() => toggle(n.id)} />
        </span>
      ),
    },
    {
      key: 'title',
      header: 'Notification',
      width: 300,
      sort: (n) => n.title,
      render: (n) => (
        <span className="flex min-w-0 items-start gap-2">
          <span
            aria-hidden
            className={cn('mt-1.5 size-2 shrink-0 rounded-full transition duration-300 ease-out', n.read ? 'scale-0 bg-transparent' : 'scale-100 bg-primary-base')}
          />
          <span className="min-w-0">
            <span className={cn('block truncate text-text-strong-950', n.read ? 'text-paragraph-sm' : 'text-label-sm')}>
              {n.title}
              {!n.read && <span className="sr-only"> (unread)</span>}
            </span>
            <span className="block truncate text-paragraph-xs text-text-soft-400">{n.body}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Category / entity',
      width: 180,
      sort: (n) => n.category,
      render: (n) => (
        <span className="min-w-0">
          <span className="block truncate text-text-strong-950">{n.category}</span>
          <span className="block truncate text-paragraph-xs text-text-soft-400">{n.entity}</span>
        </span>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      width: 120,
      sort: (n) => PRIORITIES.indexOf(n.priority),
      render: (n) => <StatusBadge status={n.priority} />,
    },
    { key: 'received', header: 'Received', width: 150, sort: (n) => n.received, render: (n) => <span className="truncate">{format(n.received)}</span> },
    {
      key: 'state',
      header: 'State',
      width: 130,
      sort: (n) => (n.read ? 1 : 0),
      render: (n) => (
        <span className="flex min-w-0 flex-col">
          <span className={cn('truncate', !n.read && 'text-text-strong-950')}>{n.archived ? 'Archived' : n.read ? 'Read' : 'Unread'}</span>
          {needsAction(n) && <span className="truncate text-paragraph-xs text-state-warning">Action required</span>}
          {n.action && n.done && <span className="truncate text-paragraph-xs text-state-success">Done</span>}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      width: 160,
      align: 'end',
      render: (n) =>
        n.archived ? (
          <RowLink
            label={`Restore “${n.title}”`}
            onClick={() => {
              restore([n.id]);
              toast('Moved back to the inbox');
            }}
          >
            Restore
          </RowLink>
        ) : (
          <span className="flex items-center gap-1.5 whitespace-nowrap text-text-soft-400">
            <RowLink
              label={`${n.read ? 'Mark unread' : 'Mark read'}: “${n.title}”`}
              onClick={() => {
                setRead([n.id], !n.read);
                toast(n.read ? 'Marked as unread' : 'Marked as read');
              }}
            >
              {n.read ? 'Mark unread' : 'Mark read'}
            </RowLink>
            -
            <RowLink
              label={`Archive “${n.title}”`}
              onClick={() => {
                archive([n.id]);
                toast('Archived · find it in the Archived tab');
              }}
            >
              Archive
            </RowLink>
          </span>
        ),
    },
  ];

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <SearchField
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, reference or keywords.."
          aria-label="Search name, reference or keywords"
          className="min-w-[240px] flex-1 sm:max-w-[433px]"
        />
        <Select size="sm" icon={<RiFilter3Fill />} options={[ALL_CATEGORIES, ...CATEGORIES]} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className="w-[180px]" />
        <Select size="sm" icon={<RiFlagLine />} options={[ALL_PRIORITIES, ...PRIORITIES]} value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Priority" className="w-[160px]" />

        <div className="ml-auto flex flex-wrap items-center gap-3">
          {picked.length > 0 && (
            <span key={picked.length} className="animate-[menu-in_200ms_ease-out] text-label-sm text-text-sub-600">
              {picked.length} selected
            </span>
          )}
          {!archivedTab && (
            <Button variant="neutral-stroke" size="sm" disabled={!picked.some((id) => !notices.find((n) => n.id === id)?.read)} onClick={bulkRead}>
              <RiCheckDoubleLine />
              Mark selected read
            </Button>
          )}
          <Button variant="neutral-stroke" size="sm" disabled={!picked.length} onClick={bulkArchive}>
            {archivedTab ? <RiArrowGoBackLine /> : <RiArchiveLine />}
            {archivedTab ? 'Restore selected' : 'Archive selected'}
          </Button>
          <Button variant="neutral-stroke" size="sm" disabled={!filtered} onClick={resetFilters}>
            <RiRefreshLine />
            Reset filters
          </Button>
        </div>
      </div>

      <div className="mt-6">
        <DataTable
          label={`${VIEWS.find((v) => v.key === view)?.label} notifications`}
          columns={columns}
          rows={rows}
          rowKey={(n) => n.id}
          onRowClick={openNotice}
          empty={filtered ? 'No notifications match these filters.' : VIEWS.find((v) => v.key === view)?.empty}
          minWidth={1000}
          pageSize={8}
        />
      </div>

      <NoticeDrawer
        notice={open}
        format={format}
        onClose={() => setOpenId(null)}
        onGo={(n) => {
          setOpenId(null);
          if (n.action) router.push(n.action.href);
        }}
        onDone={(n) => {
          complete(n.id);
          toast('Marked as done');
        }}
        onArchive={(n) => {
          if (n.archived) restore([n.id]);
          else archive([n.id]);
          toast(n.archived ? 'Moved back to the inbox' : 'Archived');
          setOpenId(null);
        }}
        onUnread={(n) => {
          setRead([n.id], false);
          toast('Marked as unread');
          setOpenId(null);
        }}
      />
    </>
  );
}

function NoticeDrawer({
  notice,
  format,
  onClose,
  onGo,
  onDone,
  onArchive,
  onUnread,
}: {
  notice: Notice | null;
  format: (iso: string) => string;
  onClose: () => void;
  onGo: (n: Notice) => void;
  onDone: (n: Notice) => void;
  onArchive: (n: Notice) => void;
  onUnread: (n: Notice) => void;
}) {
  /* keep the last notice on screen while the drawer closes */
  const [shown, setShown] = useState<Notice | null>(notice);
  useEffect(() => {
    if (notice) setShown(notice);
  }, [notice]);
  const n = notice ?? shown;

  return (
    <Drawer
      open={!!notice}
      onClose={onClose}
      title={n?.title ?? ''}
      subtitle={n ? `${n.category} · ${format(n.received)}` : undefined}
      footer={
        n &&
        (n.action && !n.done && !n.archived ? (
          <>
            <Button variant="neutral-stroke" onClick={() => onDone(n)}>
              Mark as done
            </Button>
            <Button onClick={() => onGo(n)}>{n.action.label}</Button>
          </>
        ) : (
          <>
            <Button variant="neutral-stroke" onClick={() => onArchive(n)}>
              {n.archived ? 'Restore' : 'Archive'}
            </Button>
            {n.action ? <Button onClick={() => onGo(n)}>{n.action.label}</Button> : <Button onClick={onClose}>Close</Button>}
          </>
        ))
      }
    >
      {n && (
        <>
          <DrawerSection label="Message" />
          <p className="p-5 text-paragraph-sm text-text-strong-950">{n.body}</p>
          <DrawerSection label="Details" />
          <dl className="flex flex-col gap-3 p-5 text-paragraph-sm">
            {[
              ['Reference', n.id],
              ['Category', n.category],
              ['About', n.entity],
              ['Priority', <StatusBadge key="p" status={n.priority} />],
              ['State', n.archived ? 'Archived' : needsAction(n) ? 'Action required' : n.action && n.done ? 'Done' : 'Read'],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex items-center justify-between gap-4">
                <dt className="text-text-sub-600">{k}</dt>
                <dd className="text-right text-text-strong-950">{v}</dd>
              </div>
            ))}
          </dl>
          {!n.archived && (
            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => onUnread(n)}
                className="rounded text-label-sm text-text-sub-600 underline decoration-text-sub-600/40 underline-offset-[3px] outline-none transition duration-200 ease-out hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40"
              >
                Mark as unread
              </button>
            </div>
          )}
        </>
      )}
    </Drawer>
  );
}
