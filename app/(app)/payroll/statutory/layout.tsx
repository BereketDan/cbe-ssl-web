import type { ReactNode } from 'react';
import { StatutoryMenu } from '@/components/payroll/payroll-shell';

export default function StatutoryLayout({ children }: { children: ReactNode }) {
  return <StatutoryMenu>{children}</StatutoryMenu>;
}
