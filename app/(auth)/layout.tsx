import type { ReactNode } from 'react';
import { CbeMark } from '@/components/brand/cbe-mark';
import { AuthShowcase } from '@/components/auth/auth-showcase';
import { LanguageSelect } from '@/components/auth/auth-parts';

/* 1440×900 in Figma: a 609px form column on the left, the showcase panel
   filling the rest. Below 1024px the panel drops away and the form stays. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-bg-white-0">
      <div className="relative flex min-h-screen w-full flex-col lg:w-[609px] lg:shrink-0">
        <CbeMark size="lg" className="absolute left-[52px] top-[41px]" />
        <main className="flex flex-1 flex-col items-center justify-center px-6 pb-12 pt-28">{children}</main>
        <footer className="mx-11 mb-6 flex items-center justify-between gap-3 lg:w-[520px]">
          <p className="text-subheading-xs uppercase text-text-soft-400">© 2026 Commercial Bank of Ethiopia</p>
          <LanguageSelect />
        </footer>
      </div>
      <AuthShowcase className="hidden lg:block" />
    </div>
  );
}
