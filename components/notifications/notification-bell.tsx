'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { RiArrowRightSLine, RiCheckDoubleLine, RiNotification3Line } from '@remixicon/react';
import { useOptionalNotifications, useReceivedFormat } from '@/components/notifications/notifications-store';
import { cn } from '@/lib/cn';

/* The bell in every page header. A purple dot with the unread count;
   click it for the latest unread notices, Mark all read, or the full
   inbox. Picking a notice marks it read and opens the screen it is about. */
export function NotificationBell() {
  const ctx = useOptionalNotifications();
  const notices = ctx?.notices ?? [];
  const unread = ctx?.unread ?? 0;
  const format = useReceivedFormat();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const latest = notices.filter((n) => !n.read && !n.archived).slice(0, 4);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'group relative flex size-10 items-center justify-center rounded-10 text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40 [&>svg]:size-5',
          open && 'bg-bg-weak-50 text-text-strong-950',
        )}
      >
        <RiNotification3Line className={cn(unread > 0 && 'group-hover:animate-[shake_400ms_ease-in-out]')} />
        {unread > 0 && (
          <span
            key={unread}
            aria-hidden
            className="absolute right-1.5 top-1.5 flex h-4 min-w-4 animate-[menu-in_200ms_ease-out] items-center justify-center rounded-full bg-primary-base px-1 text-subheading-2xs text-text-white-0 ring-2 ring-bg-white-0"
          >
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Latest notifications"
          className="absolute right-0 top-12 z-40 w-[360px] max-w-[calc(100vw-32px)] origin-top-right animate-[menu-in_180ms_ease-out] overflow-hidden rounded-2xl bg-bg-white-0 shadow-custom-md ring-1 ring-inset ring-stroke-soft-200"
        >
          <div className="flex items-center justify-between gap-3 border-b border-stroke-soft-200 px-4 py-3">
            <p className="text-label-sm text-text-strong-950">
              Notifications <span className="text-text-soft-400">· {unread} unread</span>
            </p>
            <button
              type="button"
              disabled={!unread}
              onClick={() => ctx?.markAllRead()}
              className="flex items-center gap-1 rounded text-label-xs text-primary-base outline-none transition duration-200 ease-out hover:text-primary-darker focus-visible:ring-2 focus-visible:ring-primary-base/40 disabled:text-text-disabled-300"
            >
              <RiCheckDoubleLine className="size-4" />
              Mark all read
            </button>
          </div>

          {latest.length === 0 ? (
            <p className="px-4 py-8 text-center text-paragraph-sm text-text-soft-400">You’re all caught up.</p>
          ) : (
            <ul className="max-h-[320px] overflow-y-auto py-1">
              {latest.map((n, i) => (
                <li key={n.id} className="animate-[rise_220ms_ease-out_both]" style={{ animationDelay: `${i * 30}ms` }}>
                  <button
                    type="button"
                    onClick={() => {
                      ctx?.setRead([n.id], true);
                      router.push(n.action?.href ?? `/notifications?open=${n.id}`);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-2.5 text-left outline-none transition duration-200 ease-out hover:bg-bg-weak-50 focus-visible:bg-bg-weak-50"
                  >
                    <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.priority === 'Critical' ? 'bg-state-error' : 'bg-primary-base')} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-label-sm text-text-strong-950">{n.title}</span>
                      <span className="mt-0.5 block truncate text-paragraph-xs text-text-sub-600">
                        {n.category} · {format(n.received)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Link
            href="/notifications"
            className="flex items-center justify-center gap-1 border-t border-stroke-soft-200 px-4 py-3 text-label-sm text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:bg-bg-weak-50"
          >
            View all notifications
            <RiArrowRightSLine className="size-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
