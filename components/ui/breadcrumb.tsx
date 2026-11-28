import Link from 'next/link';
import { Fragment } from 'react';
import { RiArrowLeftSLine } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Breadcrumb Items [1.1] with the file's back chevron in front:
   "‹ Employee / Fiker Besufikad". The chevron goes to the parent item. */
export function Breadcrumb({ items, className }: { items: { label: string; href?: string }[]; className?: string }) {
  const parent = [...items].reverse().find((i) => i.href);
  return (
    <nav aria-label="Breadcrumb" className={cn('flex items-center gap-2', className)}>
      {parent?.href && (
        <Link
          href={parent.href}
          aria-label={`Back to ${parent.label}`}
          className="rounded text-text-sub-600 outline-none transition duration-200 ease-out hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40"
        >
          <RiArrowLeftSLine className="size-5" />
        </Link>
      )}
      <ol className="flex min-w-0 items-center gap-2 text-label-sm">
        {items.map((item, i) => (
          <Fragment key={item.label}>
            {i > 0 && (
              <li aria-hidden className="text-text-sub-600">
                /
              </li>
            )}
            <li className="min-w-0 truncate">
              {item.href ? (
                <Link href={item.href} className="text-text-sub-600 transition duration-200 ease-out hover:text-text-strong-950">
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-text-strong-950">
                  {item.label}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
