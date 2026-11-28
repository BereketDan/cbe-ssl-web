'use client';

import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { DEMO_CODE } from '@/lib/data/settings';
import { cn } from '@/lib/cn';

/* Six one-digit boxes, as on the sign-in Verification screen: typing moves
   to the next box, Backspace goes back, pasting fills all six. The demo
   code is shown under it, since nothing is really sent. */
export function CodeInput({ value, onChange, invalid, autoFocus = true }: { value: string; onChange: (v: string) => void; invalid?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  function set(i: number, d: string) {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').slice(0, 6));
  }

  function onKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault();
      set(i - 1, '');
      refs.current[i - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    e.preventDefault();
    onChange(text);
    refs.current[Math.min(text.length, 5)]?.focus();
  }

  return (
    <div className={cn('flex gap-2', invalid && 'animate-[shake_300ms_ease-in-out]')} role="group" aria-label="Verification code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          value={d}
          onPaste={onPaste}
          onKeyDown={(e) => onKey(i, e)}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(-1);
            set(i, v);
            if (v && i < 5) refs.current[i + 1]?.focus();
          }}
          className={cn(
            'size-11 rounded-10 bg-bg-white-0 text-center text-label-lg tabular-nums text-text-strong-950 shadow-regular-xs outline-none ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out focus:ring-2 focus:ring-primary-base/50',
            d && 'ring-stroke-sub-300',
            invalid && 'ring-state-error focus:ring-state-error',
          )}
        />
      ))}
    </div>
  );
}

/* the code-check step used by every security drawer. Five wrong codes in a
   row pause it for 30 seconds (the real check belongs on the server). */
const MAX_TRIES = 5;
const PAUSE_SECONDS = 30;

export function useCodeCheck() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [fails, setFails] = useState(0);
  const [until, setUntil] = useState(0);
  return {
    code,
    error,
    setCode: (v: string) => {
      setCode(v);
      setError('');
    },
    reset: () => {
      setCode('');
      setError('');
    },
    check: () => {
      const wait = Math.ceil((until - Date.now()) / 1000);
      if (wait > 0) {
        setError(`Too many wrong codes. Try again in ${wait}s.`);
        return false;
      }
      if (code.length < 6) {
        setError('Enter all six digits.');
        return false;
      }
      if (code !== DEMO_CODE) {
        const n = fails + 1;
        if (n >= MAX_TRIES) {
          setFails(0);
          setUntil(Date.now() + PAUSE_SECONDS * 1000);
          setError(`Too many wrong codes. Try again in ${PAUSE_SECONDS}s.`);
        } else {
          setFails(n);
          setError(`That code doesn’t match. ${MAX_TRIES - n} ${MAX_TRIES - n === 1 ? 'try' : 'tries'} left.`);
        }
        setCode('');
        return false;
      }
      setFails(0);
      return true;
    },
  };
}

export function DemoCodeHint() {
  return (
    <p className="text-paragraph-xs text-text-soft-400">
      Demo: nothing is sent. Use <span className="font-medium tabular-nums text-text-sub-600">{DEMO_CODE}</span>.
    </p>
  );
}
