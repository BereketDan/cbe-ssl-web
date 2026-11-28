import type { ReactNode } from 'react';
import { RunMenu } from '@/components/payroll/payroll-shell';

export default function RunLayout({ children }: { children: ReactNode }) {
  return <RunMenu>{children}</RunMenu>;
}
