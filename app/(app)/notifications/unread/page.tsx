import { Suspense } from 'react';
import { InboxView } from '@/components/notifications/inbox-view';

/* Notifications / Inbox / Unread */
export default function UnreadPage() {
  return (
    <Suspense>
      <InboxView view="unread" />
    </Suspense>
  );
}
