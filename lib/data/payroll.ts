/* Sample data for the Payroll module, from the Payroll screens in the
   Figma file. The file shows one employee (Amina Musa · G3) on every row
   and "Page 2 of 16" at 7 a page, so this builds 112 staff across seven
   departments on the file's grade figures. Amounts are SSP. Tax and
   contribution rules are fixtures, as the file labels them, not the
   NRA / NSIF schedules. Replace with API calls; the components only read
   these shapes. */

export type Grade = 'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6';

export type PayEmployee = {
  id: string; // SS-00001
  name: string;
  department: string;
  grade: Grade;
  basic: number;
  housing: number;
  transport: number;
  hardship: number;
  responsibility: number;
  bankAccount: string | null; // null = missing payment details (a blocking exception)
};

export const PAY_DEPARTMENTS = ['Operations', 'Finance', 'Human resources', 'Technology', 'Risk & compliance', 'Customer service', 'Executive office'];

/* G3 is the file's row: 600,000 basic, 260,000 housing, 25,000 transport,
   10,000 hardship, 16,000 responsibility */
const GRADE_PAY: Record<Grade, Omit<PayEmployee, 'id' | 'name' | 'department' | 'grade' | 'bankAccount'>> = {
  G1: { basic: 250_000, housing: 110_000, transport: 25_000, hardship: 10_000, responsibility: 0 },
  G2: { basic: 400_000, housing: 175_000, transport: 25_000, hardship: 10_000, responsibility: 8_000 },
  G3: { basic: 600_000, housing: 260_000, transport: 25_000, hardship: 10_000, responsibility: 16_000 },
  G4: { basic: 850_000, housing: 365_000, transport: 35_000, hardship: 15_000, responsibility: 32_000 },
  G5: { basic: 1_200_000, housing: 520_000, transport: 45_000, hardship: 20_000, responsibility: 64_000 },
  G6: { basic: 1_800_000, housing: 780_000, transport: 60_000, hardship: 25_000, responsibility: 120_000 },
};

const FIRST = ['Amina', 'Bereket', 'Samuel', 'Martha', 'Daniel', 'Grace', 'Mary', 'Peter', 'Rebecca', 'John', 'Nyandeng', 'James', 'Achol', 'Deng', 'Akuol', 'Joseph'];
const LAST = ['Musa', 'Daniel', 'Lado', 'Wani', 'Garang', 'Kuol', 'Majok'];
const GRADES: Grade[] = ['G1', 'G2', 'G2', 'G3', 'G3', 'G3', 'G4', 'G4', 'G5', 'G6'];

export const payEmployees: PayEmployee[] = Array.from({ length: 112 }, (_, i) => {
  const grade = i === 0 ? 'G3' : GRADES[(i * 7) % GRADES.length];
  return {
    id: `SS-${String(i + 1).padStart(5, '0')}`,
    name: `${FIRST[i % FIRST.length]} ${LAST[(i + Math.floor(i / FIRST.length)) % LAST.length]}`,
    department: i === 0 ? 'Operations' : PAY_DEPARTMENTS[(i * 3) % PAY_DEPARTMENTS.length],
    grade,
    ...GRADE_PAY[grade],
    /* three staff have no payment details: the file's three blocking issues */
    bankAccount: [1, 37, 74].includes(i) ? null : `0100${String(4_520_000 + i * 137).padStart(8, '0')}`,
  };
});

export const payEmployee = (id: string) => payEmployees.find((e) => e.id === id);

/* Inputs that change a run */
export type InputSource = 'compensation' | 'overtime' | 'recurring' | 'arrears' | 'unpaid' | 'settlement';
export type InputStatus = 'Pending' | 'Approved' | 'Rejected' | 'Awaiting import' | 'Imported';

export type PayInput = {
  ref: string;
  source: InputSource;
  employeeId: string;
  item: string;
  effective: string; // YYYY-MM
  end?: string;
  amount: number; // SSP, positive; deductions reduce net
  status: InputStatus;
};

export const INPUT_SOURCES: { source: InputSource; label: string; path: string; add: string; items: string[] }[] = [
  { source: 'compensation', label: 'Compensation', path: '/payroll/inputs', add: 'Add input', items: ['Basic salary change', 'Housing allowance change', 'Transport allowance change', 'Hardship allowance change', 'Responsibility allowance change'] },
  { source: 'overtime', label: 'Overtime', path: '/payroll/inputs/overtime', add: 'Add input', items: ['Ordinary overtime', 'Night work', 'Public holiday overtime'] },
  { source: 'recurring', label: 'Recurring deductions', path: '/payroll/inputs/recurring', add: 'Add deduction', items: ['Staff loan', 'Salary advance', 'Union / cooperative dues', 'Court-ordered garnishment', 'Insurance premium'] },
  { source: 'arrears', label: 'Arrears', path: '/payroll/inputs/arrears', add: 'Add input', items: ['Salary arrears', 'Allowance arrears', 'Promotion back pay'] },
  { source: 'unpaid', label: 'Unpaid leave', path: '/payroll/inputs/unpaid-leave', add: 'Add input', items: ['Unpaid leave'] },
  { source: 'settlement', label: 'Settlements', path: '/payroll/inputs/settlements', add: 'Add input', items: ['Final settlement', 'Leave encashment', 'Gratuity'] },
];

export const DEDUCTION_SOURCES: InputSource[] = ['recurring', 'unpaid'];
export const OVERTIME_RATE = 3_000; // per hour, the file's "4h × 3,000"

export const initialInputs: PayInput[] = [
  { ref: 'SS-OT01', source: 'overtime', employeeId: 'SS-00001', item: 'Ordinary overtime (4h × 3,000)', effective: '2026-11', amount: 12_000, status: 'Pending' },
  { ref: 'SS-RD01', source: 'recurring', employeeId: 'SS-00001', item: 'Staff loan', effective: '2026-11', end: '2027-06', amount: 12_000, status: 'Approved' },
  { ref: 'SS-RD02', source: 'recurring', employeeId: 'SS-00009', item: 'Salary advance', effective: '2026-11', end: '2026-12', amount: 25_000, status: 'Approved' },
  { ref: 'SS-RD03', source: 'recurring', employeeId: 'SS-00015', item: 'Union / cooperative dues', effective: '2026-11', amount: 5_000, status: 'Approved' },
  { ref: 'SS-RD04', source: 'recurring', employeeId: 'SS-00022', item: 'Court-ordered garnishment', effective: '2026-11', end: '2027-11', amount: 18_000, status: 'Approved' },
  { ref: 'SS-RD05', source: 'recurring', employeeId: 'SS-00030', item: 'Insurance premium', effective: '2026-11', amount: 15_000, status: 'Approved' },
  { ref: 'SS-RD06', source: 'recurring', employeeId: 'SS-00041', item: 'Salary advance', effective: '2026-11', end: '2026-12', amount: 30_000, status: 'Pending' },
  { ref: 'SS-UL01', source: 'unpaid', employeeId: 'SS-00002', item: 'Unpaid leave (2 days)', effective: '2026-11', amount: 40_000, status: 'Awaiting import' },
];

/* Fixtures, as the file labels them. PAYE: 0% to 50,000, 10% to 300,000,
   15% to 1,000,000, 20% above, on gross less the employee contribution.
   NSIF: 8% employee and 17% employer, on basic. */
export const NSIF_EMPLOYEE = 0.08;
export const NSIF_EMPLOYER = 0.17;

export function paye(taxable: number) {
  const bands: [number, number][] = [
    [50_000, 0],
    [300_000, 0.1],
    [1_000_000, 0.15],
    [Infinity, 0.2],
  ];
  let tax = 0;
  let floor = 0;
  for (const [top, rate] of bands) {
    if (taxable > floor) tax += (Math.min(taxable, top) - floor) * rate;
    floor = top;
  }
  return Math.round(tax / 100) * 100;
}

export type PayLine = {
  employee: PayEmployee;
  earnings: { label: string; amount: number }[];
  deductions: { label: string; amount: number }[];
  variable: number;
  gross: number;
  tax: number;
  employeeNsif: number;
  employerNsif: number;
  otherDeductions: number;
  totalDeductions: number;
  net: number;
  cost: number;
};

/* One employee's pay for the run: approved inputs count, imported unpaid leave counts */
export function payLine(e: PayEmployee, inputs: PayInput[]): PayLine {
  const mine = inputs.filter((i) => i.employeeId === e.id && (i.status === 'Approved' || i.status === 'Imported'));
  const sum = (s: InputSource) => mine.filter((i) => i.source === s).reduce((t, i) => t + i.amount, 0);
  const overtime = sum('overtime');
  const arrears = sum('arrears');
  const settlement = sum('settlement');
  const compensation = sum('compensation');
  const recurring = sum('recurring');
  const unpaid = sum('unpaid');

  const earnings = [
    { label: 'Basic', amount: e.basic },
    { label: 'Housing allowance', amount: e.housing },
    { label: 'Transport allowance', amount: e.transport },
    { label: 'Hardship allowance', amount: e.hardship },
    { label: 'Responsibility allowance', amount: e.responsibility },
    { label: 'Compensation changes', amount: compensation },
    { label: 'Overtime / night work', amount: overtime },
    { label: 'Arrears', amount: arrears },
    { label: 'Settlement', amount: settlement },
  ];
  const gross = earnings.reduce((t, x) => t + x.amount, 0);
  const employeeNsif = Math.round(e.basic * NSIF_EMPLOYEE);
  const tax = paye(gross - employeeNsif);
  const deductions = [
    { label: 'Income tax (fixture)', amount: tax },
    { label: 'Employee contribution (fixture)', amount: employeeNsif },
    { label: 'Recurring deductions', amount: recurring },
    { label: 'Unpaid leave', amount: unpaid },
  ];
  const totalDeductions = deductions.reduce((t, x) => t + x.amount, 0);
  const employerNsif = Math.round(e.basic * NSIF_EMPLOYER);
  const net = gross - totalDeductions;
  return {
    employee: e,
    earnings,
    deductions,
    variable: compensation + overtime + arrears + settlement,
    gross,
    tax,
    employeeNsif,
    employerNsif,
    otherDeductions: recurring + unpaid,
    totalDeductions,
    net,
    cost: gross + employerNsif,
  };
}

export function totals(lines: PayLine[]) {
  const s = (k: keyof Pick<PayLine, 'gross' | 'totalDeductions' | 'net' | 'employerNsif' | 'cost' | 'tax' | 'employeeNsif'>) => lines.reduce((t, l) => t + l[k], 0);
  return { headcount: lines.length, gross: s('gross'), deductions: s('totalDeductions'), net: s('net'), employer: s('employerNsif'), cost: s('cost'), tax: s('tax'), employeeNsif: s('employeeNsif') };
}

/* October's net, for the variance check: the same pay without this month's inputs */
export function octoberNet(e: PayEmployee) {
  return payLine(e, []).net;
}

/* Run */
export const RUN_STEPS = ['Draft', 'In review', 'Verified', 'Approved'] as const;
export type RunStatus = (typeof RUN_STEPS)[number];

export const RUN = {
  id: 'SS-2026-11',
  period: '2026-11',
  label: 'November 2026',
  configuration: 'SS-DEMO-01',
  version: 1,
};

export const APPROVERS = {
  maker: 'Samuel · Payroll preparation',
  reviewer: 'Martha · Internal Control',
  approver: 'Daniel · Management',
};

export type HistoryEntry = { at: string; who: string; action: string; note?: string };

export const pastRuns = [
  { id: 'SS-2026-10', period: '2026-10', population: 110, status: 'Closed', output: 'Paid · ref BOSS-88214' },
  { id: 'SS-2026-09', period: '2026-09', population: 108, status: 'Closed', output: 'Paid · ref BOSS-87102' },
];

/* FX register */
export type FxStatus = 'Approved' | 'Pending' | 'Superseded' | 'Rejected';
export type FxRate = { id: string; effective: string; pair: 'USD / SSP'; rate: number; source: string; maker: string; status: FxStatus };

export const initialRates: FxRate[] = [
  { id: 'FX-2', effective: '2026-10-01', pair: 'USD / SSP', rate: 3_200, source: 'Illustrative BoSS reference — not a live rate', maker: 'Seed', status: 'Approved' },
  { id: 'FX-1', effective: '2026-07-01', pair: 'USD / SSP', rate: 3_000, source: 'Illustrative BoSS reference — not a live rate', maker: 'Seed', status: 'Superseded' },
];

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export function stamp(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}
