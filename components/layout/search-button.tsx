'use client';

import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/* The header's Search icon: focuses the search box on this page (the same
   as ⌘1 / Ctrl+1) and scrolls it into view. Pages without one get a short
   wiggle and a tooltip instead of a dead click. */
export function SearchButton({ children }: { children: ReactNode }) {
  const [none, setNone] = useState(0);
  return (
    <button
      type="button"
      aria-label="Search this page"
      title={none ? 'This page has no search' : 'Search this page (Ctrl+1)'}
      onClick={() => {
        const field = document.querySelector<HTMLInputElement>('main input[type="search"]');
        if (!field) return setNone((n) => n + 1);
        field.scrollIntoView({ block: 'center', behavior: 'smooth' });
        field.focus({ preventScroll: true });
      }}
      className={cn(
        'flex size-10 items-center justify-center rounded-10 text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40 [&>svg]:size-5',
      )}
    >
      <span key={none} className={cn('flex', none > 0 && 'animate-[shake_300ms_ease-in-out]')}>
        {children}
      </span>
    </button>
  );
}
