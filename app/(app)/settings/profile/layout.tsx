import type { ReactNode } from 'react';
import { ProfileFrame } from '@/components/settings/profile-views';

export default function MyProfileLayout({ children }: { children: ReactNode }) {
  return <ProfileFrame>{children}</ProfileFrame>;
}
