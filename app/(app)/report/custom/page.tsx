import { Suspense } from 'react';
import { CustomReportsView } from '@/components/report/custom-reports-view';

/* Report / Custom Reports / Builder before Preview and Department Preview Results */
export default function CustomReportsPage() {
  return (
    <Suspense>
      <CustomReportsView />
    </Suspense>
  );
}
