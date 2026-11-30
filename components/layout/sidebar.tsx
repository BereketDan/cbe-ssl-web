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
  RiMenuLine,
  RiSettings2Line,
  RiSideBarLine,
  RiWalletLine,
} from '@remixicon/react';
import { CbeMark } from '@/components/brand/cbe-mark';
import { loadPreferences } from '@/components/settings/preferences';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Drawer } from '@/components/ui/drawer';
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

function savedCollapsePreference() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

const SETTINGS_TAB_HREF: Record<string, string> = {
  Overview: '/settings',
  'My profile': '/settings/profile',
  Preferences: '/settings/preferences',
  'Security & MFA': '/settings/security',
  Notifications: '/settings/notifications',
};

function SidebarItem({ item, active, collapsed, onNavigate }: { item: NavItem; active: boolean; collapsed: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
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
  const [signOutError, setSignOutError] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 1023px)');
    setCollapsed(narrow.matches || savedCollapsePreference());
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setCollapsed(true);
      else setCollapsed(savedCollapsePreference());
    };
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  }, []);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'collapsed' : 'expanded');
    } catch {
      // The navigation control still works when storage is blocked.
    }
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  /* Settings › Preferences › Default Settings page decides where the Settings link lands */
  const [settingsHref, setSettingsHref] = useState('/settings');
  useEffect(() => {
    setSettingsHref(SETTINGS_TAB_HREF[loadPreferences().defaultTab] ?? '/settings');
    setMobileOpen(false);
  }, [pathname]);

  return (
    <>
    <div className="flex items-center justify-between border-b border-stroke-soft-200 px-4 py-2 lg:hidden">
      <CbeMark compact />
      <button type="button" aria-label="Open navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)} className="grid size-11 place-items-center rounded-lg text-text-strong-950 focus-visible:ring-2 focus-visible:ring-primary-base">
        <RiMenuLine aria-hidden className="size-6" />
      </button>
    </div>
    <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} title="Navigation">
      <nav aria-label="Mobile navigation" className="flex flex-col gap-2 px-5 pb-5">
        {[...MAIN, ...SUPPORT].map((item) => (
          <SidebarItem key={item.href} item={item.href === '/settings' ? { ...item, href: settingsHref } : item} active={isActive(item.href)} collapsed={false} onNavigate={() => setMobileOpen(false)} />
        ))}
        <Button variant="neutral-stroke" onClick={() => { setMobileOpen(false); setConfirmOut(true); }}>Sign out</Button>
      </nav>
    </Drawer>
    <aside
      className={cn(
        'sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-stroke-soft-200 bg-bg-white-0 transition-[width] duration-300 ease-out lg:flex',
        collapsed ? 'w-20' : 'w-[272px]',
      )}
    >
      <div className={cn('flex h-[76px] shrink-0 items-center gap-1 px-2', collapsed ? 'justify-center' : 'justify-between')}>
        {!collapsed && <CbeMark />}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-text-sub-600 outline-none hover:bg-bg-weak-50 focus-visible:ring-2 focus-visible:ring-primary-base"
        >
          <RiSideBarLine aria-hidden className="size-5" />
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

    </aside>
      <Dialog
        open={confirmOut}
        onClose={() => { setConfirmOut(false); setSignOutError(false); }}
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
                  const result = await signOut();
                  if (!result.ok) {
                    setSigningOut(false);
                    setSignOutError(true);
                    return;
                  }
                router.replace('/login');
                router.refresh();
              }}
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          </>
        }
      >
        {signOutError && <p role="alert" className="text-paragraph-sm text-state-error">Could not sign out. Check your connection and try again.</p>}
      </Dialog>
    </>
  );
}
