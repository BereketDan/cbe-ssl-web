import type { ReactNode } from 'react';
import { InputsMenu } from '@/components/payroll/payroll-shell';

export default function InputsLayout({ children }: { children: ReactNode }) {
  return <InputsMenu>{children}</InputsMenu>;
}
