import { Suspense } from 'react';
import { InboxView } from '@/components/notifications/inbox-view';

/* Notifications / Inbox / Archived */
export default function ArchivedPage() {
  return (
    <Suspense>
      <InboxView view="archived" />
    </Suspense>
  );
}
