import { LoginForm } from '@/components/auth/login-form';
import { safeNext } from '@/lib/session';

/* /login, /login?reason=expired and /login?next=/payroll (back to that page after signing in) */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string; next?: string }> }) {
  const { reason, next } = await searchParams;
  const target = safeNext(next, '');
  return <LoginForm sessionExpired={reason === 'expired'} next={target || undefined} />;
}
