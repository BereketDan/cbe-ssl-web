import { Suspense } from 'react';
import { ActivityView } from '@/components/settings/security-views';

/* Settings / Security Activity / Unsuccessful Sign In */
export default function ActivityPage() {
  return (
    <Suspense>
      <ActivityView />
    </Suspense>
  );
}
