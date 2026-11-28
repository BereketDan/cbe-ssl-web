import type { ReactNode } from 'react';
import { EmployeeHeader } from '@/components/employee/employee-header';
import { ProfileHeader } from '@/components/employee/profile-header';
import { prototypeProfile } from '@/components/employee/profile-tabs';

/* Employee / Fiker Besufikad Profile. The file draws an 848px column at
   1440; here the column fills the width beside the sidebar at any size. */
export default function EmployeeProfileLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <EmployeeHeader />
      <div className="px-4 pb-10 sm:px-8">
        <div className="min-w-0">
          <ProfileHeader employee={prototypeProfile.employee} />
          {children}
        </div>
      </div>
    </>
  );
}
