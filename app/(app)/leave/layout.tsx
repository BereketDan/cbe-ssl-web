import type { ReactNode } from 'react';
import { LeaveShell } from '@/components/leave/leave-shell';

export default function LeaveLayout({ children }: { children: ReactNode }) {
  return <LeaveShell>{children}</LeaveShell>;
}
