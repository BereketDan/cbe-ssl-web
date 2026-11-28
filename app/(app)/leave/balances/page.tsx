import { Suspense } from 'react';
import { BalancesView } from '@/components/leave/balances-view';

export default function LeaveBalancesPage() {
  return (
    <Suspense>
      <BalancesView />
    </Suspense>
  );
}
