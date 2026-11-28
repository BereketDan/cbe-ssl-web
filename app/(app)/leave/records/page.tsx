import { Suspense } from 'react';
import { RecordsView } from '@/components/leave/records-view';

export default function LeaveRecordsPage() {
  return (
    <Suspense>
      <RecordsView />
    </Suspense>
  );
}
