import { EmployeeHeader } from '@/components/employee/employee-header';
import { OrgChart } from '@/components/employee/org-chart';

export default function OrganizationPage() {
  return (
    <>
      <EmployeeHeader action="none" />
      <OrgChart />
    </>
  );
}
