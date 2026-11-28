import type { ReactNode } from 'react';
import { AccessMenu } from '@/components/admin/admin-shell';

export default function AccessLayout({ children }: { children: ReactNode }) {
  return <AccessMenu>{children}</AccessMenu>;
}
