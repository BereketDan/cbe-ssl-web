/* Sample data for Support. The Figma file has no Support screens, so this
   module is designed to match the rest of the app: a help centre with
   short guides for the screens that exist, contacts, system status, and
   your support requests with their conversation. Nothing is sent to a
   real service desk. */

export const TOPICS = ['Leave', 'Payroll & payslips', 'Employee records', 'Reports', 'Account & security', 'Administration'] as const;
export type Topic = (typeof TOPICS)[number];

export type Article = {
  id: string;
  topic: Topic;
  title: string;
  summary: string;
  steps: string[];
  /* the screen the guide is about */
  link: { label: string; href: string };
  minutes: number;
  popular?: boolean;
};

export const ARTICLES: Article[] = [
  {
    id: 'KB-101',
    topic: 'Leave',
    title: 'Apply for leave',
    summary: 'Send a leave request to your line manager and HR.',
    steps: [
      'Open Leave › Requests and choose New Request.',
      'Pick the employee, leave type and dates. Working days are counted for you.',
      'Add a reason (up to 200 characters) and attach a file if your leave type needs one.',
      'Submit. The request goes to your line manager first, then to HR.',
    ],
    link: { label: 'Open Leave requests', href: '/leave/requests' },
    minutes: 2,
    popular: true,
  },
  {
    id: 'KB-102',
    topic: 'Leave',
    title: 'Why is my leave balance lower than expected?',
    summary: 'Available days are credited days minus days taken and days reserved by pending requests.',
    steps: [
      'Open Leave › Balances and find your row.',
      'Details shows credited, taken and reserved days separately.',
      'Pending requests reserve days until they are approved or rejected.',
      'If a figure still looks wrong, raise a request under Leave with the dates involved.',
    ],
    link: { label: 'Open Leave balances', href: '/leave/balances' },
    minutes: 2,
  },
  {
    id: 'KB-201',
    topic: 'Payroll & payslips',
    title: 'Find and download your payslip',
    summary: 'Payslips appear once the month’s payroll run is published.',
    steps: [
      'Open Payroll › Payslips.',
      'Search for your name or staff ID and choose the month.',
      'Preview the payslip, then download it as a PDF.',
    ],
    link: { label: 'Open Payslips', href: '/payroll/payslips' },
    minutes: 1,
    popular: true,
  },
  {
    id: 'KB-202',
    topic: 'Payroll & payslips',
    title: 'How a payroll run is approved',
    summary: 'A run moves Draft → In review → Verified → Approved, and needs a different person at each check.',
    steps: [
      'Payroll prepares the run and clears every exception under Inputs & exceptions.',
      'Payroll Control verifies the register and the variance against last month.',
      'An approver who did not prepare the run gives the final approval.',
      'Only then can bank files and payslips be generated.',
    ],
    link: { label: 'Open the payroll run', href: '/payroll/run' },
    minutes: 3,
  },
  {
    id: 'KB-301',
    topic: 'Employee records',
    title: 'Change your phone number or address',
    summary: 'Personal details change through a request that HR reviews.',
    steps: [
      'Open Settings › My profile and choose Request change.',
      'Edit the fields you need. You see the old and new values side by side.',
      'Pick the date it should take effect and send it.',
      'Follow it under My change requests; your profile updates once HR approves it.',
    ],
    link: { label: 'Open My profile', href: '/settings/profile' },
    minutes: 2,
    popular: true,
  },
  {
    id: 'KB-302',
    topic: 'Employee records',
    title: 'Move someone to another department in the org chart',
    summary: 'The organisation chart works like a canvas you can drag and rearrange.',
    steps: [
      'Open Employee › Organization.',
      'Drag the background to move around; Ctrl + scroll zooms.',
      'Press a person card and drop it on another department’s column.',
      'Use Undo or Reset chart if you change your mind.',
    ],
    link: { label: 'Open the org chart', href: '/employee/organization' },
    minutes: 2,
  },
  {
    id: 'KB-401',
    topic: 'Reports',
    title: 'Schedule a report to arrive every month',
    summary: 'Any library report can run on a schedule and be sent to a list of people.',
    steps: [
      'Open Report › Schedules and choose Create schedule.',
      'Pick the report, how often it runs, the format and the recipients.',
      'Save. The next run date shows in the list, and you get a notification when it is ready.',
    ],
    link: { label: 'Open Schedules', href: '/report/schedules' },
    minutes: 2,
  },
  {
    id: 'KB-501',
    topic: 'Account & security',
    title: 'Set up or change two-step sign-in (MFA)',
    summary: 'Add an authenticator app, a work phone or a security key.',
    steps: [
      'Open Settings › Security & MFA.',
      'Choose Add method and follow the two steps. In this demo the code is 246810.',
      'Make your preferred method primary, and generate recovery codes in case you lose it.',
    ],
    link: { label: 'Open Security & MFA', href: '/settings/security' },
    minutes: 2,
    popular: true,
  },
  {
    id: 'KB-502',
    topic: 'Account & security',
    title: 'I see a sign-in I don’t recognise',
    summary: 'End the session straight away, then change your password.',
    steps: [
      'Open Settings › Security & MFA › Sessions & devices.',
      'End the session you don’t recognise, or sign out all other devices.',
      'Change your password, then raise a request under Account & security so the bank can check it.',
    ],
    link: { label: 'Open Sessions & devices', href: '/settings/security/sessions' },
    minutes: 1,
  },
  {
    id: 'KB-601',
    topic: 'Administration',
    title: 'Why didn’t my policy change take effect?',
    summary: 'Every change needs a second person to approve it before it applies.',
    steps: [
      'Open Administration › Workflows › Change reviews.',
      'Your change waits there as Pending until someone other than you approves it.',
      'Once approved it applies on its effective date and shows in the audit log.',
    ],
    link: { label: 'Open Change reviews', href: '/administration/workflows/reviews' },
    minutes: 2,
  },
];

export const CONTACTS = [
  { team: 'IT service desk', what: 'Sign-in, MFA, devices and system errors', phone: '+211 920 000 100', email: 'servicedesk@cbe.com.et', hours: 'Mon–Fri · 08:00–17:00' },
  { team: 'HR operations', what: 'Leave, employee records and profile changes', phone: '+211 920 000 200', email: 'hr@cbe.com.et', hours: 'Mon–Fri · 08:30–16:30' },
  { team: 'Payroll', what: 'Payslips, deductions and payment dates', phone: '+211 920 000 300', email: 'payroll@cbe.com.et', hours: 'Mon–Fri · 08:30–16:30' },
];

export type ServiceStatus = { name: string; state: 'Operational' | 'Degraded' | 'Maintenance'; note: string };
export const SERVICES: ServiceStatus[] = [
  { name: 'Sign-in & MFA', state: 'Operational', note: 'All methods working' },
  { name: 'Payroll processing', state: 'Operational', note: 'November run open' },
  { name: 'Report exports', state: 'Degraded', note: 'Large exports may take up to 10 minutes' },
  { name: 'Email notifications', state: 'Maintenance', note: 'Sat 14 Nov · 22:00–23:30' },
];

/* ——— Requests ——— */
export const REQUEST_PRIORITIES = ['Low', 'Normal', 'High'] as const;
export type RequestPriority = (typeof REQUEST_PRIORITIES)[number];
export type RequestStatus = 'Open' | 'In progress' | 'Awaiting you' | 'Resolved' | 'Closed';

export type Message = { from: string; staff: boolean; at: string; text: string };
export type SupportRequest = {
  id: string;
  subject: string;
  topic: Topic;
  priority: RequestPriority;
  status: RequestStatus;
  opened: string;
  updated: string;
  assignee: string;
  messages: Message[];
  attachment?: string;
};

export const ME_NAME = 'Dawit Getachew';

export const initialRequests: SupportRequest[] = [
  {
    id: 'SR-0104',
    subject: 'Payslip for October shows the wrong bank account',
    topic: 'Payroll & payslips',
    priority: 'High',
    status: 'Awaiting you',
    opened: '2026-11-11T10:15:00',
    updated: '2026-11-12T09:40:00',
    assignee: 'Payroll team',
    messages: [
      { from: ME_NAME, staff: false, at: '2026-11-11T10:15:00', text: 'My October payslip shows an account ending 0921. My account ends 4417.' },
      { from: 'Rahel · Payroll', staff: true, at: '2026-11-12T09:40:00', text: 'Thanks. The payment itself went to 4417; only the payslip text is wrong. Can you confirm the branch your account is held at so we can correct the record?' },
    ],
  },
  {
    id: 'SR-0103',
    subject: 'Cannot add a security key in Edge',
    topic: 'Account & security',
    priority: 'Normal',
    status: 'In progress',
    opened: '2026-11-09T14:02:00',
    updated: '2026-11-10T08:20:00',
    assignee: 'IT service desk',
    messages: [
      { from: ME_NAME, staff: false, at: '2026-11-09T14:02:00', text: 'Adding a security key stops at the second step with no message.' },
      { from: 'Samuel · IT', staff: true, at: '2026-11-10T08:20:00', text: 'We can reproduce this on the office image of Edge. A fix is being tested; we’ll update you here.' },
    ],
  },
  {
    id: 'SR-0101',
    subject: 'Leave balance missing 2 carried-over days',
    topic: 'Leave',
    priority: 'Normal',
    status: 'Resolved',
    opened: '2026-10-28T09:00:00',
    updated: '2026-10-30T15:45:00',
    assignee: 'HR operations',
    messages: [
      { from: ME_NAME, staff: false, at: '2026-10-28T09:00:00', text: 'I carried 2 days over from 2025 but my balance doesn’t include them.' },
      { from: 'Meron · HR', staff: true, at: '2026-10-30T15:45:00', text: 'The carry-over was approved but not posted. It’s posted now and your balance shows 9 days.' },
    ],
  },
  {
    id: 'SR-0098',
    subject: 'Request access to the Reports module',
    topic: 'Administration',
    priority: 'Low',
    status: 'Closed',
    opened: '2026-10-14T11:30:00',
    updated: '2026-10-15T10:05:00',
    assignee: 'IT service desk',
    messages: [
      { from: ME_NAME, staff: false, at: '2026-10-14T11:30:00', text: 'Please give me access to Reports for the monthly headcount pack.' },
      { from: 'Samuel · IT', staff: true, at: '2026-10-15T10:05:00', text: 'Done — the Reports viewer role is on your account. Closing this request.' },
    ],
  },
];

export const TEAM_FOR: Record<Topic, string> = {
  Leave: 'HR operations',
  'Payroll & payslips': 'Payroll team',
  'Employee records': 'HR operations',
  Reports: 'IT service desk',
  'Account & security': 'IT service desk',
  Administration: 'IT service desk',
};

export const isOpen = (r: SupportRequest) => r.status !== 'Resolved' && r.status !== 'Closed';
