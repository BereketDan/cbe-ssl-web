'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadPreferences } from '@/components/settings/preferences';
import { initialNotices, type Notice } from '@/lib/data/notifications';
import { DEFAULT_PREFERENCES, formatWith } from '@/lib/data/settings';

/* One inbox for the whole app, so the bell in every page header and the
   Notifications screens show the same thing. Sample data: it keeps your
   changes while you move between pages and resets on reload. */
type NotificationsContext = {
  notices: Notice[];
  unread: number;
  setRead: (ids: string[], read: boolean) => void;
  archive: (ids: string[]) => void;
  restore: (ids: string[]) => void;
  complete: (id: string) => void;
  markAllRead: () => void;
  push: (n: Omit<Notice, 'id' | 'received' | 'read' | 'archived'>) => void;
};

const Ctx = createContext<NotificationsContext | null>(null);

export function useNotifications() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationsProvider');
  return ctx;
}

/* for the header bell, which can also appear outside the signed-in app */
export function useOptionalNotifications() {
  return useContext(Ctx);
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState(initialNotices);

  const update = useCallback((ids: string[], patch: Partial<Notice>) => {
    const set = new Set(ids);
    setNotices((list) => list.map((n) => (set.has(n.id) ? { ...n, ...patch } : n)));
  }, []);

  const setRead = useCallback((ids: string[], read: boolean) => update(ids, { read }), [update]);
  /* archiving also marks as read, so archived items never count as unread */
  const archive = useCallback((ids: string[]) => update(ids, { archived: true, read: true }), [update]);
  const restore = useCallback((ids: string[]) => update(ids, { archived: false }), [update]);
  const complete = useCallback((id: string) => update([id], { done: true, read: true }), [update]);
  const markAllRead = useCallback(() => setNotices((list) => list.map((n) => (n.archived ? n : { ...n, read: true }))), []);
  /* other modules post here, e.g. Support when a request is received or answered */
  const push = useCallback(
    (n: Omit<Notice, 'id' | 'received' | 'read' | 'archived'>) =>
      setNotices((list) => [{ ...n, id: `N-${1100 + list.length}`, received: new Date().toISOString(), read: false, archived: false }, ...list]),
    [],
  );

  const unread = notices.filter((n) => !n.read && !n.archived).length;

  const value = useMemo(
    () => ({ notices, unread, setRead, archive, restore, complete, markAllRead, push }),
    [notices, unread, setRead, archive, restore, complete, markAllRead, push],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* dates in the format chosen in Settings › Preferences; read after the
   first render so server and browser HTML match */
export function useReceivedFormat() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFERENCES);
  useEffect(() => setPrefs(loadPreferences()), []);
  return useCallback((iso: string) => formatWith(prefs, new Date(iso)), [prefs]);
}
