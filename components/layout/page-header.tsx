import type { ReactNode } from 'react';
import { SearchButton } from '@/components/layout/search-button';
import { NotificationBell } from '@/components/notifications/notification-bell';

/* Align UI Page Header [1.1], Left Icon: 88px tall, 20px top and bottom,
   32px sides. On narrow screens the actions wrap under the title. */
export function PageHeader({
  icon,
  title,
  description,
  actions,
}: {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex min-h-[88px] shrink-0 flex-wrap items-center gap-3 bg-bg-white-0 px-4 py-5 sm:px-8">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-bg-white-0 text-text-sub-600 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 [&>svg]:size-6">
        {icon}
      </div>
      <div className="min-w-0 flex-1 basis-48">
        <h1 className="break-words text-label-lg text-text-strong-950">{title}</h1>
        <p className="mt-1 break-words text-paragraph-sm text-text-sub-600">{description}</p>
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

/* Align UI Topbar Item Button [1.0]: 40px, icon only. The Notifications
   one is the live bell (unread count and latest notices); Search jumps to
   the page's search box. */
export function TopbarButton({ label, children }: { label: string; children: ReactNode }) {
  if (label === 'Notifications') return <NotificationBell />;
  if (label === 'Search') return <SearchButton>{children}</SearchButton>;
  return (
    <button
      type="button"
      aria-label={label}
      className="flex size-10 items-center justify-center rounded-10 text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40 [&>svg]:size-5"
    >
      {children}
    </button>
  );
}
