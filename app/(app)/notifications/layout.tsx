import type { ReactNode } from 'react';
import { NotificationsShell } from '@/components/notifications/notifications-shell';

export default function NotificationsLayout({ children }: { children: ReactNode }) {
  return <NotificationsShell>{children}</NotificationsShell>;
}
