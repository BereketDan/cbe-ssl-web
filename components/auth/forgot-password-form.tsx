'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { RiArrowLeftSLine, RiMailCheckLine, RiMailLine } from '@remixicon/react';
import { AuthHeading, authSubmitClass } from '@/components/auth/auth-parts';
import { buttonClass } from '@/components/ui/button';
import { LinkButton } from '@/components/ui/feedback';
import { Input } from '@/components/ui/input';

const RESEND_SECONDS = 60;

/* Forgot password (linked from Login; not drawn in the Figma file, built to
   match it). The confirmation reads the same whether or not the address
   has an account, so the page can't be used to find out who works here.
   Nothing is sent in the demo. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [pending, setPending] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendIn]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setError('Enter a valid email address.');
    setPending(true);
    await new Promise((r) => setTimeout(r, 500)); // swap for your reset endpoint
    setPending(false);
    setSentTo(value);
    setResendIn(RESEND_SECONDS);
  }

  if (sentTo) {
    return (
      <div className="flex w-full max-w-[371px] animate-[rise_300ms_ease-out_both] flex-col gap-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex size-24 items-center justify-center rounded-full bg-gradient-to-b from-[#717784]/10 to-[#717784]/0 p-4">
            <div className="flex size-16 items-center justify-center rounded-full bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200">
              <RiMailCheckLine className="size-8 text-primary-base" />
            </div>
          </div>
          <h1 className="font-display text-title-h5 text-text-strong-950">Check your email</h1>
          <p className="text-paragraph-md text-text-sub-600">
            If <span className="text-text-strong-950">{sentTo}</span> has an account, we’ve sent a link to reset the password. It works for 30 minutes.
          </p>
        </div>
        <p className="rounded-10 bg-bg-weak-50 px-3 py-2.5 text-paragraph-xs text-text-sub-600">Didn’t get it? Check spam, or ask the IT service desk on +211 920 000 100.</p>
        <button type="button" disabled={resendIn > 0} onClick={() => setResendIn(RESEND_SECONDS)} className={buttonClass({ variant: 'neutral-stroke', className: 'w-full' })}>
          {resendIn > 0 ? `Send again in ${resendIn}s` : 'Send again'}
        </button>
        <LinkButton href="/login" className="flex items-center justify-center gap-1 self-center no-underline">
          <RiArrowLeftSLine className="size-4" />
          Back to sign in
        </LinkButton>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-[371px] flex-col gap-6">
      <AuthHeading title="Reset your password" description="Enter your work email and we’ll send you a reset link." />
      <Input
        label="Email Address"
        name="email"
        type="email"
        required
        autoFocus
        maxLength={254}
        autoComplete="username"
        placeholder="hello@cbe.com.et"
        leadingIcon={<RiMailLine />}
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setError('');
        }}
        invalid={!!error}
        hint={error || undefined}
      />
      <button type="submit" disabled={pending} aria-busy={pending} className={authSubmitClass}>
        {pending ? 'Sending…' : 'Send reset link'}
      </button>
      <LinkButton href="/login" className="flex items-center justify-center gap-1 self-center no-underline">
        <RiArrowLeftSLine className="size-4" />
        Back to sign in
      </LinkButton>
    </form>
  );
}
