import { cookies } from 'next/headers';
import { VerifyForm } from '@/components/auth/verify-form';
import { maskEmail, PENDING_COOKIE, readPending, safeNext } from '@/lib/session';

/* The address comes from the signed sign-in cookie, not the URL, and is
   partly hidden. The middleware has already checked the cookie. */
export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, jar] = await Promise.all([searchParams, cookies()]);
  const pending = await readPending(jar.get(PENDING_COOKIE)?.value);
  return <VerifyForm email={pending ? maskEmail(pending.email) : 'your email'} next={safeNext(next)} />;
}
