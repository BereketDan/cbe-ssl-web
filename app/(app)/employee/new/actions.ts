'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { employeeRead } from '@/lib/employee-read';
import { isEmployeeRecordId } from '@/lib/employee-record';
import type { OnboardingState } from '@/components/employee/live-onboarding-form';

export async function onboardEmployee(_previous: OnboardingState, form: FormData): Promise<OnboardingState> {
  if (process.env.ERP_DIRECTORY_MODE !== 'postgres') notFound();
  const names = ['subsidiary', 'branch', 'position', 'grade', 'staffId', 'firstName', 'middleName', 'lastName',
    'sex', 'workEmail', 'employmentType', 'startDate', 'contractEnd'];
  const values = Object.fromEntries(names.map(name => {
    const value = form.get(name);
    return [name, typeof value === 'string' ? value : ''];
  }));
  const invalid = 'Check the employee details, assignment selections, and dates.';
  if (Object.values(values).some(value => value.length > 254)) {
    return { values: Object.fromEntries(Object.entries(values).map(([name, value]) => [name, value.slice(0, 254)])), error: invalid };
  }
  const response = await employeeRead('/erp/employees', '/employee/new', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
  if (response.ok) {
    const result = await response.json().catch(() => null);
    if (typeof result?.id === 'string' && isEmployeeRecordId(result.id)) {
      revalidatePath('/employee');
      redirect(`/employee/records/${result.id}`);
    }
  }
  const errors: Record<number, string> = {
    400: invalid,
    403: 'Your account does not have permission to create employees.',
    409: 'This staff ID or work email is already in use.',
  };
  return { values, error: errors[response.status] ?? 'The employee could not be saved. Try again.' };
}
