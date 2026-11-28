'use client';

import { Fragment, useId, useState, type ReactNode } from 'react';
import { RiArrowDownSLine } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* The profile tab's collapsible sections: an 850 × 40 grey header with a
   chevron, then label/value pairs two to a row, 46px rows with a divider
   between. Labels sit at 0 and 456px, values 189px after each label. */
export function DetailSection({
  title,
  defaultOpen = false,
  items,
  empty,
}: {
  title: string;
  defaultOpen?: boolean;
  items: { label: string; value: ReactNode }[];
  empty?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  const rows: { label: string; value: ReactNode }[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));

  return (
    <section>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex h-10 w-full items-center gap-1.5 rounded-lg bg-bg-weak-50 px-[18px] text-left text-label-sm text-[#262626] outline-none transition duration-200 ease-out hover:bg-bg-soft-200 focus-visible:ring-2 focus-visible:ring-primary-base/40"
        >
          <RiArrowDownSLine aria-hidden className={cn('size-5 text-text-sub-600 transition-transform duration-200 ease-out', open && 'rotate-180')} />
          {title}
        </button>
      </h3>
      <div id={panelId} hidden={!open} className="pb-[7px]">
        {items.length === 0 ? (
          <p className="px-1 py-3 text-paragraph-sm text-text-soft-400">{empty ?? 'Nothing recorded yet.'}</p>
        ) : (
          <dl className="divide-y divide-stroke-soft-200">
            {rows.map((row, i) => (
              <div key={i} className="grid grid-cols-1 items-center gap-x-4 gap-y-1 px-1 py-2 sm:h-[46px] sm:grid-cols-[173px_1fr_173px_1fr] sm:py-0">
                {row.map((item) => (
                  <Fragment key={item.label}>
                    <dt className="text-label-xs text-text-soft-400">{item.label}</dt>
                    <dd className="truncate text-paragraph-sm text-text-strong-950">{item.value}</dd>
                  </Fragment>
                ))}
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
