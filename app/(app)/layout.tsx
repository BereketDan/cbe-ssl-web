import type { ReactNode } from 'react';
import { Sidebar } from '@/components/layout/sidebar';
import { SessionGuard } from '@/components/layout/session-guard';
import { NetworkStatus } from '@/components/layout/network-status';
import { NotificationsProvider } from '@/components/notifications/notifications-store';
import { PreferencesRoot } from '@/components/settings/preferences';

/* Signed-in pages are rendered per request, never pre-built: Next.js sends
   pre-built pages with a year-long cache header (it overrides next.config),
   which would let a browser or proxy show them after sign-out. */
export const dynamic = 'force-dynamic';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <NotificationsProvider>
      <div className="flex min-h-screen flex-col bg-bg-white-0 lg:flex-row">
        <PreferencesRoot />
        <SessionGuard />
        <a
          href="#content"
          className="sr-only z-50 rounded-lg bg-bg-white-0 px-3 py-2 text-label-sm shadow-custom-md focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to content
        </a>
        <Sidebar />
        <main id="content" tabIndex={-1} className="flex min-w-0 flex-1 flex-col">
          <NetworkStatus />
          {children}
        </main>
      </div>
    </NotificationsProvider>
  );
}
