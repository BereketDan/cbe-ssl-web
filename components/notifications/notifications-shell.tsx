'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { RiCheckDoubleLine, RiNotification3Line, RiSearch2Line } from '@remixicon/react';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import { useNotifications } from '@/components/notifications/notifications-store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/feedback';
import { inView, VIEWS } from '@/lib/data/notifications';
import { cn } from '@/lib/cn';

/* Notifications / Inbox: page header, the four tabs with live counts, and
   the toast every inbox action reports through. */
const ToastCtx = createContext<(message: string) => void>(() => {});
export const useInboxToast = () => useContext(ToastCtx);

export function NotificationsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { notices, unread, markAllRead } = useNotifications();
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);
  const toast = useCallback((text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 })), []);

  return (
    <ToastCtx.Provider value={toast}>
      <PageHeader
        icon={<RiNotification3Line />}
        title="Notifications"
        description="Updates, required actions and account notices in one place."
        actions={
          <>
            <TopbarButton label="Search">
              <RiSearch2Line />
            </TopbarButton>
            <TopbarButton label="Notifications">
              <RiNotification3Line />
            </TopbarButton>
            <Button
              disabled={!unread}
              onClick={() => {
                markAllRead();
                toast('All notifications marked as read');
              }}
            >
              <RiCheckDoubleLine />
              Mark all read
            </Button>
          </>
        }
      />
      <div className="px-4 pb-10 sm:px-8">
        <nav aria-label="Inbox views" className="flex h-12 items-stretch gap-6 overflow-x-auto border-y border-stroke-soft-200">
          {VIEWS.map((v) => {
            const active = pathname === v.href;
            const count = notices.filter((n) => inView(n, v.key)).length;
            return (
              <Link
                key={v.key}
                href={v.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex shrink-0 items-center gap-1.5 text-label-sm outline-none transition duration-200 ease-out focus-visible:text-text-strong-950',
                  active ? 'text-text-strong-950' : 'text-text-sub-600 hover:text-text-strong-950',
                )}
              >
                {v.label}
                <Badge key={count} tone={active ? 'primary' : 'primary-lighter'} size="sm" className="animate-[menu-in_200ms_ease-out] transition-colors duration-200">
                  {count}
                </Badge>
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
    </ToastCtx.Provider>
  );
}
