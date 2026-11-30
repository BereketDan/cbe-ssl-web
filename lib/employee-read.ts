import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authBackend } from '@/lib/auth-backend';
import { SESSION_COOKIE } from '@/lib/session';

export async function employeeRead(path: string, returnTo: string, init?: RequestInit) {
  const login = '/login?reason=expired&next=' + encodeURIComponent(returnTo);
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) redirect(login);
  const headers = new Headers(init?.headers);
  headers.set('Authorization', 'Bearer ' + token);
  const response = await authBackend(path, { ...init, headers });
  if (response.status === 401) redirect(login);
  return response;
}
