import type { ReactNode } from 'react';
import { ParametersMenu } from '@/components/admin/admin-shell';

export default function ParametersLayout({ children }: { children: ReactNode }) {
  return <ParametersMenu>{children}</ParametersMenu>;
}
