'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/* Align UI Tab Menu Vertical [1.1], Card style, used as a pop-up menu:
   10px padding, 8px between 28px items, 20px icons. Opens below the
   trigger, closes on Escape, outside click or after a choice, and the
   arrow keys move between items. */
export type MenuItem = {
  label: string;
  icon?: ComponentType<{ className?: string }>;
  href?: string;
  onSelect?: () => void;
  danger?: boolean;
};

export function Menu({
  label,
  trigger,
  items,
  align = 'end',
  triggerClassName,
  menuClassName,
}: {
  label: string;
  trigger: ReactNode;
  items: MenuItem[];
  align?: 'start' | 'end';
  triggerClassName?: string;
  menuClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') return close();
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const nodes = [...(listRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = nodes.indexOf(document.activeElement as HTMLElement);
    nodes[(i + (e.key === 'ArrowDown' ? 1 : -1) + nodes.length) % nodes.length]?.focus();
  }

  const itemClass = (danger?: boolean) =>
    cn(
      'flex h-7 w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-label-sm text-text-sub-600 outline-none transition duration-200 ease-out',
      'hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:bg-bg-weak-50 focus-visible:text-text-strong-950',
      danger && '[&>svg]:text-state-error',
    );

  return (
    <div ref={rootRef} className="relative inline-flex" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={listRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className={cn(
            'absolute top-full z-30 mt-1 flex min-w-[116px] flex-col gap-2 rounded-xl bg-bg-white-0 p-2.5 shadow-custom-md ring-1 ring-inset ring-stroke-soft-200',
            'animate-[menu-in_200ms_ease-out]',
            align === 'end' ? 'right-0' : 'left-0',
            menuClassName,
          )}
        >
          {items.map(({ label: itemLabel, icon: Icon, href, onSelect, danger }) => {
            const content = (
              <>
                {Icon && <Icon className="size-5 shrink-0 text-text-sub-600" />}
                <span className="truncate">{itemLabel}</span>
              </>
            );
            return href ? (
              <Link key={itemLabel} role="menuitem" href={href} onClick={() => setOpen(false)} className={itemClass(danger)}>
                {content}
              </Link>
            ) : (
              <button
                key={itemLabel}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onSelect?.();
                }}
                className={itemClass(danger)}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
