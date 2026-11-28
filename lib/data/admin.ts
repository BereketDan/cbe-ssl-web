/* Sample data for the Administration module, from the Administration
   screens in the Figma file. The file repeats one row per table (four
   "Samuel Solomon · Administrator" accounts, one department, one unit,
   one audit row); these tables spread across the directory's people and
   departments instead. Policy values are the file's and, as it says,
   illustrative. Replace with API calls; the components only read these
   shapes.

   Every policy, route, unit and access change follows maker / checker:
   it is proposed with an effective date and a reason, waits in Change
   reviews, and only applies when someone else approves it. */

export const ME = 'Dawit Getachew';
export const DEMO_REVIEWER = 'Martha · Internal Control';

/* ——— Accounts ——— */
export type Role = 'Administrator' | 'HR officer' | 'Payroll preparer' | 'Payroll reviewer' | 'Line manager' | 'Employee self-service' | 'Auditor (read only)';
export type DataScope = 'Entity' | 'Branch' | 'Department' | 'Own record';
export type AccountStatus = 'Active' | 'Suspended';

export const ROLES: Role[] = ['Administrator', 'HR officer', 'Payroll preparer', 'Payroll reviewer', 'Line manager', 'Employee self-service', 'Auditor (read only)'];
export const SCOPES: DataScope[] = ['Entity', 'Branch', 'Department', 'Own record'];
export const PRIVILEGED: Role[] = ['Administrator', 'Payroll preparer', 'Payroll reviewer'];

export type Account = {
  id: string; // USR-001
  name: string;
  department: string;
  branch: string;
  role: Role;
  scope: DataScope;
  mfa: boolean;
  status: AccountStatus;
  lastSignIn: string; // ISO date
};

export const ADMIN_DEPARTMENTS = ['Operations', 'Finance', 'Human resources', 'Technology', 'Risk & compliance', 'Customer service', 'Executive office'];
const BRANCHES = ['Juba HQ', 'Konyo Konyo', 'Malakia', 'Wau', 'Nimule'];
const NAMES = [
  'Samuel Solomon', 'Fiker Besufikad', 'Bereket Daniel', 'Abebe Kebede', 'Dagim Misrak', 'Meron Abate', 'Tesfaye Alemu', 'Daniel Messay',
  'Amina Yusuf', 'Hana Girma', 'Mary Lado', 'Grace Wani', 'Peter Garang', 'Rebecca Kuol', 'John Majok', 'Nyandeng Deng',
  'James Akol', 'Achol Mabior', 'Deng Bol', 'Akuol Ajak', 'Joseph Lual', 'Martha Ayen', 'Samuel Lado', 'Amina Musa',
  'Daniel Wani', 'Grace Kuol', 'Peter Deng', 'Rebecca Majok', 'John Garang', 'Mary Ajak', 'Nyandeng Bol', 'James Lual',
  'Achol Ayen', 'Deng Mabior', 'Akuol Lado', 'Joseph Wani',
];
const ROLE_PATTERN: Role[] = ['Administrator', 'HR officer', 'Line manager', 'Employee self-service', 'Payroll preparer', 'Employee self-service', 'Payroll reviewer', 'Employee self-service', 'Line manager', 'Auditor (read only)', 'Employee self-service', 'Employee self-service'];
const SCOPE_FOR: Record<Role, DataScope> = {
  Administrator: 'Entity',
  'HR officer': 'Entity',
  'Payroll preparer': 'Entity',
  'Payroll reviewer': 'Entity',
  'Line manager': 'Department',
  'Employee self-service': 'Own record',
  'Auditor (read only)': 'Entity',
};

export const initialAccounts: Account[] = NAMES.map((name, i) => {
  const role = i === 0 ? 'Administrator' : ROLE_PATTERN[i % ROLE_PATTERN.length];
  return {
    id: `USR-${String(i + 1).padStart(3, '0')}`,
    name,
    department: i === 0 ? 'Operations' : ADMIN_DEPARTMENTS[(i * 3) % ADMIN_DEPARTMENTS.length],
    branch: BRANCHES[i % 5 === 4 ? 1 + (i % 4) : 0],
    role,
    scope: SCOPE_FOR[role],
    /* the file's MFA gaps: one in five self-service accounts, never an administrator */
    mfa: !(role === 'Employee self-service' && i % 5 === 2) && !(i % 11 === 9),
    status: i % 13 === 7 ? 'Suspended' : 'Active',
    lastSignIn: `2026-11-${String(11 - (i % 9)).padStart(2, '0')}`,
  };
});

/* ——— Roles & permissions ——— */
export type Grant = 'Granted' | 'Scoped' | 'Not granted';
export const PERMISSIONS: { key: string; label: string; boundary: string }[] = [
  { key: 'viewEmployees', label: 'View employee records', boundary: 'Scoped to assigned entity / branch' },
  { key: 'editEmployees', label: 'Edit employee master', boundary: 'Changes go to review' },
  { key: 'approveLeave', label: 'Approve leave', boundary: 'Own reporting line only' },
  { key: 'preparePayroll', label: 'Prepare payroll', boundary: 'Cannot verify own run' },
  { key: 'verifyPayroll', label: 'Verify payroll', boundary: 'Independent of the preparer' },
  { key: 'approvePayroll', label: 'Approve payroll', boundary: 'Management only' },
  { key: 'runReports', label: 'Run and export reports', boundary: 'Within data scope' },
  { key: 'changeConfig', label: 'Propose configuration changes', boundary: 'Maker / checker' },
  { key: 'viewAudit', label: 'View audit log', boundary: 'Read only' },
];

export type Matrix = Record<Role, Record<string, Grant>>;

const g = (...grants: Grant[]) => Object.fromEntries(PERMISSIONS.map((p, i) => [p.key, grants[i]]));
export const initialMatrix: Matrix = {
  Administrator: g('Granted', 'Granted', 'Not granted', 'Not granted', 'Not granted', 'Not granted', 'Granted', 'Granted', 'Granted'),
  'HR officer': g('Granted', 'Granted', 'Scoped', 'Not granted', 'Not granted', 'Not granted', 'Scoped', 'Not granted', 'Not granted'),
  'Payroll preparer': g('Scoped', 'Not granted', 'Not granted', 'Granted', 'Not granted', 'Not granted', 'Scoped', 'Not granted', 'Not granted'),
  'Payroll reviewer': g('Scoped', 'Not granted', 'Not granted', 'Not granted', 'Granted', 'Not granted', 'Scoped', 'Not granted', 'Scoped'),
  'Line manager': g('Scoped', 'Not granted', 'Granted', 'Not granted', 'Not granted', 'Not granted', 'Scoped', 'Not granted', 'Not granted'),
  'Employee self-service': g('Scoped', 'Not granted', 'Not granted', 'Not granted', 'Not granted', 'Not granted', 'Not granted', 'Not granted', 'Not granted'),
  'Auditor (read only)': g('Granted', 'Not granted', 'Not granted', 'Not granted', 'Not granted', 'Not granted', 'Granted', 'Not granted', 'Granted'),
};

/* ——— Workflows ——— */
export type Route = { process: string; maker: string; reviewer: string; approver: string; scope: string };
export const APPROVER_OPTIONS = ['Employee', 'Line manager', 'HR officer', 'Payroll preparer', 'Payroll reviewer', 'Internal Control', 'Finance', 'Management', 'Administrator'];
export const ROUTE_SCOPES = ['Unit reporting line', 'Entity', 'Branch', 'Department'];

export const initialRoutes: Route[] = [
  { process: 'Leave requests', maker: 'Employee', reviewer: 'Line manager', approver: 'HR officer', scope: 'Unit reporting line' },
  { process: 'Payroll run', maker: 'Payroll preparer', reviewer: 'Internal Control', approver: 'Management', scope: 'Entity' },
  { process: 'Employee master change', maker: 'HR officer', reviewer: 'Line manager', approver: 'Management', scope: 'Entity' },
  { process: 'Payroll inputs', maker: 'Line manager', reviewer: 'Payroll reviewer', approver: 'Finance', scope: 'Department' },
  { process: 'Configuration change', maker: 'Administrator', reviewer: 'Internal Control', approver: 'Management', scope: 'Entity' },
  { process: 'Report distribution', maker: 'HR officer', reviewer: 'Line manager', approver: 'Management', scope: 'Branch' },
];

/* ——— Parameters ——— */
export type TaxBand = { lower: number; upper: number | null; rate: number };
export type Holiday = { date: string; name: string };
export type Allowance = { housing: number; transport: number; hardship: number; responsibility: number };
export const GRADES = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6'] as const;
export type Grade = (typeof GRADES)[number];

export type Policies = {
  leave: { types: string; accrual: number; joining: string; leaving: string; evidence: string; expiry: string; cashOut: string };
  tax: { relief: number; bands: TaxBand[] };
  social: { employee: number; employer: number; basis: string; body: string };
  allowances: Record<Grade, Allowance>;
  overtime: { ordinary: number; holiday: number };
  holidays: Holiday[];
  fx: { base: string; secondary: string; source: string; frequency: string; control: string };
  session: { mfa: string; timeout: number; owner: string };
  backup: { time: string; retention: number; owner: string; rpo: number; rto: number };
};

export const initialPolicies: Policies = {
  leave: {
    types: 'Annual, sick, maternity, paternity, bereavement, unpaid',
    accrual: 2,
    joining: 'Pro rata',
    leaving: 'Pro rata',
    evidence: 'Medical evidence for sick leave; policy review for other types',
    expiry: 'Unconfirmed',
    cashOut: 'Policy review required',
  },
  tax: {
    relief: 0,
    bands: [
      { lower: 0, upper: 20_000, rate: 0 },
      { lower: 20_000, upper: 60_000, rate: 5 },
      { lower: 60_000, upper: null, rate: 10 },
    ],
  },
  social: { employee: 4, employer: 8, basis: 'Basic salary', body: 'NSIF' },
  allowances: {
    G1: { housing: 4_000, transport: 25_000, hardship: 0, responsibility: 0 },
    G2: { housing: 5_500, transport: 25_000, hardship: 0, responsibility: 0 },
    G3: { housing: 6_500, transport: 25_000, hardship: 0, responsibility: 2_000 },
    G4: { housing: 7_500, transport: 25_000, hardship: 0, responsibility: 4_000 },
    G5: { housing: 9_000, transport: 25_000, hardship: 0, responsibility: 6_000 },
    G6: { housing: 12_000, transport: 30_000, hardship: 0, responsibility: 10_000 },
  },
  overtime: { ordinary: 1.5, holiday: 2 },
  holidays: [{ date: '2026-12-25', name: 'Example holiday — confirm calendar' }],
  fx: { base: 'SSP', secondary: 'USD', source: 'Official BoSS source; evidence required', frequency: 'Per payroll run', control: 'Independent review required' },
  session: { mfa: 'Required for all users', timeout: 30, owner: 'Security operations' },
  backup: { time: '02:00', retention: 30, owner: 'IT operations', rpo: 24, rto: 8 },
};

export type PolicyKey = keyof Policies;

export const PARAMETER_MENU: { key: PolicyKey; label: string; href: string; title: string }[] = [
  { key: 'leave', label: 'Leave rules & types', href: '/administration/parameters', title: 'Leave rules & types' },
  { key: 'tax', label: 'Tax bands & relief', href: '/administration/parameters/tax', title: 'PAYE bands & personal relief' },
  { key: 'social', label: 'Social contributions', href: '/administration/parameters/social', title: 'Pension / NSIF contribution rates' },
  { key: 'allowances', label: 'Grade Allowances', href: '/administration/parameters/allowances', title: 'Allowance structures by grade' },
  { key: 'overtime', label: 'Overtime premium rates', href: '/administration/parameters/overtime', title: 'Overtime premium rates' },
  { key: 'holidays', label: 'Public holiday calendar', href: '/administration/parameters/holidays', title: 'Public holiday calendar' },
  { key: 'fx', label: 'Currencies & FX source', href: '/administration/parameters/fx', title: 'Currencies & FX source' },
];

/* ——— Organisation ——— */
export type UnitType = 'Entity' | 'Branch' | 'Department' | 'Team';
export const UNIT_TYPES: UnitType[] = ['Entity', 'Branch', 'Department', 'Team'];
export type Unit = { id: string; name: string; type: UnitType; parent: string; manager: string; grade: Grade; accounts: number };

export const initialUnits: Unit[] = [
  { id: 'U-01', name: 'CBE South Sudan', type: 'Entity', parent: 'CBE Group', manager: 'Managing Director', grade: 'G6', accounts: 1_900 },
  { id: 'U-02', name: 'Juba Head Office', type: 'Branch', parent: 'CBE South Sudan', manager: 'Abebe Kebede', grade: 'G6', accounts: 820 },
  { id: 'U-03', name: 'Konyo Konyo', type: 'Branch', parent: 'CBE South Sudan', manager: 'Meron Abate', grade: 'G5', accounts: 310 },
  { id: 'U-04', name: 'Malakia', type: 'Branch', parent: 'CBE South Sudan', manager: 'Tesfaye Alemu', grade: 'G5', accounts: 290 },
  { id: 'U-05', name: 'Wau', type: 'Branch', parent: 'CBE South Sudan', manager: 'Peter Garang', grade: 'G5', accounts: 260 },
  { id: 'U-06', name: 'Nimule', type: 'Branch', parent: 'CBE South Sudan', manager: 'Rebecca Kuol', grade: 'G4', accounts: 220 },
  { id: 'U-07', name: 'Finance', type: 'Department', parent: 'CBE South Sudan', manager: 'Dagim Misrak', grade: 'G5', accounts: 242 },
  { id: 'U-08', name: 'Operations', type: 'Department', parent: 'CBE South Sudan', manager: 'Meron Abate', grade: 'G5', accounts: 300 },
  { id: 'U-09', name: 'Human resources', type: 'Department', parent: 'CBE South Sudan', manager: 'Daniel Messay', grade: 'G5', accounts: 186 },
  { id: 'U-10', name: 'Technology', type: 'Department', parent: 'CBE South Sudan', manager: 'Bereket Daniel', grade: 'G5', accounts: 300 },
  { id: 'U-11', name: 'Risk & compliance', type: 'Department', parent: 'CBE South Sudan', manager: 'Amina Yusuf', grade: 'G5', accounts: 148 },
  { id: 'U-12', name: 'Payroll', type: 'Team', parent: 'Finance', manager: 'Samuel Solomon', grade: 'G4', accounts: 12 },
];

/* ——— System ——— */
export type Template = { family: string; title: string; body: string; channel: 'In-app' | 'Email' | 'In-app + email'; version: number };
export const initialTemplates: Template[] = ['Leave', 'Payroll', 'Employees', 'Reports', 'Administration', 'Security / System'].map((family) => ({
  family,
  title: `${family} update · {{reference}}`,
  body: `Hello {{name}}, there is a ${family.toLowerCase()} update for you: {{reference}}. Open the ERP to see the details.`,
  channel: 'In-app',
  version: 1,
}));

export type BackupJob = { id: string; time: string; type: string; status: 'Success' | 'Failed' | 'Running'; detail: string };
export const initialJobs: BackupJob[] = [
  { id: 'SS-JOB112', time: '12 Nov 2026 · sample run', type: 'Restore verification simulation', status: 'Success', detail: 'Restored the 02:00 backup to the isolated test environment; 0 checksum differences.' },
  { id: 'SS-BK01', time: '12 Nov 2026 · 02:00', type: 'Scheduled backup', status: 'Success', detail: 'Full database and documents · 14.2 GB · 18 min.' },
  { id: 'SS-BK00', time: '11 Nov 2026 · 02:00', type: 'Scheduled backup', status: 'Failed', detail: 'Storage target unreachable at 02:03; retried at 02:30 and succeeded under SS-BK00R.' },
];

/* ——— Change reviews and audit ——— */
export type Diff = { field: string; before: string; after: string };
export type Patch =
  | { kind: 'policy'; key: PolicyKey; value: Policies[PolicyKey] }
  | { kind: 'route'; process: string; value: Route }
  | { kind: 'unit'; value: Unit }
  | { kind: 'account'; id: string; value: Pick<Account, 'role' | 'scope' | 'status'> }
  | { kind: 'matrix'; role: Role; value: Record<string, Grant> };

export type ChangeStatus = 'Pending' | 'Approved' | 'Rejected';
export type Change = {
  id: string; // CHG-001
  title: string;
  area: 'workflow' | 'parameters' | 'organisation' | 'access' | 'security' | 'backup';
  maker: string;
  submitted: string;
  effective: string; // ISO date
  reason: string;
  diff: Diff[];
  patch: Patch;
  status: ChangeStatus;
  decidedBy?: string;
  note?: string;
};

export const initialChanges: Change[] = [
  {
    id: 'CHG-001',
    title: 'Leave requests',
    area: 'workflow',
    maker: 'Samuel · Admin maker',
    submitted: '11/11/2026, 19:30',
    effective: '2026-11-12',
    reason: 'HR asked to see every leave request after the line manager, per the 2026 leave policy.',
    diff: [
      { field: 'Final approver', before: 'HR officer', after: 'HR officer + Line manager' },
      { field: 'Effective', before: '2026-01-01', after: '2026-11-12' },
    ],
    patch: { kind: 'route', process: 'Leave requests', value: { process: 'Leave requests', maker: 'Employee', reviewer: 'Line manager', approver: 'HR officer + Line manager', scope: 'Unit reporting line' } },
    status: 'Pending',
  },
];

export type AuditEntry = { at: string; actor: string; module: string; action: string; record: string };

export const initialAudit: AuditEntry[] = [
  { at: '13/11/2026, 12:56:48', actor: 'Samuel · Admin maker', module: 'Audit', action: 'Export', record: 'AUDIT-EXPORT' },
  { at: '11/11/2026, 19:30:12', actor: 'Samuel · Admin maker', module: 'Workflows', action: 'Proposed change', record: 'CHG-001' },
  { at: '11/11/2026, 19:30:02', actor: 'Samuel', module: 'Payroll', action: 'Opened run', record: 'SS-2026-11' },
  { at: '11/11/2026, 08:58:40', actor: 'Admin', module: 'Report', action: 'Export', record: 'EXP-106' },
  { at: '10/11/2026, 16:14:09', actor: 'Daniel Messay', module: 'Leave', action: 'Approved request', record: 'LV-1004' },
  { at: '10/11/2026, 09:02:55', actor: 'Martha · Internal Control', module: 'Access', action: 'Approved change', record: 'USR-017' },
  { at: '09/11/2026, 14:40:31', actor: 'IT operations', module: 'Backup', action: 'Restore drill', record: 'SS-JOB111' },
];

export const MODULES = ['Access', 'Workflows', 'Parameters', 'Organisation', 'Security', 'Backup', 'Templates', 'Audit', 'Payroll', 'Leave', 'Report'];

export function stamp(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export const fmt = (n: number) => n.toLocaleString('en-US');
export const today = () => new Date().toISOString().slice(0, 10);
