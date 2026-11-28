import { Suspense } from 'react';
import { RequestsView } from '@/components/leave/requests-view';

/* useSearchParams needs a Suspense boundary in the App Router */
export default function LeaveRequestsPage() {
  return (
    <Suspense>
      <RequestsView />
    </Suspense>
  );
}
