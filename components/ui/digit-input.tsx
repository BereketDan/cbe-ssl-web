'use client';

import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

/* Align UI Digit Input [1.1]: one box per digit. Typing moves forward,
   Backspace on an empty box moves back, and a pasted code fills every box. */
export function DigitInput({
  length = 4,
  invalid = false,
  onComplete,
}: {
  length?: number;
  invalid?: boolean;
  onComplete?: (code: string) => void;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(''));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const commit = (next: string[]) => {
    setDigits(next);
    if (next.every(Boolean)) onComplete?.(next.join(''));
  };

  const onType = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, '').slice(-1);
    const next = digits.slice();
    next[i] = d;
    commit(next);
    if (d) focus(i + 1);
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault();
      const next = digits.slice();
      next[i - 1] = '';
      setDigits(next);
      focus(i - 1);
    }
    if (e.key === 'ArrowLeft') focus(i - 1);
    if (e.key === 'ArrowRight') focus(i + 1);
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const code = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!code) return;
    e.preventDefault();
    const next = Array.from({ length }, (_, i) => code[i] ?? '');
    commit(next);
    focus(code.length);
  };

  return (
    <div role="group" aria-label="Verification code" className="flex gap-2.5">
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={digit}
          onChange={(e) => onType(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          maxLength={1}
          className={cn(
            'h-16 w-full min-w-0 rounded-10 bg-bg-white-0 text-center font-display text-title-h5 text-text-strong-950 caret-primary-base shadow-regular-xs outline-none ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out',
            'hover:bg-bg-weak-50 focus:bg-bg-white-0 focus:ring-stroke-strong-950',
            invalid && 'ring-state-error focus:ring-state-error',
          )}
        />
      ))}
    </div>
  );
}
