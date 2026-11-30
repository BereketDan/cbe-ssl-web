'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { employeeRead } from '@/lib/employee-read';
import { isEmployeeRecordId, type EmployeeName } from '@/lib/employee-record';

export async function saveEmployeeName(employeeId: string, previous: EmployeeName & { error?: string }, form: FormData) {
  if (process.env.ERP_DIRECTORY_MODE !== 'postgres' || !isEmployeeRecordId(employeeId)) notFound();
  const firstName = form.get('firstName');
  const middleName = form.get('middleName');
  const lastName = form.get('lastName');
  const revision = form.get('revision');
  const invalid = 'Enter a first and last name. Each name can contain up to 100 characters.';
  if (typeof firstName !== 'string' || typeof middleName !== 'string' || typeof lastName !== 'string'
    || typeof revision !== 'string' || !isEmployeeRecordId(revision)) {
    return { ...previous, error: invalid };
  }
  const values = { firstName, middleName, lastName, revision };
  if (!firstName.trim() || !lastName.trim() || [firstName, middleName, lastName].some(name => name.length > 100 || /\p{Cc}/u.test(name))) {
    return { ...values, error: invalid };
  }
  const href = `/employee/records/${employeeId}`;
  const response = await employeeRead(`/erp/employees/${employeeId}/name`, href + '/edit', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
  if (response.ok) {
    revalidatePath(href);
    revalidatePath('/employee');
    redirect(href);
  }
  const errors: Record<number, string> = {
    400: invalid,
    403: 'Your account does not have permission to edit workforce records.',
    404: 'This employee record is no longer available.',
    409: 'Someone changed this name while you were editing. Reload the page to see the latest name before making another edit.',
  };
  return { ...values, error: errors[response.status] ?? 'The name could not be saved. Try again.' };
}
