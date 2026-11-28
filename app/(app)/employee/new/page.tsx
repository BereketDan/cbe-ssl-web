import { AddEmployeeForm } from '@/components/employee/add-employee-form';
import { EmployeeHeader } from '@/components/employee/employee-header';

export default function AddEmployeePage() {
  return (
    <>
      <EmployeeHeader action="none" />
      <AddEmployeeForm />
    </>
  );
}
