import { headers } from 'next/headers';
import { ForgotPasswordForm, ResetPasswordForm } from '@/components/auth/forgot-password-form';

/* Authentication / Forgot password (not in the Figma file; built to match) */
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const [incoming, { token }] = await Promise.all([headers(), searchParams]);
  const demo = incoming.get('x-cbe-local-demo') === '1';
  return !demo && typeof token === 'string' ? <ResetPasswordForm token={token} /> : <ForgotPasswordForm demo={demo} />;
}
