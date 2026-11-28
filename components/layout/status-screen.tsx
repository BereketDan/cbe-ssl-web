import type { ReactNode } from 'react';
import { CbeMark } from '@/components/brand/cbe-mark';
import { cn } from '@/lib/cn';

/* Shared look for the not-found and error screens: the big code in soft
   purple, a title, a line of help and the actions. */
export function StatusScreen({
  code,
  title,
  description,
  actions,
  detail,
  standalone = false,
}: {
  code: string;
  title: string;
  description: ReactNode;
  actions: ReactNode;
  detail?: ReactNode;
  /* outside the app frame (no sidebar): show the bank mark too */
  standalone?: boolean;
}) {
  return (
    <div className={cn('flex flex-1 flex-col items-center justify-center px-6 py-16 text-center', standalone && 'min-h-screen')}>
      {standalone && <CbeMark size="lg" className="mb-10" />}
      <p
        aria-hidden
        className="animate-[rise_400ms_ease-out_both] bg-gradient-to-b from-primary-base/40 to-primary-base/5 bg-clip-text font-display text-[96px] font-semibold leading-none tracking-tight text-transparent sm:text-[128px]"
      >
        {code}
      </p>
      <h1 className="mt-4 animate-[rise_400ms_ease-out_both] text-title-h5 text-text-strong-950 [animation-delay:60ms]">{title}</h1>
      <p className="mt-2 max-w-[440px] animate-[rise_400ms_ease-out_both] text-paragraph-md text-text-sub-600 [animation-delay:120ms]">{description}</p>
      <div className="mt-8 flex animate-[rise_400ms_ease-out_both] flex-wrap items-center justify-center gap-3 [animation-delay:180ms]">{actions}</div>
      {detail && <div className="mt-6 animate-[rise_400ms_ease-out_both] text-paragraph-xs text-text-soft-400 [animation-delay:240ms]">{detail}</div>}
    </div>
  );
}
