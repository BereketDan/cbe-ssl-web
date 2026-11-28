/* Sample data for the Leave module. Figures, names and labels come from
   the Leave screens in the Figma file. The file repeats one request row
   (LV-026, Bereket Daniel Gizachew) and one balance row on every line;
   here the rows spread across the directory's employees instead.
   Replace with API calls; the components only read these shapes. */
import { employees } from '@/lib/data/employees';

export type LeaveType = 'Annual' | 'Sick' | 'Maternity' | 'Compassionate' | 'Unpaid';
export type LeaveStatus = 'Approved' | 'Pending manager' | 'Pending HR' | 'Rejected' | 'Cancelled';

export const LEAVE_TYPES: LeaveType[] = ['Annual', 'Sick', 'Maternity', 'Compassionate', 'Unpaid'];
export const LEAVE_STATUSES: LeaveStatus[] = ['Approved', 'Pending manager', 'Pending HR', 'Rejected', 'Cancelled'];

/* calendar card colours from the file: blue, peach, grey; two more for the other types */
export const TYPE_TONE: Record<LeaveType, string> = {
  Annual: 'bg-[#EBF1FF]',
  Sick: 'bg-[#FFF3EB]',
  Maternity: 'bg-[#EFEBFF]',
  Compassionate: 'bg-[#E0FAEC]',
  Unpaid: 'bg-[#F7F7F7]',
};

export type LeaveRequest = {
  id: string; // LV-1001
  employeeId: string;
  name: string;
  role: string;
  department: string;
  type: LeaveType;
  start: string; // ISO
  end: string; // ISO
  submitted: string; // ISO
  status: LeaveStatus;
  approver: string;
  reason?: string;
  evidence?: string;
};

/* working days between two ISO dates, inclusive, Monday to Friday */
export function workingDays(startIso: string, endIso: string) {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  let n = 0;
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) n++;
  }
  return n;
}

export function shortDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })} ${d.getFullYear()}`;
}

export function dateRange(start: string, end: string) {
  return start === end ? shortDate(start) : `${shortDate(start)} – ${shortDate(end)}`;
}

/* the approvers named in the file */
export const APPROVAL_ROUTE = { manager: 'Mary Lado', hr: 'Grace Wani' };

function nextApprover(status: LeaveStatus) {
  if (status === 'Pending manager') return `${APPROVAL_ROUTE.manager} - Manager`;
  if (status === 'Pending HR') return 'Daniel - HR';
  return '—';
}

const PLAN: [number, LeaveType, string, string, string, LeaveStatus][] = [
  [0, 'Annual', '2026-11-16', '2026-11-18', '2026-11-03', 'Pending manager'],
  [1, 'Annual', '2026-11-16', '2026-12-03', '2026-10-28', 'Approved'],
  [8, 'Annual', '2026-11-09', '2026-11-13', '2026-10-30', 'Approved'],
  [13, 'Sick', '2026-11-09', '2026-11-11', '2026-11-09', 'Pending HR'],
  [4, 'Annual', '2026-11-23', '2026-11-27', '2026-11-05', 'Approved'],
  [6, 'Compassionate', '2026-11-19', '2026-11-20', '2026-11-18', 'Approved'],
  [9, 'Sick', '2026-11-02', '2026-11-03', '2026-11-02', 'Approved'],
  [11, 'Unpaid', '2026-12-07', '2026-12-11', '2026-11-12', 'Pending manager'],
  [10, 'Annual', '2026-12-14', '2026-12-24', '2026-11-10', 'Pending HR'],
  [5, 'Annual', '2026-11-30', '2026-12-04', '2026-11-06', 'Rejected'],
  [7, 'Sick', '2026-11-24', '2026-11-24', '2026-11-24', 'Approved'],
  [12, 'Maternity', '2026-11-02', '2027-01-29', '2026-10-15', 'Approved'],
  [2, 'Annual', '2026-12-28', '2026-12-31', '2026-11-11', 'Pending manager'],
  [3, 'Annual', '2026-11-26', '2026-11-27', '2026-11-13', 'Cancelled'],
  [8, 'Annual', '2026-11-30', '2026-11-30', '2026-11-20', 'Pending HR'],
  [0, 'Sick', '2026-10-12', '2026-10-13', '2026-10-12', 'Approved'],
  [4, 'Compassionate', '2026-10-21', '2026-10-23', '2026-10-20', 'Approved'],
  [9, 'Annual', '2026-12-21', '2026-12-31', '2026-11-14', 'Approved'],
];

export const leaveRequests: LeaveRequest[] = PLAN.map(([i, type, start, end, submitted, status], n) => {
  const e = employees[i];
  return {
    id: `LV-${1001 + n}`,
    employeeId: e.id,
    name: e.name,
    role: e.role,
    department: e.department,
    type,
    start,
    end,
    submitted,
    status,
    approver: nextApprover(status),
    evidence: type === 'Sick' && status === 'Approved' ? 'Medical certificate.pdf' : undefined,
  };
});

export { nextApprover };

/* Leave / Overview */
export const leaveStats = [
  { label: 'On leave today', value: '86', caption: '/ 3480', delta: '+1%', comparison: 'vs Last month', trend: 'up' },
  { label: 'Pending approvals', value: '123', delta: '+2%', comparison: 'vs Last month', trend: 'up' },
  { label: 'Approved leave in November', value: '230', delta: '-0.5%', comparison: 'vs last month', trend: 'down' },
  { label: 'Annual days available', value: '22,092', delta: '-0.5%', comparison: 'vs last week', trend: 'down' },
] as const;

/* The file's bar is drawn 145 / 319 / 48 wide for 172 / 43 / 21,091 days,
   which doesn't match the figures; the bar here is sized from the figures,
   with a 4% floor so the small segments stay visible. */
export const annualPosition = {
  total: '21,306',
  segments: [
    { label: 'Taken through 10 Nov', days: 172, bar: 'bg-primary-base', dot: 'bg-primary-base' },
    { label: 'Approved future days', days: 43, bar: 'bg-state-away', dot: 'bg-state-away' },
    { label: 'Available balance', days: 21091, bar: 'bg-state-stable', dot: 'bg-state-stable' },
  ],
};

/* "Needs attention". The file's second lines are placeholder copy from
   another screen (e.g. "New hire added to Engineering dept…"); these say
   what each item is. */
export const needsAttention = [
  { title: 'Approvals waiting over 3 days', count: 23, detail: 'Requests past the three-day approval target', action: 'Review', href: '/leave/requests?status=pending', icon: 'user' },
  { title: 'Unpaid leave ready for payroll review', count: 41, detail: 'Approved unpaid days to deduct this run', action: 'Prepare', href: '/leave/records?type=Unpaid', icon: 'calendar' },
  { title: 'Employees with low annual balance', count: 16, detail: 'Five days or fewer left this year', action: 'Inspect', href: '/leave/balances?low=1', icon: 'wallet' },
] as const;

/* Coverage by department. The file repeats one row (Operations · 242 · 16 ·
   96.8% · 18); the other rows are sample figures. */
export const coverage = [
  { department: 'Operations', employees: 242, onLeave: 16, availability: 96.8, pending: 18 },
  { department: 'Finance and Accounting', employees: 188, onLeave: 9, availability: 95.2, pending: 7 },
  { department: 'Human Resources', employees: 64, onLeave: 4, availability: 93.8, pending: 5 },
  { department: 'IT and Infrastructure', employees: 120, onLeave: 3, availability: 97.5, pending: 4 },
  { department: 'Customer Support', employees: 156, onLeave: 12, availability: 92.3, pending: 11 },
  { department: 'Marketing and Sales', employees: 98, onLeave: 6, availability: 93.9, pending: 3 },
];

/* Leave / Balances. The file shows one row (23.5 credited, 14 taken,
   0 reserved, 12.5 available), which doesn't add up: 23.5 − 14 = 9.5.
   Here available = credited − taken − reserved. */
export type Balance = { employeeId: string; name: string; department: string; credited: number; taken: number; reserved: number };

const BAL: [number, number, number][] = [
  [23.5, 14, 0], [30, 8, 5], [30, 22, 3], [26, 26, 0], [30, 12, 5], [24, 6, 0], [30, 18, 4],
  [22, 17, 2], [26, 9, 0], [30, 25, 1], [21, 4, 9], [23.5, 3, 0], [30, 30, 0], [30, 11, 0],
];

export const balances: Balance[] = employees.map((e, i) => {
  const [credited, taken, reserved] = BAL[i % BAL.length];
  return { employeeId: e.id, name: e.name, department: e.department, credited, taken, reserved };
});

export const available = (b: Balance) => Math.max(0, b.credited - b.taken - b.reserved);
export const LOW_BALANCE = 5;
