import type { ReactNode } from 'react';
import { SecurityMenu } from '@/components/settings/settings-shell';
import { SecurityStats } from '@/components/settings/security-views';

export default function SecurityLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SecurityStats />
      <SecurityMenu>{children}</SecurityMenu>
    </>
  );
}
