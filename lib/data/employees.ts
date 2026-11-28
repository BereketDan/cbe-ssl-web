/* Sample data for the Employee module. Names, roles, departments and
   figures come from the Employee screens in the Figma file; the file
   repeats one row eight times, so the directory spreads those names
   across rows. Replace with API calls; the components only read these shapes. */

export type EmployeeStatus = 'Active' | 'Pending' | 'Inactive';
export type EmploymentType = 'Permanent' | 'Contract' | 'Probation';

export type Employee = {
  id: string; // staff ID, e.g. EMP-001
  name: string;
  joined: string; // ISO date
  department: string;
  role: string;
  type: EmploymentType;
  status: EmployeeStatus;
};

export const employeeStats = [
  { label: 'Total Employees', value: '3,484', delta: '+7.1%', comparison: 'vs prev', trend: 'up' },
  { label: 'New Hires', value: '12', delta: '+2%', comparison: 'vs last year', trend: 'up' },
  { label: 'Total Departments', value: '23', delta: '-0.5%', comparison: 'vs last week', trend: 'down' },
] as const;

export const employees: Employee[] = [
  { id: 'EMP-001', name: 'Fiker Besufikad', joined: '2023-02-15', department: 'Operations', role: 'Operations Officer', type: 'Permanent', status: 'Active' },
  { id: 'EMP-002', name: 'Bereket Daniel Gizachew', joined: '2026-10-29', department: 'Product & Design', role: 'UI/UX Designer', type: 'Contract', status: 'Pending' },
  { id: 'EMP-003', name: 'Abebe Kebede', joined: '2019-06-03', department: 'Executive Office', role: 'Head of Officers', type: 'Permanent', status: 'Active' },
  { id: 'EMP-004', name: 'Dagim Misrak', joined: '2020-01-13', department: 'Finance and Accounting', role: 'Chief Finance Officer', type: 'Permanent', status: 'Active' },
  { id: 'EMP-005', name: 'Meron Abate', joined: '2021-03-22', department: 'Operations', role: 'Head of Operation', type: 'Permanent', status: 'Active' },
  { id: 'EMP-006', name: 'Daniel Messay', joined: '2021-09-06', department: 'Human Resources', role: 'Head of HR', type: 'Permanent', status: 'Active' },
  { id: 'EMP-007', name: 'Helen Gebre', joined: '2022-04-18', department: 'Research and Development', role: 'Research Lead', type: 'Permanent', status: 'Active' },
  { id: 'EMP-008', name: 'Samuel Kassa', joined: '2022-07-11', department: 'Customer Support', role: 'Support Manager', type: 'Permanent', status: 'Active' },
  { id: 'EMP-009', name: 'Amina Yusuf', joined: '2023-05-02', department: 'Human Resources', role: 'HR Officer', type: 'Contract', status: 'Active' },
  { id: 'EMP-010', name: 'Meron Abebe', joined: '2023-08-28', department: 'IT and Infrastructure', role: 'Systems Engineer', type: 'Permanent', status: 'Active' },
  { id: 'EMP-011', name: 'Daniel Teklu', joined: '2024-01-15', department: 'Marketing and Sales', role: 'Sales Lead', type: 'Permanent', status: 'Active' },
  { id: 'EMP-012', name: 'Tesfaye Alemu', joined: '2024-06-10', department: 'Operations', role: 'Branch Supervisor', type: 'Probation', status: 'Pending' },
  { id: 'EMP-013', name: 'Dawit Getachew', joined: '2025-02-03', department: 'Human Resources', role: 'HR Administrator', type: 'Permanent', status: 'Active' },
  { id: 'EMP-014', name: 'Bereket Daniel', joined: '2020-11-30', department: 'IT and Infrastructure', role: 'Chief Technology Officer', type: 'Permanent', status: 'Active' },
];

export function getEmployee(id: string) {
  return employees.find((e) => e.id.toLowerCase() === id.toLowerCase());
}

/* Prototype: every employee opens Fiker Besufikad's profile, the one the
   file designs. Return `/employee/${id}` once profiles come from an API. */
export function employeeHref(_id: string) {
  return '/employee/profile';
}

/* "29 Oct, 2026" in the table, "15 Feb 2023" elsewhere */
export function formatDate(iso: string, style: 'table' | 'plain' = 'plain') {
  const d = new Date(`${iso}T00:00:00`);
  const day = d.getDate();
  const month = d.toLocaleString('en-GB', { month: 'short' });
  return style === 'table' ? `${day} ${month}, ${d.getFullYear()}` : `${day} ${month} ${d.getFullYear()}`;
}

/* Employee / Departments / Department Cards. The file shows Finance and
   Accounting twice; the second copy is left out. */
export const departments = [
  { name: 'Finance and Accounting', count: 23, head: 'Bereket Daniel' },
  { name: 'Human Resources', count: 15, head: 'Amina Yusuf' },
  { name: 'Marketing and Sales', count: 30, head: 'Daniel Teklu' },
  { name: 'Research and Development', count: 12, head: 'Helen Gebre' },
  { name: 'Customer Support', count: 18, head: 'Samuel Kassa' },
  { name: 'IT and Infrastructure', count: 20, head: 'Meron Abebe' },
  { name: 'Operations', count: 25, head: 'Tesfaye Alemu' },
];

/* Employee / Organization / Leadership Chart */
export type OrgTag = 'Director' | 'Finance' | 'IT' | 'Operation' | 'HR';

export const orgTags: Record<OrgTag, { chip: string; dot: string }> = {
  Director: { chip: 'bg-[#9F2AA5]/[.13]', dot: 'bg-[#D897D8]' },
  Finance: { chip: 'bg-[#FF3C3C]/[.16]', dot: 'bg-[#F9AAAA]' },
  IT: { chip: 'bg-[#7AFF3C]/[.16]', dot: 'bg-[#C0F2AC]' },
  Operation: { chip: 'bg-[#3CBEFF]/[.16]', dot: 'bg-[#9AD6F8]' },
  HR: { chip: 'bg-[#FFD13C]/[.16]', dot: 'bg-[#EFDA9F]' },
};

export type OrgPerson = { id: string; name: string; title: string };

/* The head and the four department leads are the file's. The file fills
   the third row with one placeholder card ("Dagim Misrak") repeated; here
   that row lists the department's people from the directory instead. */
export const orgChart = {
  head: { id: 'EMP-003', name: 'Abebe Kebede', title: 'Head of Officers', tag: 'Director' as OrgTag },
  branches: ['Juba Head Office'],
  columns: [
    { tag: 'Finance' as OrgTag, department: 'Finance and Accounting', lead: { id: 'EMP-004', name: 'Dagim Misrak', title: 'Chief Finance Officer' } },
    { tag: 'IT' as OrgTag, department: 'IT and Infrastructure', lead: { id: 'EMP-014', name: 'Bereket Daniel', title: 'Chief Technology Officer' } },
    { tag: 'Operation' as OrgTag, department: 'Operations', lead: { id: 'EMP-005', name: 'Meron Abate', title: 'Head of Operation' } },
    { tag: 'HR' as OrgTag, department: 'Human Resources', lead: { id: 'EMP-006', name: 'Daniel Messay', title: 'Head of HR' } },
  ],
};

export function departmentReports(department: string, leadId: string): OrgPerson[] {
  return employees
    .filter((e) => e.department === department && e.id !== leadId)
    .map((e) => ({ id: e.id, name: e.name, title: e.role }));
}

/* Employee profile. Fiker Besufikad is the one the file designs in full;
   other employees get the same layout built from their directory row. */
export type Profile = {
  employee: Employee;
  summary: string;
  annualLeave: { left: number; total: number };
  latestPayroll: { value: string; delta: string; month: string };
  duration: string;
  details: { departmentBranch: string; positionGrade: string; reportsTo: string; joined: string; phone: string; email: string };
  education: { label: string; value: string }[];
  documents: { title: string; kind: string; format: 'PDF' | 'Docx'; uploaded: string }[];
  activity: { text: string; at: string; icon: 'mail' | 'file' | 'account' | 'warning' | 'history' }[];
  payroll: {
    gross: string;
    deductions: string;
    net: string;
    notes: { gross: string; deductions: string; net: string };
    periods: { period: string; published: string; gross: string; deductions: string; net: string }[];
  };
};

const fikerPayroll: Profile['payroll'] = {
  gross: '1,100,000',
  deductions: '225,000',
  net: '875,000',
  notes: { gross: 'Basic salary + allowances', deductions: 'Tax, pension and recurring items', net: 'Unchanged from September' },
  periods: [
    { period: 'October 2026', published: '31 Oct 2026', gross: '1,100,000', deductions: '225,000', net: '875,000' },
    { period: 'September 2026', published: '30 Sep 2026', gross: '1,100,000', deductions: '225,000', net: '875,000' },
    { period: 'August 2026', published: '31 Aug 2026', gross: '1,100,000', deductions: '225,000', net: '875,000' },
  ],
};

const fiker: Omit<Profile, 'employee'> = {
  summary:
    'Fiker Besufikad has been with CBE South Sudan for 3 years and 8 months. She works in Operations at Juba Head Office and has held her current G5 position since April 2025.',
  annualLeave: { left: 25, total: 45 },
  latestPayroll: { value: '875,000 SSP', delta: '+2%', month: 'October' },
  duration: '3 year',
  details: {
    departmentBranch: 'Operations · Juba Head Office',
    positionGrade: 'Operations Officer · G5',
    reportsTo: 'Bereket Daniel - Operations Manager',
    joined: '15 Feb 2023 · 3 years, 8 months',
    phone: '+251966442525 / +251987654321',
    email: 'Fiker@cbe.com.et',
  },
  education: [],
  documents: [
    { title: 'Employment contract', kind: 'Contract', format: 'PDF', uploaded: '15 Feb 2023' },
    { title: 'National identification', kind: 'Identification', format: 'Docx', uploaded: '15 Feb 2023' },
    { title: 'Guarantor form', kind: 'Guarantor', format: 'PDF', uploaded: '15 Feb 2023' },
  ],
  activity: [
    { text: 'Leave request #LR-0442 sent for approval', at: 'Mar 21, 2024, 3:12 AM', icon: 'mail' },
    { text: 'Monthly timesheet approved by manager', at: 'Mar 21, 2024, 3:12 AM', icon: 'file' },
    { text: 'Employee self-service access enabled', at: 'Mar 21, 2024, 3:12 AM', icon: 'file' },
    { text: 'Employee updated emergency contacts', at: 'Mar 22, 2024, 9:45 AM', icon: 'account' },
    { text: 'Training reminder sent to james@alignui.com', at: 'Mar 25, 2024, 3:12 AM', icon: 'warning' },
    { text: 'Probation period extended to Q2', at: 'Mar 28, 2024, 2:30 PM', icon: 'history' },
  ],
  payroll: fikerPayroll,
};

function yearsSince(iso: string) {
  const ms = Date.now() - new Date(`${iso}T00:00:00`).getTime();
  return Math.max(0, Math.floor(ms / (365.25 * 24 * 3600 * 1000)));
}

export function getProfile(id: string): Profile | undefined {
  const employee = getEmployee(id);
  if (!employee) return undefined;
  if (employee.id === 'EMP-001') return { employee, ...fiker };

  const years = yearsSince(employee.joined);
  return {
    employee,
    summary: `${employee.name} works as ${employee.role} in ${employee.department} and joined on ${formatDate(employee.joined)}.`,
    annualLeave: { left: 0, total: 0 },
    latestPayroll: { value: '—', delta: '', month: '' },
    duration: `${years} year${years === 1 ? '' : 's'}`,
    details: {
      departmentBranch: employee.department,
      positionGrade: employee.role,
      reportsTo: '—',
      joined: formatDate(employee.joined),
      phone: '—',
      email: '—',
    },
    education: [],
    documents: [],
    activity: [],
    payroll: { ...fikerPayroll, gross: '—', deductions: '—', net: '—', periods: [] },
  };
}
