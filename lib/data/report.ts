/* Sample data for the Report module, from the Report screens in the Figma
   file. The file repeats one row per table (three "Operations · 242 ·
   236,250,000" rows, nine "Monthly payroll pack" schedules, three
   "Payroll verification" exports); these tables spread the figures across
   departments and reports instead. Amounts are SSP. Replace with API calls;
   the components only read these shapes. */

export type ReportCategory = 'Payroll' | 'Leave' | 'Workforce';
export type Period = 'Year to date' | 'This quarter' | 'This month';
export type GroupBy = 'Dept' | 'Branch' | 'Employment type';
export type ExportFormat = 'PDF' | 'Excel XML' | 'CSV';
export type Frequency = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly';

export const PERIODS: Period[] = ['Year to date', 'This quarter', 'This month'];
export const GROUP_BYS: GroupBy[] = ['Dept', 'Branch', 'Employment type'];
export const FORMATS: ExportFormat[] = ['PDF', 'Excel XML', 'CSV'];
export const FREQUENCIES: Frequency[] = ['Daily', 'Weekly', 'Monthly', 'Quarterly'];
export const CATEGORIES: ReportCategory[] = ['Payroll', 'Leave', 'Workforce'];

/* the four figures over the Library */
export const reportStats = [
  { label: 'Employees in scope', value: '1,500', caption: ' / 3480', delta: '+1%', comparison: 'vs Last year', trend: 'up' },
  { label: 'Gross payroll', value: '1,256,250,000', delta: '+2%', comparison: 'vs Last year', trend: 'up' },
  { label: 'Annual leave available', value: '21,600', delta: '-0.5%', comparison: 'vs last year', trend: 'down' },
  { label: 'Leave liability', value: '432,000,000', delta: '-0.5%', comparison: 'vs last year', trend: 'down' },
] as const;

/* Year-to-date figures per department; the other periods scale from these */
export type DeptFigures = {
  department: string;
  employees: number;
  gross: number;
  deductions: number;
  incomeTax: number;
  contribution: number;
  overtime: number;
  allowances: number;
  loans: number;
  leaveDays: number;
  liability: number;
};

function dept(department: string, employees: number, gross: number, leaveDays: number): DeptFigures {
  /* the file's ratios: deductions 16.43% of gross, liability 20,000 a leave day */
  const deductions = Math.round(gross * 0.16428);
  return {
    department,
    employees,
    gross,
    deductions,
    incomeTax: Math.round(deductions * 0.62),
    contribution: Math.round(deductions * 0.24),
    overtime: Math.round(gross * 0.031),
    allowances: Math.round(gross * 0.087),
    loans: Math.round(deductions * 0.14),
    leaveDays,
    liability: leaveDays * 20_000,
  };
}

export const departmentFigures: DeptFigures[] = [
  dept('Operations', 412, 343_100_000, 5_840),
  dept('Finance', 242, 236_250_000, 3_000),
  dept('Human resources', 186, 151_400_000, 2_460),
  dept('Technology', 300, 266_250_000, 3_920),
  dept('Risk & compliance', 148, 128_600_000, 2_080),
  dept('Customer service', 132, 82_400_000, 2_610),
  dept('Executive office', 80, 48_250_000, 1_690),
];

export const PERIOD_SCALE: Record<Period, number> = { 'Year to date': 1, 'This quarter': 0.27, 'This month': 0.092 };

export function scaled(d: DeptFigures, period: Period): DeptFigures {
  const k = PERIOD_SCALE[period];
  const money = (n: number) => Math.round(n * k);
  return {
    ...d,
    gross: money(d.gross),
    deductions: money(d.deductions),
    incomeTax: money(d.incomeTax),
    contribution: money(d.contribution),
    overtime: money(d.overtime),
    allowances: money(d.allowances),
    loans: money(d.loans),
  };
}

export const BRANCHES = ['Juba Head Office', 'Konyo Konyo', 'Malakia', 'Wau', 'Nimule'];
const BRANCH_SHARE = [0.46, 0.17, 0.14, 0.13, 0.1];
const TYPE_SHARE: Record<string, number> = { Permanent: 0.71, Contract: 0.21, Probation: 0.08 };

/* Measures the builder offers, per subject */
export type Measure = { key: keyof DeptFigures; label: string; money?: boolean };

export const MEASURES: Record<ReportCategory, Measure[]> = {
  Payroll: [
    { key: 'gross', label: 'Gross pay', money: true },
    { key: 'deductions', label: 'Deductions', money: true },
    { key: 'gross', label: 'Net pay', money: true }, // net is computed below
    { key: 'incomeTax', label: 'Income tax', money: true },
    { key: 'contribution', label: 'Employee contribution', money: true },
    { key: 'overtime', label: 'Overtime', money: true },
    { key: 'allowances', label: 'Allowances', money: true },
    { key: 'loans', label: 'Loan deduction', money: true },
  ],
  Leave: [
    { key: 'leaveDays', label: 'Leave available · days' },
    { key: 'liability', label: 'Leave liability', money: true },
    { key: 'employees', label: 'Employees' },
  ],
  Workforce: [
    { key: 'employees', label: 'Employees' },
    { key: 'gross', label: 'Gross pay', money: true },
    { key: 'allowances', label: 'Allowances', money: true },
  ],
};

export function measureValue(d: DeptFigures, label: string): number {
  if (label === 'Net pay') return d.gross - d.deductions;
  const m = Object.values(MEASURES)
    .flat()
    .find((x) => x.label === label);
  return m ? Number(d[m.key]) : 0;
}

export const fmt = (n: number) => n.toLocaleString('en-US');

/* Rows for a report: grouped figures, the chosen measures, sorted by the first one */
export type ReportRow = { group: string; employees: number; values: number[] };

export function buildRows(groupBy: GroupBy, measures: string[], order: 'Desc' | 'Asc', period: Period = 'Year to date'): ReportRow[] {
  const base = departmentFigures.map((d) => scaled(d, period));
  let rows: ReportRow[];
  if (groupBy === 'Dept') {
    rows = base.map((d) => ({ group: d.department, employees: d.employees, values: measures.map((m) => measureValue(d, m)) }));
  } else {
    const groups = groupBy === 'Branch' ? BRANCHES.map((b, i) => [b, BRANCH_SHARE[i]] as const) : Object.entries(TYPE_SHARE);
    rows = groups.map(([group, share]) => ({
      group,
      employees: Math.round(base.reduce((s, d) => s + d.employees, 0) * share),
      values: measures.map((m) => Math.round(base.reduce((s, d) => s + measureValue(d, m), 0) * share)),
    }));
  }
  const dir = order === 'Desc' ? -1 : 1;
  return rows.sort((a, b) => ((a.values[0] ?? a.employees) - (b.values[0] ?? b.employees)) * dir);
}

/* Report library */
export type LibraryReport = {
  id: string;
  name: string;
  category: ReportCategory;
  scope: 'Entity-Wide' | 'Department';
  description: string;
  groupBy: GroupBy;
  measures: string[];
};

export const libraryReports: LibraryReport[] = [
  { id: 'RPT-01', name: 'Monthly payroll summary', category: 'Payroll', scope: 'Entity-Wide', description: 'Gross, deductions and net pay by department for the period.', groupBy: 'Dept', measures: ['Gross pay', 'Deductions', 'Net pay'] },
  { id: 'RPT-02', name: 'Employee leave balances', category: 'Leave', scope: 'Entity-Wide', description: 'Days available and the liability they carry, by department.', groupBy: 'Dept', measures: ['Leave available · days', 'Leave liability'] },
  { id: 'RPT-03', name: 'Headcount & demographics', category: 'Workforce', scope: 'Entity-Wide', description: 'Headcount by employment type across the subsidiary.', groupBy: 'Employment type', measures: ['Employees'] },
  { id: 'RPT-04', name: 'Overtime & allowances', category: 'Payroll', scope: 'Entity-Wide', description: 'Overtime and allowance spend by department.', groupBy: 'Dept', measures: ['Overtime', 'Allowances'] },
  { id: 'RPT-05', name: 'Statutory deductions', category: 'Payroll', scope: 'Entity-Wide', description: 'Income tax and employee contributions due for filing.', groupBy: 'Dept', measures: ['Income tax', 'Employee contribution'] },
  { id: 'RPT-06', name: 'Branch payroll cost', category: 'Payroll', scope: 'Entity-Wide', description: 'Gross and net pay by branch.', groupBy: 'Branch', measures: ['Gross pay', 'Net pay'] },
  { id: 'RPT-07', name: 'Leave liability by branch', category: 'Leave', scope: 'Entity-Wide', description: 'Where unused leave sits, by branch.', groupBy: 'Branch', measures: ['Leave liability', 'Leave available · days'] },
  { id: 'RPT-08', name: 'Staff loan exposure', category: 'Payroll', scope: 'Department', description: 'Loan deductions taken through payroll, by department.', groupBy: 'Dept', measures: ['Loan deduction'] },
];

/* Custom reports */
export type ReportDefinition = {
  id: string;
  name: string;
  category: ReportCategory;
  groupBy: GroupBy;
  measures: string[];
  order: 'Desc' | 'Asc';
};

export const savedDefinitions: ReportDefinition[] = [
  { id: 'DEF-1', name: 'Department leave position', category: 'Leave', groupBy: 'Dept', measures: ['Leave available · days', 'Leave liability'], order: 'Desc' },
];

/* Schedules */
export type ScheduleStatus = 'Active' | 'Paused';
export type Schedule = {
  id: string;
  name: string;
  reportId: string;
  frequency: Frequency;
  format: ExportFormat;
  nextRun: string; // ISO date
  time: string; // HH:MM, Africa/Nairobi (EAT)
  recipients: string[];
  status: ScheduleStatus;
  lastResult: string;
};

export const schedules: Schedule[] = [
  { id: 'SCH-1', name: 'Monthly payroll pack', reportId: 'RPT-01', frequency: 'Monthly', format: 'PDF', nextRun: '2026-12-01', time: '09:00', recipients: ['Dagim Misrak', 'Abebe Kebede', 'finance@cbe.com.et'], status: 'Active', lastResult: 'Not run' },
  { id: 'SCH-2', name: 'Weekly leave balances', reportId: 'RPT-02', frequency: 'Weekly', format: 'Excel XML', nextRun: '2026-11-30', time: '08:00', recipients: ['Daniel Messay', 'Amina Yusuf'], status: 'Active', lastResult: 'Delivered · 23 Nov' },
  { id: 'SCH-3', name: 'Quarterly headcount', reportId: 'RPT-03', frequency: 'Quarterly', format: 'PDF', nextRun: '2027-01-02', time: '10:00', recipients: ['Abebe Kebede'], status: 'Active', lastResult: 'Delivered · 1 Oct' },
  { id: 'SCH-4', name: 'Overtime watch', reportId: 'RPT-04', frequency: 'Weekly', format: 'CSV', nextRun: '2026-11-30', time: '07:30', recipients: ['Meron Abate', 'Tesfaye Alemu'], status: 'Paused', lastResult: 'Delivered · 16 Nov' },
  { id: 'SCH-5', name: 'Tax filing pack', reportId: 'RPT-05', frequency: 'Monthly', format: 'Excel XML', nextRun: '2026-12-05', time: '09:00', recipients: ['Dagim Misrak', 'tax@cbe.com.et'], status: 'Active', lastResult: 'Failed · 5 Nov' },
];

/* Export history */
export type ExportRecord = {
  id: string;
  name: string;
  reportId: string;
  by: string;
  at: string; // ISO date-time
  scope: string;
  rows: number;
  format: ExportFormat;
  status: 'Completed' | 'Failed';
};

export const exportHistory: ExportRecord[] = [
  { id: 'EXP-106', name: 'Payroll verification', reportId: 'RPT-01', by: 'Admin', at: '2026-11-11T08:58:40', scope: '2026-11 · All', rows: 7, format: 'Excel XML', status: 'Completed' },
  { id: 'EXP-105', name: 'Employee leave balances', reportId: 'RPT-02', by: 'Daniel Messay', at: '2026-11-09T14:12:05', scope: 'YTD · All', rows: 7, format: 'PDF', status: 'Completed' },
  { id: 'EXP-104', name: 'Tax filing pack', reportId: 'RPT-05', by: 'Schedule', at: '2026-11-05T09:00:02', scope: '2026-10 · All', rows: 0, format: 'Excel XML', status: 'Failed' },
  { id: 'EXP-103', name: 'Overtime & allowances', reportId: 'RPT-04', by: 'Meron Abate', at: '2026-11-02T11:40:19', scope: '2026-10 · Operations', rows: 1, format: 'CSV', status: 'Completed' },
  { id: 'EXP-102', name: 'Headcount & demographics', reportId: 'RPT-03', by: 'Schedule', at: '2026-10-01T10:00:01', scope: 'Q3 · All', rows: 3, format: 'PDF', status: 'Completed' },
];

export function reportById(id: string) {
  return libraryReports.find((r) => r.id === id);
}

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
