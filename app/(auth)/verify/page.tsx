import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { VerifyForm } from '@/components/auth/verify-form';
import { lookupAuth } from '@/lib/auth-backend';
import { maskEmail, PENDING_COOKIE, readPending, safeNext } from '@/lib/session';

/* The address comes from the signed sign-in cookie, not the URL, and is
   partly hidden. The middleware has already checked the cookie. */
export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, jar, incoming] = await Promise.all([searchParams, cookies(), headers()]);
  const demo = incoming.get('x-cbe-local-demo') === '1';
  const token = jar.get(PENDING_COOKIE)?.value;
  const pending = demo ? { email: (await readPending(token))?.email, status: 401 } : await lookupAuth('pending', token);
  if (!pending.email && pending.status === 401) redirect('/login');
  if (!pending.email) return <p role="alert">Verification is temporarily unavailable. Refresh to try again.</p>;
  return <VerifyForm demo={demo} email={maskEmail(pending.email)} next={safeNext(next)} />;
}
