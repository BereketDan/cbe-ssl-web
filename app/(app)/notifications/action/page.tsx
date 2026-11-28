import { Suspense } from 'react';
import { InboxView } from '@/components/notifications/inbox-view';

/* Notifications / Inbox / Action Required */
export default function ActionRequiredPage() {
  return (
    <Suspense>
      <InboxView view="action" />
    </Suspense>
  );
}
