import { AddEmployeeForm } from '@/components/employee/add-employee-form';
import { EmployeeHeader } from '@/components/employee/employee-header';
import { EmployeeReadUnavailable } from '@/components/employee/employee-read-unavailable';
import { LiveOnboardingForm, type OnboardingOptions } from '@/components/employee/live-onboarding-form';
import { employeeRead } from '@/lib/employee-read';
import { onboardEmployee } from './actions';

export default async function AddEmployeePage() {
  if (process.env.ERP_DIRECTORY_MODE === 'postgres') {
    const response = await employeeRead('/erp/employees/onboarding/options', '/employee/new');
    const options: OnboardingOptions | null = response.ok ? await response.json().catch(() => null) : null;
    return (
      <>
        <EmployeeHeader action="none" />
        {options ? <LiveOnboardingForm options={options} action={onboardEmployee} /> : (
          <EmployeeReadUnavailable status={response.status} href="/employee/new" label="Employee onboarding" />
        )}
      </>
    );
  }
  return (
    <>
      <EmployeeHeader action="none" />
      <AddEmployeeForm />
    </>
  );
}
