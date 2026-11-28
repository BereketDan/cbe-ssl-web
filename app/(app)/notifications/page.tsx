import { Suspense } from 'react';
import { InboxView } from '@/components/notifications/inbox-view';

/* Notifications / Inbox / All Notifications */
export default function AllNotificationsPage() {
  return (
    <Suspense>
      <InboxView view="all" />
    </Suspense>
  );
}
