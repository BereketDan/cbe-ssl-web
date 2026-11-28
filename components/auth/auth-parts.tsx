'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { RiArrowLeftSLine, RiGlobalLine, RiUserLine } from '@remixicon/react';
import { buttonClass } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/cn';

/* Title block shared by every sign-in screen: the 96px soft circle around a
   64px Key Icon, then a 24px title and a 16px description. */
export function AuthHeading({ title, description }: { title: string; description: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="flex size-24 items-center justify-center rounded-full bg-gradient-to-b from-[#717784]/10 to-[#717784]/0 p-4">
        <div className="flex size-16 items-center justify-center rounded-full bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200">
          <RiUserLine className="size-8 text-text-sub-600" />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-title-h5 text-text-strong-950">{title}</h1>
        <p className="text-paragraph-md text-text-sub-600">{description}</p>
      </div>
    </div>
  );
}

/* The Sign in and Verify buttons. The file builds this one by hand: a #6B1870
   base with image overlays, so the gradient is the closest CSS equivalent. */
export const authSubmitClass = buttonClass({
  className:
    'w-full bg-[linear-gradient(90deg,#6B1870_0%,#9F338E_100%)] hover:bg-[linear-gradient(90deg,#5A1460_0%,#86287A_100%)] disabled:text-text-white-0 disabled:opacity-60',
});

export function BackButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.back()}
      className={buttonClass({ variant: 'neutral-stroke', size: 'xs', className: cn('absolute right-[50px] top-[42px]', className) })}
    >
      <RiArrowLeftSLine />
      Go back
    </button>
  );
}

export function LanguageSelect() {
  return <Select size="inline" icon={<RiGlobalLine />} options={['ENG', 'አማ']} aria-label="Language" />;
}
