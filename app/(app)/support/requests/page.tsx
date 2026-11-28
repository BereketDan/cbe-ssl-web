import { Suspense } from 'react';
import { RequestsView } from '@/components/support/requests-view';

/* Support / My requests (not in the Figma file; designed to match) */
export default function RequestsPage() {
  return (
    <Suspense>
      <RequestsView />
    </Suspense>
  );
}
