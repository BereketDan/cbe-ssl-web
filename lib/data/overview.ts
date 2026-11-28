/* Sample data for Overview / Workforce Dashboard, as shown in the Figma
   file. Replace with API calls; the components only read these shapes. */

export type Trend = 'up' | 'down';

export const stats = [
  { label: 'Total Employees', value: '3,484', delta: '+7.1%', comparison: 'vs prev year', trend: 'up' },
  { label: 'Payroll this month', value: 'KES 18.4M', delta: '+2%', comparison: 'vs last year', trend: 'up' },
  { label: 'On leave Today', value: '23', delta: '-0.5%', comparison: 'vs last week', trend: 'down' },
] as const;

export const attendance = {
  value: '96.4%',
  delta: '+2.1%',
  comparison: 'vs last week',
  periods: ['Weekly', 'Monthly', 'Yearly'],
  departments: ['All Departments', 'Human Resource', 'Finance', 'Operations'],
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Mon'],
  yTicks: ['100%', '95%', '85%', '80%', '0'],
  /* the Figma vector, 660×116, drawn at (12, 26) inside the 728×192 chart */
  path: 'M0 97.5L16.9 78.8L34.3 93L51.7 63.7L69 68.4L86.4 36.4L103.8 116L121.2 68.4L138.6 78.8L155.9 50.5L173.3 60L190.7 18.1L208.1 72.2L225.5 72.2L242.8 93L260.2 63.7L277.6 68.4L295 36.4L312.4 46.8L329.8 43L347.1 76L364.5 36.4L381.9 56.2L399.3 0L416.7 43L428 40.5L451.4 76L468.8 63.7L486.2 83.5L503.6 43L520.9 46.8L538.3 5.8L555.7 78.8L573.1 36.4L590.5 56.2L607.9 36.4L625.2 63.7L642.6 43L660 60',
  tooltip: { x: 338, y: 65, date: 'Thu, Jan 8', value: '3,484', delta: '+7.1%', comparison: 'vs prev' },
};

export const departments = {
  share: '38%',
  caption: 'From another department',
  current: 'Human Resource',
  count: 12,
  bars: 36,
  filled: 13,
  /* the arrows step through these. Human Resource is the file's; the
     others are sample figures until the API exists. */
  list: [
    { name: 'Human Resource', count: 12, share: 38 },
    { name: 'Finance', count: 23, share: 26 },
    { name: 'Operations', count: 25, share: 22 },
    { name: 'IT and Infrastructure', count: 20, share: 14 },
  ],
};

export const employmentTypes = {
  delta: '+1.8%',
  comparison: 'vs last Month',
  items: [
    { label: 'Permanent', count: 820, share: 32, dot: 'bg-primary-base', hex: '#9F338E' },
    { label: 'Contract', count: 290, share: 46, dot: 'bg-state-away', hex: '#F6B51E' },
    { label: 'Probation', count: 123, share: 20, dot: 'bg-state-stable', hex: '#22D3BB' },
  ],
};

export const leaveStats = {
  utilization: '82%',
  caption: 'Leave balance utilization',
  segments: [
    { label: 'Annual', weight: 145, bar: 'bg-primary-base' },
    { label: 'Sick', weight: 121, bar: 'bg-state-away' },
    { label: 'Maternity', weight: 48, bar: 'bg-state-stable' },
  ],
  rows: [
    { type: 'Annual Leave', icon: 'user', employees: 38, trend: 'up' as Trend, change: '+5.2%' },
    { type: 'Sick Leave', icon: 'time', employees: 12, trend: 'down' as Trend, change: '+3.8%' },
    { type: 'Maternity Leave', icon: 'focus', employees: 6, trend: 'up' as Trend, change: '+4.5%' },
  ],
};

export type ActivityKind = 'employee' | 'leave' | 'payroll' | 'transfer' | 'profile';
export type ActivityRange = 'Today' | 'Yesterday' | 'This week';

export const activities: { title: string; time: string; description: string; kind: ActivityKind; range: ActivityRange }[] = [
  { title: 'Employee Added', time: '11:30 AM', description: 'New hire added to Engineering dept with ID & start date', kind: 'employee', range: 'Today' },
  { title: 'Leave Request', time: '11:30 AM', description: 'Leave request with dates, pending approval, balance shown', kind: 'leave', range: 'Today' },
  { title: 'Payroll Updated', time: '11:30 AM', description: 'Monthly payroll finalized with totals & adjustments', kind: 'payroll', range: 'Today' },
  { title: 'Employee Transferred', time: '11:30 AM', description: 'Department transfer with effective date & new manager', kind: 'transfer', range: 'Today' },
  { title: 'Profile Updated', time: '11:30 AM', description: 'Contact/address/bank details updated & verified', kind: 'profile', range: 'Today' },
  { title: 'Leave Approved', time: '11:30 AM', description: 'Leave approved by manager, team notified', kind: 'leave', range: 'Today' },
  { title: 'Payroll Processed', time: '11:30 AM', description: 'Salary disbursement completed with deposit count', kind: 'payroll', range: 'Today' },
];
