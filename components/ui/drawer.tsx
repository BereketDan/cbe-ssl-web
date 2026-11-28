'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { RiCloseLine } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Drawer [1.1] on the native <dialog>: 400px wide, 8px from the
   window edges, 20px radius, over the Modal Overlay (#333 at 24%). Header
   with title, optional subtitle and close; scrolling body; footer with
   two buttons. Slides in from the right; Escape and the overlay close it. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cn(
        'fixed inset-y-2 left-auto right-2 m-0 h-auto max-h-none w-[400px] max-w-[calc(100vw-16px)] overflow-hidden rounded-[20px] bg-bg-white-0 p-0 text-text-strong-950 shadow-custom-md',
        'backdrop:bg-[#333333]/25 open:flex open:flex-col open:animate-[drawer-in_300ms_ease-out]',
        className,
      )}
    >
      <header className="flex shrink-0 items-start gap-4 p-5">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-label-lg text-text-strong-950">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-paragraph-sm text-text-sub-600">{subtitle}</p>}
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="flex size-6 items-center justify-center rounded-md text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base/40"
        >
          <RiCloseLine className="size-5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      {footer && <footer className="flex shrink-0 gap-4 border-t border-stroke-soft-200 p-5 [&>*]:flex-1">{footer}</footer>}
    </dialog>
  );
}

/* Align UI Content Divider [1.1], Solid Text: 28px grey band with an uppercase label */
export function DrawerSection({ label }: { label: string }) {
  return <div className="bg-bg-weak-50 px-5 py-1.5 text-subheading-xs uppercase text-text-soft-400">{label}</div>;
}
