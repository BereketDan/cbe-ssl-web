-- Shared reference definitions. Regulated rates and tenant records are provisioned separately.
BEGIN;

SELECT set_config('erp.actor_id',
  (SELECT id::text FROM erp.principals WHERE provider = 'erp' AND subject = 'migration'), true);

INSERT INTO erp.permissions (code, description) VALUES
  ('workforce.read', 'Read workforce records in the assigned scope'),
  ('workforce.edit', 'Maintain workforce and organisation records'),
  ('workforce.approve', 'Approve onboarding or profile changes'),
  ('leave.request', 'Submit leave requests in the assigned scope'),
  ('leave.review', 'Review assigned leave requests'),
  ('leave.manage', 'Manage leave balances and calendars'),
  ('payroll.prepare', 'Prepare payroll inputs and calculations'),
  ('payroll.verify', 'Verify payroll calculations'),
  ('payroll.approve', 'Approve submitted payroll'),
  ('payroll.release', 'Release payroll outputs and payslips'),
  ('payroll.read_self', 'Read the signed-in employee payslip'),
  ('reports.read', 'Read reports in the assigned scope'),
  ('reports.export', 'Export and schedule scoped reports'),
  ('administration.manage', 'Propose and apply approved configuration changes'),
  ('administration.review', 'Review configuration and access changes'),
  ('audit.read', 'Inspect operational and security audit trails'),
  ('support.manage', 'Handle support requests assigned to the service desk');

INSERT INTO erp.notification_events
  (code, category, name, in_app_required, email_required) VALUES
  ('approvals', 'approvals', 'Approvals and required decisions', true, true),
  ('leave', 'leave', 'Leave reminders', false, false),
  ('payroll', 'payroll', 'Payroll and payslips', false, false),
  ('profile', 'employees', 'Profile and account updates', false, false),
  ('reports', 'reports', 'Reports', false, false),
  ('security', 'security_system', 'Security alerts', true, true),
  ('system', 'security_system', 'System notices', false, false),
  ('support', 'support', 'Support updates', false, false);

INSERT INTO erp.report_measures (subject, code, name, unit) VALUES
  ('workforce', 'headcount', 'Employees', 'count'),
  ('workforce', 'attendance_rate', 'Attendance rate', 'ratio'),
  ('workforce', 'new_hires', 'New hires', 'count'),
  ('workforce', 'departures', 'Departures', 'count'),
  ('payroll', 'gross_pay', 'Gross pay', 'money'),
  ('payroll', 'net_pay', 'Net pay', 'money'),
  ('payroll', 'deductions', 'Deductions', 'money'),
  ('payroll', 'overtime', 'Overtime', 'money'),
  ('payroll', 'allowances', 'Allowances', 'money'),
  ('payroll', 'income_tax', 'Income tax', 'money'),
  ('payroll', 'social_employee', 'Employee contribution', 'money'),
  ('payroll', 'social_employer', 'Employer contribution', 'money'),
  ('payroll', 'loan_deduction', 'Loan deductions', 'money'),
  ('leave', 'leave_credited', 'Leave credited', 'days'),
  ('leave', 'leave_taken', 'Leave taken', 'days'),
  ('leave', 'leave_reserved', 'Leave reserved', 'days'),
  ('leave', 'leave_available', 'Leave available', 'days'),
  ('leave', 'leave_liability', 'Leave liability', 'money');

COMMIT;
