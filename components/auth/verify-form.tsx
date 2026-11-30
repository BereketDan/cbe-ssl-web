'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AuthHeading, BackButton, authSubmitClass } from '@/components/auth/auth-parts';
import { DigitInput } from '@/components/ui/digit-input';
import { resendCode, verifyCode } from '@/lib/auth';

const RESEND_SECONDS = 30;

/* Authentication / Verification Code / Code Entry. A wrong code says how
   many tries are left; after five, or after 10 minutes, you start again
   from the password. Resend has a 30-second cooldown. */
export function VerifyForm({ demo, email, next }: { demo: boolean; email: string; next: string }) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [resendIn, setResendIn] = useState(RESEND_SECONDS);
  const [resent, setResent] = useState(false);
  const [sending, setSending] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendIn]);

  async function submit(value = code) {
    if (pending) return;
    if (value.length < 4) return setError('Enter all four digits.');
    setPending(true);
    const res = await verifyCode(value);
    setPending(false);
    if (res.ok) {
      router.replace(next);
      router.refresh();
      return;
    }
    if (res.error === 'expired' || res.error === 'locked') {
      router.replace(res.error === 'locked' ? '/login?reason=expired' : '/login');
      return;
    }
    setError(res.error === 'network' ? 'Can’t reach the server. Try again.' : `That code doesn’t match.${res.attemptsLeft ? ` ${res.attemptsLeft} ${res.attemptsLeft === 1 ? 'try' : 'tries'} left.` : ''}`);
    setAttempt((n) => n + 1);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submit();
  }

  async function resend() {
    setSending(true);
    setError('');
    const response = await resendCode();
    setSending(false);
    if (response.ok) {
      setResendIn(RESEND_SECONDS);
      setResent(true);
      setCode('');
      setAttempt((n) => n + 1);
    } else if (response.error === 'expired') {
      router.replace('/login?reason=expired');
    } else if (response.error === 'locked') {
      setResendIn(response.retryAfter ?? RESEND_SECONDS);
    } else {
      setError('Could not resend your code. Please try again.');
    }
  }

  return (
    <>
      <BackButton />
      <form method="post" onSubmit={onSubmit} className="flex w-full max-w-[371px] flex-col gap-6">
        <AuthHeading
          title="Enter Verification Code"
          description={
            demo ? <>Use the demo code for <span className="text-text-strong-950">{email}</span>.</> : <>
              We’ve sent a code to <span className="text-text-strong-950">{email}</span>
            </>
          }
        />
        <hr className="mx-auto w-[366px] max-w-full border-stroke-soft-200" />
        <div className={error ? 'animate-[shake_300ms_ease-in-out]' : undefined} key={attempt}>
          <DigitInput
            invalid={!!error}
            onComplete={(value) => {
              setCode(value);
              setError('');
              void submit(value);
            }}
          />
        </div>
        <div className="-mt-3 flex min-h-5 flex-wrap items-center justify-between gap-2 text-paragraph-xs">
          {error ? (
            <p role="alert" className="text-state-error">
              {error}
            </p>
          ) : demo ? (
            <p className="text-text-soft-400">
              Demo: nothing is sent. Use <span className="font-medium tabular-nums text-text-sub-600">2468</span>.
            </p>
          ) : null}
          {!demo && <button
            type="button"
            disabled={resendIn > 0 || pending || sending}
            onClick={() => void resend()}
            className="rounded text-label-xs text-primary-base outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40 disabled:text-text-disabled-300 disabled:no-underline"
          >
            {sending ? 'Sending…' : resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
          </button>}
        </div>
        {resent && resendIn > RESEND_SECONDS - 4 && (
          <p role="status" className="-mt-3 animate-[rise_200ms_ease-out_both] text-paragraph-xs text-state-success">
            A new code is on its way.
          </p>
        )}
        <button type="submit" disabled={pending} aria-busy={pending} className={authSubmitClass}>
          {pending ? 'Verifying…' : 'Verify'}
        </button>
      </form>
    </>
  );
}
