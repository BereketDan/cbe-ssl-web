'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import {
  RiArrowRightLine,
  RiArrowRightSLine,
  RiBankCardLine,
  RiCalendarTodoLine,
  RiFileCopyLine,
  RiGroup3Line,
  RiHistoryLine,
  RiMailLine,
  RiPhoneLine,
  RiShieldKeyholeLine,
  RiSettings4Line,
  RiThumbDownLine,
  RiThumbUpLine,
  RiTimeLine,
} from '@remixicon/react';
import { useReceivedFormat } from '@/components/notifications/notifications-store';
import { useRequests, useSupport } from '@/components/support/support-shell';
import { Button, buttonClass } from '@/components/ui/button';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { SearchField } from '@/components/ui/search-field';
import { StatusBadge } from '@/components/ui/status-badge';
import { ARTICLES, CONTACTS, isOpen, SERVICES, TOPICS, type Article, type Topic } from '@/lib/data/support';
import { cn } from '@/lib/cn';

const TOPIC_ICON: Record<Topic, typeof RiGroup3Line> = {
  Leave: RiCalendarTodoLine,
  'Payroll & payslips': RiBankCardLine,
  'Employee records': RiGroup3Line,
  Reports: RiHistoryLine,
  'Account & security': RiShieldKeyholeLine,
  Administration: RiSettings4Line,
};

function Card({ title, children, className, action }: { title: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn('rounded-2xl bg-bg-white-0 p-5 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200', className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-label-md text-text-strong-950">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/* Support / Help centre: search the guides, browse by topic, open a guide
   in a drawer. On the side: your open requests, who to contact, and how
   each service is running. */
export function HelpCentreView() {
  const { toast, startRequest } = useSupport();
  const requests = useRequests();
  const format = useReceivedFormat();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<Topic | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ARTICLES.filter(
      (a) => (!topic || a.topic === topic) && (!q || [a.title, a.summary, a.topic, ...a.steps].some((s) => s.toLowerCase().includes(q))),
    );
  }, [query, topic]);

  const browsing = !query && !topic;
  const shown = browsing ? ARTICLES.filter((a) => a.popular) : results;
  const openRequests = requests.filter(isOpen);
  const article = ARTICLES.find((a) => a.id === openId) ?? null;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copied`);
    } catch {
      toast(text);
    }
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
      <div className="flex min-w-0 flex-col gap-6">
        {/* search */}
        <section className="animate-[rise_300ms_ease-out_both] overflow-hidden rounded-2xl bg-[linear-gradient(120deg,rgba(159,51,142,0.10),rgba(159,51,142,0.02)_60%)] p-6 ring-1 ring-inset ring-stroke-soft-200 sm:p-8">
          <h2 className="text-title-h5 text-text-strong-950">How can we help?</h2>
          <p className="mt-1 text-paragraph-sm text-text-sub-600">Short guides for every screen in the app. Can’t find it? Raise a request and the right team picks it up.</p>
          <SearchField
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides, e.g. payslip, MFA, leave balance"
            aria-label="Search guides"
            className="mt-5 h-11 max-w-[560px] bg-bg-white-0"
          />
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Topics">
            {TOPICS.map((t) => {
              const Icon = TOPIC_ICON[t];
              const on = topic === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTopic(on ? null : t)}
                  className={cn(
                    'flex h-8 items-center gap-1.5 rounded-full px-3 text-label-xs outline-none ring-1 ring-inset transition duration-200 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-primary-base/40',
                    on ? 'bg-primary-base text-text-white-0 ring-primary-base' : 'bg-bg-white-0 text-text-sub-600 ring-stroke-soft-200 hover:text-text-strong-950 hover:ring-stroke-sub-300',
                  )}
                >
                  <Icon className="size-4" />
                  {t}
                  <span className={cn('tabular-nums', on ? 'text-text-white-0/80' : 'text-text-soft-400')}>{ARTICLES.filter((a) => a.topic === t).length}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* guides */}
        <section aria-live="polite">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-label-md text-text-strong-950">{browsing ? 'Popular guides' : `${results.length} guide${results.length === 1 ? '' : 's'}${topic ? ` in ${topic}` : ''}`}</h2>
            {!browsing && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setTopic(null);
                }}
                className="rounded text-label-sm text-primary-base outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
              >
                Clear
              </button>
            )}
          </div>

          {shown.length === 0 ? (
            <div className="rounded-2xl bg-bg-weak-50 px-6 py-10 text-center">
              <p className="text-label-sm text-text-strong-950">No guide matches “{query}”.</p>
              <p className="mt-1 text-paragraph-sm text-text-sub-600">Tell us what you need and we’ll answer you directly.</p>
              <Button className="mt-4" onClick={() => startRequest({ topic: topic ?? '', subject: query })}>
                Raise a request
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {shown.map((a, i) => (
                <ArticleCard key={a.id} article={a} delay={i * 40} onOpen={() => setOpenId(a.id)} />
              ))}
            </div>
          )}
        </section>

        {/* browse */}
        {browsing && (
          <section>
            <h2 className="mb-3 text-label-md text-text-strong-950">Browse by topic</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {TOPICS.map((t, i) => {
                const Icon = TOPIC_ICON[t];
                const list = ARTICLES.filter((a) => a.topic === t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTopic(t)}
                    style={{ animationDelay: `${i * 40}ms` }}
                    className="group flex animate-[rise_300ms_ease-out_both] items-start gap-3 rounded-2xl bg-bg-white-0 p-4 text-left shadow-regular-xs outline-none ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-custom-md focus-visible:ring-2 focus-visible:ring-primary-base/40"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-base/10 text-primary-base transition duration-200 ease-out group-hover:scale-110">
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-label-sm text-text-strong-950">{t}</span>
                      <span className="mt-0.5 block truncate text-paragraph-xs text-text-sub-600">{list.map((a) => a.title).join(' · ')}</span>
                    </span>
                    <RiArrowRightSLine className="size-5 shrink-0 text-text-soft-400 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* side column */}
      <aside className="flex min-w-0 flex-col gap-6">
        <Card
          title="Your open requests"
          className="animate-[rise_300ms_ease-out_both] [animation-delay:60ms]"
          action={
            <Link href="/support/requests" className="flex items-center gap-0.5 rounded text-label-sm text-primary-base outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40">
              All <RiArrowRightSLine className="size-4" />
            </Link>
          }
        >
          {openRequests.length === 0 ? (
            <p className="text-paragraph-sm text-text-soft-400">Nothing open. Raise a request if you need help.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {openRequests.slice(0, 3).map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/support/requests?open=${r.id}`}
                    className="flex items-center gap-3 rounded-xl p-2 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 focus-visible:bg-bg-weak-50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-label-sm text-text-strong-950">{r.subject}</span>
                      <span className="block truncate text-paragraph-xs text-text-sub-600">
                        {r.id} · updated {format(r.updated)}
                      </span>
                    </span>
                    <StatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Button variant="neutral-stroke" className="mt-4 w-full" onClick={() => startRequest()}>
            New request
          </Button>
        </Card>

        <Card title="Contact us" className="animate-[rise_300ms_ease-out_both] [animation-delay:120ms]">
          <ul className="flex flex-col divide-y divide-stroke-soft-200">
            {CONTACTS.map((c) => (
              <li key={c.team} className="py-3 first:pt-0 last:pb-0">
                <p className="text-label-sm text-text-strong-950">{c.team}</p>
                <p className="text-paragraph-xs text-text-sub-600">{c.what}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-paragraph-xs">
                  <button type="button" onClick={() => copy(c.phone, 'Phone number')} className="group flex items-center gap-1 rounded text-text-strong-950 outline-none hover:text-primary-base focus-visible:ring-2 focus-visible:ring-primary-base/40">
                    <RiPhoneLine className="size-3.5 text-text-soft-400 group-hover:text-primary-base" />
                    {c.phone}
                    <RiFileCopyLine aria-label="copy" className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                  <a href={`mailto:${c.email}`} className="group flex items-center gap-1 rounded text-text-strong-950 outline-none hover:text-primary-base focus-visible:ring-2 focus-visible:ring-primary-base/40">
                    <RiMailLine className="size-3.5 text-text-soft-400 group-hover:text-primary-base" />
                    {c.email}
                  </a>
                </div>
                <p className="mt-1 flex items-center gap-1 text-paragraph-xs text-text-soft-400">
                  <RiTimeLine className="size-3.5" />
                  {c.hours}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="System status" className="animate-[rise_300ms_ease-out_both] [animation-delay:180ms]">
          <ul className="flex flex-col gap-3">
            {SERVICES.map((s) => (
              <li key={s.name} className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-label-sm text-text-strong-950">{s.name}</span>
                  <span className="block text-paragraph-xs text-text-sub-600">{s.note}</span>
                </span>
                <StatusBadge status={s.state} />
              </li>
            ))}
          </ul>
        </Card>
      </aside>

      <ArticleDrawer
        article={article}
        onClose={() => setOpenId(null)}
        onAsk={(a) => {
          setOpenId(null);
          startRequest({ topic: a.topic, subject: `Question about: ${a.title}` });
        }}
        onVote={(up) => toast(up ? 'Thanks for the feedback' : 'Thanks — tell us what was missing in a request')}
      />
    </div>
  );
}

function ArticleCard({ article: a, delay, onOpen }: { article: Article; delay: number; onOpen: () => void }) {
  const Icon = TOPIC_ICON[a.topic];
  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ animationDelay: `${delay}ms` }}
      className="group flex animate-[rise_260ms_ease-out_both] flex-col gap-2 rounded-2xl bg-bg-white-0 p-4 text-left shadow-regular-xs outline-none ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-custom-md hover:ring-primary-base/30 focus-visible:ring-2 focus-visible:ring-primary-base/40"
    >
      <span className="flex items-center gap-1.5 text-paragraph-xs text-text-sub-600">
        <Icon className="size-4 text-primary-base" />
        {a.topic}
        <span className="text-text-soft-400">· {a.minutes} min read</span>
      </span>
      <span className="text-label-sm text-text-strong-950">{a.title}</span>
      <span className="line-clamp-2 text-paragraph-xs text-text-sub-600">{a.summary}</span>
      <span className="mt-auto flex items-center gap-1 pt-1 text-label-xs text-primary-base">
        Read guide
        <RiArrowRightLine className="size-3.5 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}

function ArticleDrawer({
  article,
  onClose,
  onAsk,
  onVote,
}: {
  article: Article | null;
  onClose: () => void;
  onAsk: (a: Article) => void;
  onVote: (up: boolean) => void;
}) {
  const [voted, setVoted] = useState<Record<string, boolean>>({});
  const a = article;

  return (
    <Drawer
      open={!!a}
      onClose={onClose}
      title={a?.title ?? ''}
      subtitle={a ? `${a.topic} · ${a.minutes} min read` : undefined}
      footer={
        a && (
          <>
            <Button variant="neutral-stroke" onClick={() => onAsk(a)}>
              Still need help?
            </Button>
            <Link href={a.link.href} className={buttonClass()}>
              {a.link.label}
            </Link>
          </>
        )
      }
    >
      {a && (
        <>
          <p className="px-5 pb-5 text-paragraph-sm text-text-sub-600">{a.summary}</p>
          <DrawerSection label="Steps" />
          <ol className="flex flex-col gap-4 p-5">
            {a.steps.map((s, i) => (
              <li key={s} className="flex animate-[rise_260ms_ease-out_both] gap-3" style={{ animationDelay: `${i * 60}ms` }}>
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-base/10 text-label-xs text-primary-base">{i + 1}</span>
                <span className="pt-0.5 text-paragraph-sm text-text-strong-950">{s}</span>
              </li>
            ))}
          </ol>
          <DrawerSection label="Was this helpful?" />
          <div className="flex items-center gap-3 p-5">
            {a.id in voted ? (
              <p className="animate-[menu-in_200ms_ease-out] text-paragraph-sm text-text-sub-600">{voted[a.id] ? 'Glad it helped.' : 'Sorry about that. “Still need help?” sends your question to the team.'}</p>
            ) : (
              <>
                {[true, false].map((up) => (
                  <Button
                    key={String(up)}
                    variant="neutral-stroke"
                    size="sm"
                    onClick={() => {
                      setVoted((v) => ({ ...v, [a.id]: up }));
                      onVote(up);
                    }}
                  >
                    {up ? <RiThumbUpLine /> : <RiThumbDownLine />}
                    {up ? 'Yes' : 'No'}
                  </Button>
                ))}
              </>
            )}
          </div>
        </>
      )}
    </Drawer>
  );
}
