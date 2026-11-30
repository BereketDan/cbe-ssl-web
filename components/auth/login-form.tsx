'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { RiEyeLine, RiEyeOffLine, RiLock2Line, RiMailLine } from '@remixicon/react';
import { AuthHeading, BackButton, authSubmitClass } from '@/components/auth/auth-parts';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, LinkButton } from '@/components/ui/feedback';
import { Input } from '@/components/ui/input';
import { signIn } from '@/lib/auth';

/* Authentication / Login: Default, Incorrect Credentials and Session Expired
   are one form. Wrong credentials redden both fields and put the message
   under the password; an expired session adds the alert and a Go back
   button. Too many wrong tries lock the form with a countdown. */
export function LoginForm({ sessionExpired = false, next }: { sessionExpired?: boolean; next?: string }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [lockedFor, setLockedFor] = useState(0);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (lockedFor <= 0) return;
    const t = window.setTimeout(() => setLockedFor((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [lockedFor]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || lockedFor > 0) return;
    const data = new FormData(e.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    if (!email || !password) return setError('Enter your email address and password.');
    setPending(true);
    const res = await signIn(email, password, data.get('remember') === 'on');
    setPending(false);
    if (res.ok) {
      router.push(next ? `/verify?next=${encodeURIComponent(next)}` : '/verify');
      return;
    }
    if (res.error === 'locked') {
      setLockedFor(res.retryAfter ?? 60);
      setError('');
    } else if (res.error === 'network') {
      setError('Can’t reach the server. Check your connection and try again.');
    } else {
      setError(res.attemptsLeft && res.attemptsLeft <= 2 ? `incorrect email or password. ${res.attemptsLeft} ${res.attemptsLeft === 1 ? 'try' : 'tries'} left.` : 'incorrect email or password.');
    }
  }

  const locked = lockedFor > 0;

  return (
    <>
      {sessionExpired && <BackButton />}
      <div className="w-full max-w-[371px]">
        <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
          <AuthHeading title="Login to your account" description="Enter your details to login." />

          <div className="flex flex-col gap-3">
            <Input
              label="Email Address"
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="username"
              placeholder="hello@cbe.com.et"
              leadingIcon={<RiMailLine />}
              invalid={!!error}
              onChange={() => setError('')}
            />
            <Input
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              maxLength={128}
              autoComplete="current-password"
              placeholder="• • • • • • • • • •"
              leadingIcon={<RiLock2Line />}
              invalid={!!error}
              hint={error || undefined}
              onChange={() => setError('')}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="flex shrink-0 text-text-soft-400 transition duration-200 ease-out hover:text-text-sub-600 [&>svg]:size-5"
                >
                  {showPassword ? <RiEyeOffLine /> : <RiEyeLine />}
                </button>
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <Checkbox name="remember" label="Keep me logged in" />
            <LinkButton href="/forgot-password">Forgot password?</LinkButton>
          </div>

          {locked && (
            <Alert className="animate-[rise_200ms_ease-out_both]">
              Too many attempts. Try again in <span className="tabular-nums">{lockedFor}s</span>.
            </Alert>
          )}

          <button type="submit" disabled={pending || locked} aria-busy={pending} className={authSubmitClass}>
            {pending ? 'Signing in…' : locked ? `Locked · ${lockedFor}s` : 'Sign in'}
          </button>
        </form>

        {/* copy is as written in the file; replace before launch */}
        {sessionExpired && <Alert className="mt-8">Session expiration notice and sign-in action</Alert>}
      </div>
    </>
  );
}
