'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, type InputHTMLAttributes } from 'react';
import { RiSearch2Line } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Text Input [1.1], Search, Small (36): 8px radius, a soft
   search icon and a ⌘1 hint. ⌘1 / Ctrl+1 focuses it from anywhere on
   the page. */
export const SearchField = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { shortcut?: boolean }>(
  function SearchField({ className, shortcut = true, ...props }, ref) {
    const inputRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

    useEffect(() => {
      if (!shortcut) return;
      const onKey = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === '1') {
          e.preventDefault();
          inputRef.current?.focus();
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [shortcut]);

    return (
      <label
        className={cn(
          'flex h-9 items-center gap-2 rounded-lg bg-bg-white-0 py-2 pl-2.5 pr-2 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out',
          'hover:bg-bg-weak-50 hover:shadow-none hover:ring-transparent focus-within:bg-bg-white-0 focus-within:ring-stroke-strong-950',
          className,
        )}
      >
        <RiSearch2Line aria-hidden className="size-5 shrink-0 text-text-soft-400" />
        <input
          ref={inputRef}
          type="search"
          placeholder="Search..."
          className="min-w-0 flex-1 bg-transparent text-paragraph-sm text-text-strong-950 outline-none placeholder:text-text-soft-400"
          {...props}
        />
        {shortcut && (
          <kbd className="rounded bg-bg-white-0 px-1.5 py-0.5 font-sans text-label-xs text-text-soft-400 ring-1 ring-inset ring-stroke-soft-200">
            ⌘1
          </kbd>
        )}
      </label>
    );
  },
);
