import type { ReactNode } from 'react';
import { WorkflowsMenu } from '@/components/admin/admin-shell';

export default function WorkflowsLayout({ children }: { children: ReactNode }) {
  return <WorkflowsMenu>{children}</WorkflowsMenu>;
}
