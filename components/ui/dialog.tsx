'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { RiCloseLine } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Modal [1.1] on the native <dialog>, so focus is trapped and
   Escape closes it without extra code. 400px wide, 16px radius. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
  dismissible?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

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
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onCancel={(e) => { if (!dismissible) e.preventDefault(); }}
      onClick={(e) => dismissible && e.target === ref.current && onClose()}
      className={cn(
        'w-[400px] max-w-[calc(100vw-32px)] rounded-2xl bg-bg-white-0 p-0 text-text-strong-950 shadow-custom-md backdrop:bg-[#0E121B]/25 backdrop:backdrop-blur-[2px]',
        'open:animate-[menu-in_200ms_ease-out]',
        className,
      )}
    >
      <div className="flex items-start gap-3 border-b border-stroke-soft-200 px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-label-sm text-text-strong-950">
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="mt-1 text-paragraph-xs text-text-sub-600">
              {description}
            </p>
          )}
        </div>
        {dismissible && <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="flex size-6 items-center justify-center rounded-md text-text-soft-400 transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950"
        >
          <RiCloseLine className="size-[18px]" />
        </button>}
      </div>
      {children && <div className="px-5 py-4">{children}</div>}
      {footer && <div className="flex justify-end gap-3 border-t border-stroke-soft-200 px-5 py-4">{footer}</div>}
    </dialog>
  );
}
