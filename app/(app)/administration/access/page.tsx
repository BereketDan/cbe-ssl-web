import { Suspense } from 'react';
import { AccountsView } from '@/components/admin/access-views';

/* Administration / Access / Workforce Accounts, with the Samuel Solomon
   Account Details Drawer and the Propose Account Access Change Drawer */
export default function AccessPage() {
  return (
    <Suspense>
      <AccountsView />
    </Suspense>
  );
}
