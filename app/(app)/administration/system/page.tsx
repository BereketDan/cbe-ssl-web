import { Suspense } from 'react';
import { AuditView } from '@/components/admin/org-system-views';

/* Administration / System / Read Only Audit Log */
export default function AuditPage() {
  return (
    <Suspense>
      <AuditView />
    </Suspense>
  );
}
