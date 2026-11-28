'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ComponentType } from 'react';
import {
  RiApps2Line,
  RiCalendarTodoLine,
  RiGroup3Line,
  RiHeadphoneLine,
  RiHistoryLine,
  RiLogoutBoxRLine,
  RiSettings2Line,
  RiWalletLine,
} from '@remixicon/react';
import { CbeMark } from '@/components/brand/cbe-mark';
import { loadPreferences } from '@/components/settings/preferences';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/feedback';
import { signOut } from '@/lib/auth';
import { cn } from '@/lib/cn';

/* Align UI Sidebar [Navigation] [1.0]: 272px open, 80px collapsed. Clicking
   the bank mark toggles it, and the choice is remembered on this device.
   With no saved choice it starts collapsed on screens under 1024px, and it
   folds itself whenever the window gets that narrow. */
type NavItem = { label: string; href: string; icon: ComponentType<{ className?: string }>; count?: number };

const MAIN: NavItem[] = [
  { label: 'Overview', href: '/overview', icon: RiApps2Line },
  { label: 'Employee', href: '/employee', icon: RiGroup3Line },
  { label: 'Leave', href: '/leave', icon: RiCalendarTodoLine, count: 12 },
  { label: 'Report', href: '/report', icon: RiHistoryLine },
  { label: 'Payroll', href: '/payroll', icon: RiWalletLine },
  { label: 'Administration', href: '/administration', icon: RiApps2Line },
];

const SUPPORT: NavItem[] = [
  { label: 'Settings', href: '/settings', icon: RiSettings2Line },
  { label: 'Support', href: '/support', icon: RiHeadphoneLine },
];

const STORAGE_KEY = 'cbe.sidebar';

const SETTINGS_TAB_HREF: Record<string, string> = {
  Overview: '/settings',
  'My profile': '/settings/profile',
  Preferences: '/settings/preferences',
  'Security & MFA': '/settings/security',
  Notifications: '/settings/notifications',
};

function SidebarItem({ item, active, collapsed }: { item: NavItem; active: boolean; collapsed: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        'group relative flex h-9 items-center gap-2 rounded-lg px-3 py-2 text-label-sm transition duration-200 ease-out',
        active ? 'bg-bg-weak-50 text-text-strong-950' : 'text-text-sub-600 hover:bg-bg-weak-50 hover:text-text-strong-950',
        collapsed && 'justify-center px-2',
      )}
    >
      {active && <span aria-hidden className="absolute -left-5 top-2 h-5 w-1 rounded-r-full bg-primary-base" />}
      <Icon
        className={cn(
          'size-5 shrink-0 transition duration-200 ease-out',
          active ? 'text-primary-base' : 'text-text-sub-600 group-hover:text-text-strong-950',
        )}
      />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {!collapsed && item.count !== undefined && (
        <Badge tone="primary-lighter" size="sm">
          {item.count}
        </Badge>
      )}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 1023px)');
    const saved = localStorage.getItem(STORAGE_KEY);
    setCollapsed(narrow.matches || saved === 'collapsed');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setCollapsed(true);
      else setCollapsed(localStorage.getItem(STORAGE_KEY) === 'collapsed');
    };
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  }, []);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, next ? 'collapsed' : 'expanded');
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  /* Settings › Preferences › Default Settings page decides where the Settings link lands */
  const [settingsHref, setSettingsHref] = useState('/settings');
  useEffect(() => {
    setSettingsHref(SETTINGS_TAB_HREF[loadPreferences().defaultTab] ?? '/settings');
  }, [pathname]);

  return (
    <aside
      className={cn(
        'sticky top-0 flex h-screen shrink-0 flex-col overflow-hidden border-r border-stroke-soft-200 bg-bg-white-0 transition-[width] duration-300 ease-out',
        collapsed ? 'w-20' : 'w-[272px]',
      )}
    >
      <div className={cn('flex h-[76px] shrink-0 items-start pt-7', collapsed ? 'justify-center' : 'pl-[22px]')}>
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="rounded-lg outline-none transition duration-200 ease-out hover:opacity-90 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-primary-base/40"
        >
          <CbeMark compact={collapsed} />
        </button>
      </div>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 pb-4 pt-5">
        <div className="flex flex-col gap-2">
          <p className={cn('p-1 text-subheading-xs uppercase text-text-soft-400', collapsed && 'sr-only')}>Main</p>
          <div className="flex flex-col gap-1">
            {MAIN.map((item) => (
              <SidebarItem key={item.href} item={item} active={isActive(item.href)} collapsed={collapsed} />
            ))}
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-1.5">
          {SUPPORT.map((item) => (
            <SidebarItem key={item.href} item={item.href === '/settings' ? { ...item, href: settingsHref } : item} active={isActive(item.href)} collapsed={collapsed} />
          ))}
        </div>
      </nav>

      <div className={cn('flex shrink-0 items-center gap-1 p-3', collapsed && 'flex-col')}>
        <Link
          href="/settings"
          title={collapsed ? 'Dawit Getachew · Settings' : undefined}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-3 rounded-10 p-3 transition duration-200 ease-out hover:bg-bg-weak-50',
            collapsed && 'justify-center p-2',
          )}
        >
          {/* initials until the profile photo is exported (pass src="/avatars/dawit.jpg") */}
          <Avatar name="Dawit Getachew" size={40} />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-label-sm text-text-strong-950">Dawit Getachew</p>
              <p className="truncate text-paragraph-xs text-text-sub-600">hello@cbe.com.et</p>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setConfirmOut(true)}
          aria-label="Sign out"
          title="Sign out"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-text-sub-600 outline-none transition duration-200 ease-out hover:bg-state-error/10 hover:text-state-error focus-visible:ring-2 focus-visible:ring-primary-base/40 [&>svg]:size-5"
        >
          <RiLogoutBoxRLine />
        </button>
      </div>

      <Dialog
        open={confirmOut}
        onClose={() => setConfirmOut(false)}
        title="Sign out of CBE SSL?"
        description="You’ll be signed out on this device, including any other open tabs."
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => setConfirmOut(false)}>
              Cancel
            </Button>
            <Button
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                await signOut();
                router.replace('/login');
                router.refresh();
              }}
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          </>
        }
      />
    </aside>
  );
}
