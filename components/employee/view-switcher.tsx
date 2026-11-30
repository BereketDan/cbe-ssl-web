'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

/* Align UI Segmented Control [1.1] used as the Employee view switcher:
   320px grey track, 4px padding, 28px segments; the current one is white
   with a small shadow. Each segment is a link so the views have URLs. */
const VIEWS = [
  { label: 'Employee', href: '/employee' },
  { label: 'Departments', href: '/employee/departments' },
  { label: 'Organization', href: '/employee/organization' },
];

export function ViewSwitcher() {
  const pathname = usePathname();
  return (
    <nav aria-label="Employee views" className="flex h-9 w-full max-w-[320px] shrink-0 gap-1 rounded-10 bg-bg-weak-50 p-1">
      {VIEWS.map((v) => {
        const active = pathname === v.href;
        return (
          <Link
            key={v.href}
            href={v.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex flex-1 items-center justify-center rounded-md p-1 text-label-sm outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40',
              active
                ? 'bg-bg-white-0 text-text-strong-950 shadow-[0_6px_10px_0_rgba(14,18,27,0.06),0_2px_4px_0_rgba(14,18,27,0.03)]'
                : 'text-text-soft-400 hover:text-text-sub-600',
            )}
          >
            {v.label}
          </Link>
        );
      })}
    </nav>
  );
}
