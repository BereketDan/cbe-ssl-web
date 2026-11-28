/* Sample data for the Notifications inbox, from the four Notifications
   screens in the Figma file. The file shows five rows on every tab with
   the same time; here each notice has its own time, and the tabs are
   worked out from the notice itself (read, archived, still needs action),
   so the counts and the rows always agree. Each notice points at the
   screen it is about. */

export type Priority = 'Normal' | 'High' | 'Critical';
export const PRIORITIES: Priority[] = ['Normal', 'High', 'Critical'];

export const CATEGORIES = ['Leave', 'Payroll', 'Employees', 'Reports', 'Approvals', 'Security / System', 'Support'] as const;
export type Category = (typeof CATEGORIES)[number];

export type Notice = {
  id: string;
  title: string;
  body: string;
  category: Category;
  entity: string;
  priority: Priority;
  received: string; // ISO
  read: boolean;
  archived: boolean;
  /* a notice that asks you to do something; done once you have */
  action?: { label: string; href: string };
  done?: boolean;
};

export type View = 'all' | 'unread' | 'action' | 'archived';

export const VIEWS: { key: View; label: string; href: string; empty: string }[] = [
  { key: 'all', label: 'All', href: '/notifications', empty: 'No notifications match these filters.' },
  { key: 'unread', label: 'Unread', href: '/notifications/unread', empty: 'You’re all caught up — nothing unread.' },
  { key: 'action', label: 'Action required', href: '/notifications/action', empty: 'Nothing is waiting on you.' },
  { key: 'archived', label: 'Archived', href: '/notifications/archived', empty: 'Archived notifications appear here.' },
];

export const needsAction = (n: Notice) => !!n.action && !n.done && !n.archived;

export function inView(n: Notice, v: View) {
  if (v === 'archived') return n.archived;
  if (n.archived) return false;
  if (v === 'unread') return !n.read;
  if (v === 'action') return needsAction(n);
  return true;
}

export const initialNotices: Notice[] = [
  {
    id: 'N-1014',
    title: 'Leave balance reminder',
    body: 'You have 9 days of annual leave left. 4 of them expire on 31 December 2026 if not taken.',
    category: 'Leave',
    entity: 'Annual leave · 2026',
    priority: 'Normal',
    received: '2026-11-11T12:30:00',
    read: false,
    archived: false,
    action: { label: 'Open Leave', href: '/leave' },
  },
  {
    id: 'N-1013',
    title: 'Your payslip is available',
    body: 'Your payslip for October 2026 has been published. Net pay was paid to your account ending 4417.',
    category: 'Payroll',
    entity: 'Payslip · Oct 2026',
    priority: 'Normal',
    received: '2026-11-11T09:05:00',
    read: true,
    archived: false,
  },
  {
    id: 'N-1012',
    title: 'Payroll run waiting for your approval',
    body: 'The November 2026 run was verified by Payroll Control and needs a final approval before bank files can be generated.',
    category: 'Payroll',
    entity: 'Run PR-2026-11',
    priority: 'Critical',
    received: '2026-11-11T08:40:00',
    read: false,
    archived: false,
    action: { label: 'Review run', href: '/payroll/run/approvals' },
  },
  {
    id: 'N-1011',
    title: 'Profile information review',
    body: 'A request to change a phone number and emergency contact is waiting for HR review.',
    category: 'Employees',
    entity: 'Request PR-0011',
    priority: 'Normal',
    received: '2026-11-10T16:20:00',
    read: false,
    archived: false,
    action: { label: 'Open review queue', href: '/settings/profile/review' },
  },
  {
    id: 'N-1010',
    title: 'Scheduled report is ready',
    body: 'Monthly headcount by branch for October 2026 finished and is ready to download.',
    category: 'Reports',
    entity: 'Monthly headcount',
    priority: 'Normal',
    received: '2026-11-10T07:00:00',
    read: true,
    archived: false,
    action: { label: 'Open schedules', href: '/report/schedules' },
    done: true,
  },
  {
    id: 'N-1009',
    title: 'New sign-in detected',
    body: 'Your account signed in from Safari on an iPhone over a mobile connection. If this wasn’t you, end the session and change your password.',
    category: 'Security / System',
    entity: 'Safari · iPhone',
    priority: 'Critical',
    received: '2026-11-09T19:12:00',
    read: false,
    archived: false,
    action: { label: 'Check sessions', href: '/settings/security/sessions' },
  },
  {
    id: 'N-1008',
    title: 'Policy change needs a second reviewer',
    body: 'A change to the overtime policy was proposed and can only take effect after someone other than the author approves it.',
    category: 'Approvals',
    entity: 'Change CR-0042',
    priority: 'High',
    received: '2026-11-09T11:45:00',
    read: true,
    archived: false,
    action: { label: 'Open change reviews', href: '/administration/workflows/reviews' },
  },
  {
    id: 'N-1007',
    title: 'Leave request approved',
    body: 'Your annual leave from 22 to 26 December 2026 was approved by your line manager.',
    category: 'Leave',
    entity: 'Request LV-0381',
    priority: 'Normal',
    received: '2026-11-08T14:10:00',
    read: true,
    archived: false,
  },
  {
    id: 'N-1006',
    title: 'Exchange rate not confirmed',
    body: 'The SSP to USD rate for November has not been confirmed. Payroll uses the last confirmed rate until it is.',
    category: 'Payroll',
    entity: 'FX · Nov 2026',
    priority: 'High',
    received: '2026-11-07T10:00:00',
    read: true,
    archived: false,
    action: { label: 'Open FX rates', href: '/payroll/fx' },
  },
  {
    id: 'N-1005',
    title: 'Scheduled maintenance',
    body: 'The system will be unavailable on Saturday 14 November from 22:00 to 23:30 (Juba time).',
    category: 'Security / System',
    entity: 'Service notice',
    priority: 'Normal',
    received: '2026-11-06T09:00:00',
    read: true,
    archived: false,
  },
  {
    id: 'N-1004',
    title: 'Password expires soon',
    body: 'Your password was last changed 80 days ago and expires in 10 days.',
    category: 'Security / System',
    entity: 'Account',
    priority: 'High',
    received: '2026-11-04T08:00:00',
    read: true,
    archived: true,
    action: { label: 'Change password', href: '/settings/security' },
    done: true,
  },
  {
    id: 'N-1003',
    title: 'Export finished',
    body: 'Employee master list (CSV, 412 rows) is ready in Exports for 7 days.',
    category: 'Reports',
    entity: 'Export EX-0219',
    priority: 'Normal',
    received: '2026-11-02T15:30:00',
    read: true,
    archived: true,
  },
];
