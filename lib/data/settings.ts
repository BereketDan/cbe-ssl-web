/* Sample data for the Settings module, from the Settings screens in the
   Figma file: the signed-in person's own account (Fiker Besufikad ·
   EMP-001, as the file draws it), their sign-in methods, sessions,
   security activity and preferences. Nothing here signs anyone in or
   sends anything; as the file says, these are demo credentials only. */

export const ME = { name: 'Fiker Besufikad', id: 'EMP-001', title: 'Systems administrator', department: 'Operations', branch: 'Juba Head Office' };

/* ——— Preferences (saved in this browser) ——— */
export type Preferences = {
  language: 'English';
  timezone: string;
  dateFormat: 'Day / month / year' | 'Month / day / year' | 'Year-month-day';
  timeFormat: '24-hour' | '12-hour';
  defaultTab: string;
  rowsPerPage: number;
  density: 'Compact' | 'Standard' | 'Comfortable';
  textSize: 'Standard' | 'Large';
  reduceMotion: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  language: 'English',
  timezone: 'Juba - UTC +02:00',
  dateFormat: 'Day / month / year',
  timeFormat: '24-hour',
  defaultTab: 'Overview',
  rowsPerPage: 12,
  density: 'Standard',
  textSize: 'Standard',
  reduceMotion: false,
};

export const TIMEZONES = ['Juba - UTC +02:00', 'Nairobi / Addis Ababa - UTC +03:00', 'UTC'];
export const TABS = ['Overview', 'My profile', 'Preferences', 'Security & MFA', 'Notifications'];

/* formats a date/time the way the preferences say */
export function formatWith(p: Pick<Preferences, 'dateFormat' | 'timeFormat'>, d: Date, withTime = true) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const date =
    p.dateFormat === 'Day / month / year'
      ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
      : p.dateFormat === 'Month / day / year'
        ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`
        : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (!withTime) return date;
  const h = d.getHours();
  const time = p.timeFormat === '24-hour' ? `${pad(h)}:${pad(d.getMinutes())}` : `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
  return `${date} · ${time}`;
}

/* ——— Notifications ——— */
export type EventGroup = { key: string; label: string; what: string; inApp: boolean; email: boolean; required?: boolean };

export const DEFAULT_EVENTS: EventGroup[] = [
  { key: 'approvals', label: 'Approvals & required decisions', what: 'Assigned reviews and decisions requiring your attention', inApp: true, email: true, required: true },
  { key: 'leave', label: 'Leave reminders', what: 'Balance, expiry and calendar reminders', inApp: true, email: false },
  { key: 'payroll', label: 'Payroll & payslips', what: 'Payslip availability and payroll updates', inApp: true, email: true },
  { key: 'profile', label: 'Profile & account updates', what: 'Changes to your profile and their review outcome', inApp: true, email: false },
  { key: 'reports', label: 'Reports', what: 'Report readiness and scheduled outputs', inApp: true, email: false },
  { key: 'security', label: 'Security alerts', what: 'MFA, password and session changes', inApp: true, email: true, required: true },
  { key: 'system', label: 'System notices', what: 'Routine service and maintenance notices', inApp: false, email: false },
];

export const CADENCES = ['Immediately', 'Daily', 'Weekly', 'Off'];
export const WORK_EMAIL = 'fiker@cbe.com.et';

/* ——— Security ——— */
export type MethodKind = 'Authenticator app' | 'SMS to work phone' | 'Security key';
export type AuthMethod = { id: string; kind: MethodKind; label: string; added: string; primary: boolean };
export const METHOD_KINDS: MethodKind[] = ['Authenticator app', 'SMS to work phone', 'Security key'];

export const initialMethods: AuthMethod[] = [{ id: 'M-1', kind: 'Authenticator app', label: 'Work authenticator', added: '2026-06-01', primary: true }];

export type Session = { id: string; device: string; connection: string; lastActive: string; current: boolean };
export const initialSessions: Session[] = [
  { id: 'S-1', device: 'Edge · Windows', connection: 'Office network · Juba HQ', lastActive: '2026-11-12T08:30:00', current: true },
  { id: 'S-2', device: 'Safari · iPhone', connection: 'Mobile connection', lastActive: '2026-11-11T19:12:00', current: false },
  { id: 'S-3', device: 'Chrome · Android', connection: 'Mobile connection', lastActive: '2026-11-10T07:45:00', current: false },
];

export type SecurityEvent = { id: string; at: string; activity: string; result: 'Success' | 'Failed'; device: string; detail: string };
export const initialEvents: SecurityEvent[] = [
  { id: 'E-6', at: '2026-11-11T16:00:00', activity: 'Unsuccessful sign-in', result: 'Failed', device: 'Edge · Windows / 192.02.xxx', detail: 'Wrong password, 1 attempt. The account stayed protected by MFA; no session was created.' },
  { id: 'E-5', at: '2026-11-11T08:01:00', activity: 'Signed in', result: 'Success', device: 'Edge · Windows / 10.20.xxx', detail: 'Password and authenticator code.' },
  { id: 'E-4', at: '2026-11-10T07:45:00', activity: 'Signed in', result: 'Success', device: 'Chrome · Android / mobile', detail: 'Password and authenticator code.' },
  { id: 'E-3', at: '2026-09-15T10:20:00', activity: 'Password changed', result: 'Success', device: 'Edge · Windows / 10.20.xxx', detail: 'Changed from Settings › Security & MFA.' },
  { id: 'E-2', at: '2026-06-01T09:05:00', activity: 'MFA method added', result: 'Success', device: 'Edge · Windows / 10.20.xxx', detail: 'Authenticator app “Work authenticator”, set as primary.' },
];

export const PASSWORD_CHANGED = '2026-09-15';

/* the demo's verification code; real codes would come from the authenticator */
export const DEMO_CODE = '246810';

/* ——— Profile ——— */
export type ProfileField = { key: string; label: string; value: string; section: 'personal' | 'contact'; editable: boolean };
export const initialProfile: ProfileField[] = [
  { key: 'name', label: 'Full name', value: 'Fiker Besufikad', section: 'personal', editable: false },
  { key: 'staffId', label: 'Staff ID', value: 'EMP-001', section: 'personal', editable: false },
  { key: 'dept', label: 'Department / branch', value: 'Operations · Juba Head Office', section: 'personal', editable: false },
  { key: 'position', label: 'Position & grade', value: 'Systems administrator · G4', section: 'personal', editable: false },
  { key: 'preferredName', label: 'Preferred name', value: 'Fiker', section: 'personal', editable: true },
  { key: 'joined', label: 'Joined', value: '15 Feb 2023', section: 'personal', editable: false },
  { key: 'email', label: 'Email Address', value: 'Fiker@cbe.com.et', section: 'contact', editable: false },
  { key: 'phone', label: 'Phone', value: '+211 912 345 678', section: 'contact', editable: true },
  { key: 'address', label: 'Home address', value: 'Hai Cinema, Juba', section: 'contact', editable: true },
  { key: 'emergency', label: 'Emergency contact', value: 'Selam Besufikad · +211 920 111 222', section: 'contact', editable: true },
];

export const EDUCATION = [
  { label: 'BSc Computer Science', value: 'Addis Ababa University · 2016' },
  { label: 'ITIL Foundation', value: 'AXELOS · 2021' },
];

export type ChangeRequest = { id: string; employee: string; fields: { label: string; before: string; after: string }[]; submitted: string; effective: string; status: 'Pending' | 'Approved' | 'Rejected'; mine: boolean; note?: string };

export const initialRequests: ChangeRequest[] = [
  { id: 'PR-0011', employee: 'Martha Ayen · EMP-018', fields: [{ label: 'Phone', before: '+211 915 000 101', after: '+211 915 444 909' }], submitted: '2026-11-11T12:00:00', effective: '2026-11-12', status: 'Approved', mine: false },
  { id: 'PR-0012', employee: 'Peter Garang · EMP-021', fields: [{ label: 'Home address', before: 'Munuki, Juba', after: 'Gudele, Juba' }], submitted: '2026-11-12T09:40:00', effective: '2026-11-15', status: 'Pending', mine: false },
  { id: 'PR-0013', employee: 'Rebecca Kuol · EMP-024', fields: [{ label: 'Emergency contact', before: 'John Kuol · +211 920 000 001', after: 'Mary Kuol · +211 920 555 120' }], submitted: '2026-11-12T14:05:00', effective: '2026-11-13', status: 'Pending', mine: false },
];

/* overview figures across the scope this person administers (demo fixtures) */
export const SCOPE_FIGURES = { activeAccounts: 1_462, incompleteContacts: 432, unverifiedEmails: 24 };
