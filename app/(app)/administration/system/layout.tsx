import type { ReactNode } from 'react';
import { SystemMenu } from '@/components/admin/admin-shell';

export default function SystemLayout({ children }: { children: ReactNode }) {
  return <SystemMenu>{children}</SystemMenu>;
}
