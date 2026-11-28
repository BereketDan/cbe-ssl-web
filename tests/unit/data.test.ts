import { describe, expect, it } from 'vitest';
import { inView, initialNotices, needsAction, type Notice } from '@/lib/data/notifications';
import { formatWith } from '@/lib/data/settings';
import { initialRequests, isOpen, TEAM_FOR, TOPICS } from '@/lib/data/support';

const notice = (p: Partial<Notice>): Notice => ({
  id: 'N-1',
  title: 't',
  body: 'b',
  category: 'Leave',
  entity: 'e',
  priority: 'Normal',
  received: '2026-11-11T08:00:00',
  read: false,
  archived: false,
  ...p,
});

describe('notification tabs', () => {
  it('archived notices only show on Archived', () => {
    const n = notice({ archived: true });
    expect(inView(n, 'archived')).toBe(true);
    expect(inView(n, 'all')).toBe(false);
    expect(inView(n, 'unread')).toBe(false);
    expect(inView(n, 'action')).toBe(false);
  });

  it('Action required needs an action that is not done', () => {
    const href = { label: 'Open', href: '/leave' };
    expect(needsAction(notice({ action: href }))).toBe(true);
    expect(needsAction(notice({ action: href, done: true }))).toBe(false);
    expect(needsAction(notice({}))).toBe(false);
  });

  it('sample notices have unique ids and in-app links only', () => {
    const ids = initialNotices.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const n of initialNotices) if (n.action) expect(n.action.href.startsWith('/')).toBe(true);
  });
});

describe('formatWith (Settings › Preferences)', () => {
  const d = new Date(2026, 10, 12, 8, 5);
  it('day / month / year, 24-hour', () => {
    expect(formatWith({ dateFormat: 'Day / month / year', timeFormat: '24-hour' }, d)).toBe('12/11/2026 · 08:05');
  });
  it('12-hour clock', () => {
    expect(formatWith({ dateFormat: 'Day / month / year', timeFormat: '12-hour' }, d)).toBe('12/11/2026 · 8:05 AM');
    expect(formatWith({ dateFormat: 'Day / month / year', timeFormat: '12-hour' }, new Date(2026, 10, 12, 0, 0))).toBe('12/11/2026 · 12:00 AM');
    expect(formatWith({ dateFormat: 'Day / month / year', timeFormat: '12-hour' }, new Date(2026, 10, 12, 12, 30))).toBe('12/11/2026 · 12:30 PM');
  });
  it('month first and ISO, without time', () => {
    expect(formatWith({ dateFormat: 'Month / day / year', timeFormat: '24-hour' }, d, false)).toBe('11/12/2026');
    expect(formatWith({ dateFormat: 'Year-month-day', timeFormat: '24-hour' }, d, false)).toBe('2026-11-12');
  });
});

describe('support requests', () => {
  it('Resolved and Closed count as finished', () => {
    const open = initialRequests.filter(isOpen).map((r) => r.id);
    expect(open).toEqual(['SR-0104', 'SR-0103']);
  });
  it('every topic has a team to send it to', () => {
    for (const t of TOPICS) expect(TEAM_FOR[t]).toBeTruthy();
  });
});
