-- Payroll parameters, inputs, versioned calculation facts, approvals and settlement.
BEGIN;

CREATE TABLE erp.bank_accounts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  bank_name varchar(140) NOT NULL,
  branch_name varchar(140),
  holder_name varchar(200) NOT NULL,
  account_ciphertext bytea NOT NULL CHECK (octet_length(account_ciphertext) > 0),
  account_digest bytea NOT NULL CHECK (octet_length(account_digest) = 32),
  account_last_four varchar(4) NOT NULL CHECK (account_last_four ~ '^[A-Za-z0-9]{4}$'),
  currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  verified_at timestamptz,
  is_default boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, employee_id, account_digest),
  UNIQUE (tenant_id, id, employee_id)
);

CREATE UNIQUE INDEX bank_accounts_active_default ON erp.bank_accounts(tenant_id, employee_id, currency) WHERE is_default AND deleted_at IS NULL;
CREATE TABLE erp.pay_components (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(120) NOT NULL,
  kind varchar(24) NOT NULL,
  is_taxable boolean NOT NULL DEFAULT false,
  gl_code erp.code,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code),
  CHECK (kind IN ('earning', 'deduction', 'employee_tax', 'employee_social', 'employer_contribution'))
);

CREATE TABLE erp.employee_compensation (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  component_id uuid NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  amount erp.money_amount NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, component_id) REFERENCES erp.pay_components(tenant_id, id) ON DELETE RESTRICT,
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  EXCLUDE USING gist (tenant_id WITH =, employee_id WITH =, component_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.grade_allowances (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  grade_id uuid NOT NULL,
  component_id uuid NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  amount erp.money_amount NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, grade_id) REFERENCES erp.grades(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, component_id) REFERENCES erp.pay_components(tenant_id, id) ON DELETE RESTRICT,
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  EXCLUDE USING gist (tenant_id WITH =, grade_id WITH =, component_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.statutory_bodies (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(150) NOT NULL,
  kind varchar(16) NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code),
  CHECK (kind IN ('tax', 'social_security'))
);

CREATE TABLE erp.tax_schedules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  authority_id uuid NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  personal_relief erp.money_amount NOT NULL DEFAULT 0,
  rounding_increment erp.money_amount NOT NULL CHECK (rounding_increment > 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, authority_id) REFERENCES erp.statutory_bodies(tenant_id, id) ON DELETE RESTRICT,
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  EXCLUDE USING gist (tenant_id WITH =, authority_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.tax_bands (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  tax_schedule_id uuid NOT NULL,
  lower_bound erp.money_amount NOT NULL,
  upper_bound erp.money_amount,
  rate erp.ratio NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, tax_schedule_id) REFERENCES erp.tax_schedules(tenant_id, id) ON DELETE CASCADE,
  CHECK (upper_bound IS NULL OR upper_bound > lower_bound),
  EXCLUDE USING gist (tenant_id WITH =, tax_schedule_id WITH =, numrange(lower_bound, upper_bound, '[)') WITH &&)
);

CREATE TABLE erp.social_schedules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  authority_id uuid NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  basis varchar(16) NOT NULL,
  employee_rate erp.ratio NOT NULL,
  employer_rate erp.ratio NOT NULL,
  ceiling erp.money_amount,
  currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, authority_id) REFERENCES erp.statutory_bodies(tenant_id, id) ON DELETE RESTRICT,
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  CHECK (basis IN ('basic', 'gross', 'taxable')),
  EXCLUDE USING gist (tenant_id WITH =, authority_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.overtime_schedules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  kind varchar(16) NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  multiplier numeric(8,4) NOT NULL CHECK (multiplier > 0 AND multiplier <> 'NaN'::numeric),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  CHECK (kind IN ('ordinary', 'night', 'holiday')),
  EXCLUDE USING gist (tenant_id WITH =, kind WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.fx_policies (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  base_currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  quote_currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  starts_on date NOT NULL,
  ends_before date,
  source varchar(200) NOT NULL,
  frequency varchar(24) NOT NULL,
  evidence_required boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  CHECK (base_currency <> quote_currency),
  CHECK (frequency IN ('daily', 'monthly', 'per_payroll_run')),
  EXCLUDE USING gist (tenant_id WITH =, base_currency WITH =, quote_currency WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.fx_rates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  policy_id uuid NOT NULL,
  effective_on date NOT NULL,
  rate numeric(22,10) NOT NULL CHECK (rate > 0 AND rate <> 'NaN'::numeric),
  source_reference varchar(240) NOT NULL,
  evidence_id uuid,
  maker_id uuid NOT NULL,
  reviewer_id uuid,
  reviewed_at timestamptz,
  status varchar(16) NOT NULL DEFAULT 'pending',
  review_note varchar(600),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, policy_id) REFERENCES erp.fx_policies(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, evidence_id) REFERENCES erp.files(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, maker_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, reviewer_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  CHECK (status IN ('pending', 'approved', 'superseded', 'rejected')),
  CHECK (reviewer_id IS DISTINCT FROM maker_id),
  CHECK ((status = 'pending' AND reviewer_id IS NULL AND reviewed_at IS NULL) OR (status <> 'pending' AND reviewer_id IS NOT NULL AND reviewed_at IS NOT NULL)),
  CHECK (status <> 'rejected' OR length(btrim(coalesce(review_note, ''))) > 0)
);

CREATE UNIQUE INDEX fx_rates_approved_date ON erp.fx_rates (tenant_id, policy_id, effective_on) WHERE status = 'approved';
CREATE TABLE erp.payroll_periods (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  period_number erp.code NOT NULL,
  starts_on date NOT NULL,
  ends_before date NOT NULL,
  pay_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, period_number),
  CHECK (ends_before > starts_on),
  CHECK (pay_on >= starts_on),
  EXCLUDE USING gist (tenant_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.payroll_input_types (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  component_id uuid NOT NULL,
  code erp.code NOT NULL,
  name varchar(120) NOT NULL,
  source varchar(20) NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, component_id) REFERENCES erp.pay_components(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, code),
  CHECK (source IN ('compensation', 'overtime', 'recurring', 'arrears', 'unpaid_leave', 'settlement'))
);

CREATE TABLE erp.payroll_inputs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  input_type_id uuid NOT NULL,
  reference erp.code NOT NULL,
  effective_on date NOT NULL,
  ends_before date,
  amount erp.money_amount NOT NULL,
  currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  units erp.quantity,
  unit_rate erp.money_amount,
  overtime_schedule_id uuid,
  leave_request_id uuid,
  maker_id uuid NOT NULL,
  reviewer_id uuid,
  reviewed_at timestamptz,
  status varchar(20) NOT NULL DEFAULT 'pending',
  reason varchar(600),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, input_type_id) REFERENCES erp.payroll_input_types(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, overtime_schedule_id) REFERENCES erp.overtime_schedules(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, leave_request_id, employee_id) REFERENCES erp.leave_requests(tenant_id, id, employee_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, maker_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, reviewer_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, reference),
  UNIQUE (tenant_id, leave_request_id),
  CHECK (status IN ('pending', 'approved', 'rejected', 'awaiting_import', 'imported')),
  CHECK (ends_before IS NULL OR ends_before > effective_on),
  CHECK ((units IS NULL) = (unit_rate IS NULL)),
  CHECK (units IS NULL OR units > 0),
  CHECK (reviewer_id IS DISTINCT FROM maker_id),
  CHECK ((status IN ('approved','rejected','imported') AND reviewer_id IS NOT NULL AND reviewed_at IS NOT NULL) OR (status IN ('pending','awaiting_import') AND reviewer_id IS NULL AND reviewed_at IS NULL)),
  CHECK (status <> 'rejected' OR length(btrim(coalesce(reason, ''))) > 0)
);

CREATE TABLE erp.payroll_runs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  period_id uuid NOT NULL,
  run_number erp.code NOT NULL,
  kind varchar(16) NOT NULL DEFAULT 'regular',
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, period_id) REFERENCES erp.payroll_periods(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, run_number),
  CHECK (kind IN ('regular', 'off_cycle', 'correction'))
);

CREATE UNIQUE INDEX payroll_runs_one_regular ON erp.payroll_runs(tenant_id, period_id) WHERE kind = 'regular' AND deleted_at IS NULL;
CREATE TABLE erp.payroll_run_versions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  run_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  case_id uuid,
  status varchar(16) NOT NULL DEFAULT 'draft',
  currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  calculated_at timestamptz,
  locked_at timestamptz,
  superseded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, run_id) REFERENCES erp.payroll_runs(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, case_id) REFERENCES erp.workflow_cases(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, run_id, version),
  UNIQUE (tenant_id, case_id),
  CHECK (status IN ('draft', 'in_review', 'verified', 'approved', 'returned', 'closed')),
  CHECK ((status IN ('verified','approved','closed')) = (locked_at IS NOT NULL)),
  CHECK (status = 'draft' OR calculated_at IS NOT NULL),
  CHECK (status = 'draft' OR case_id IS NOT NULL),
  CHECK (locked_at IS NULL OR locked_at >= calculated_at)
);

CREATE UNIQUE INDEX payroll_run_one_current_version ON erp.payroll_run_versions(tenant_id, run_id) WHERE superseded_at IS NULL;
CREATE TABLE erp.payroll_run_rates (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  fx_rate_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, version_id, fx_rate_id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, fx_rate_id) REFERENCES erp.fx_rates(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.payroll_run_tax_schedules (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  tax_schedule_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, version_id, tax_schedule_id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, tax_schedule_id) REFERENCES erp.tax_schedules(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.payroll_run_social_schedules (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  social_schedule_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, version_id, social_schedule_id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, social_schedule_id) REFERENCES erp.social_schedules(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.payroll_run_employees (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  bank_account_id uuid,
  payment_reference varchar(160),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, bank_account_id, employee_id) REFERENCES erp.bank_accounts(tenant_id, id, employee_id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, version_id, employee_id),
  UNIQUE (tenant_id, id, version_id)
);

CREATE TABLE erp.payroll_amounts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  run_employee_id uuid NOT NULL,
  component_id uuid NOT NULL,
  input_id uuid,
  posting_number smallint NOT NULL CHECK (posting_number > 0),
  amount erp.money_amount NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, run_employee_id) REFERENCES erp.payroll_run_employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, component_id) REFERENCES erp.pay_components(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, input_id) REFERENCES erp.payroll_inputs(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, run_employee_id, posting_number)
);

CREATE TABLE erp.payroll_exceptions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  run_employee_id uuid,
  input_id uuid,
  code erp.code NOT NULL,
  summary varchar(350) NOT NULL,
  blocking boolean NOT NULL DEFAULT true,
  resolved_by uuid,
  resolved_at timestamptz,
  resolution varchar(600),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, run_employee_id, version_id) REFERENCES erp.payroll_run_employees(tenant_id, id, version_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, input_id) REFERENCES erp.payroll_inputs(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, resolved_by) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  CHECK ((resolved_by IS NULL) = (resolved_at IS NULL)),
  CHECK (resolved_at IS NULL OR length(btrim(coalesce(resolution, ''))) > 0)
);

CREATE TABLE erp.payroll_checks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  code erp.code NOT NULL,
  label varchar(150) NOT NULL,
  checked_by uuid,
  checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, checked_by) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, version_id, code),
  CHECK ((checked_by IS NULL) = (checked_at IS NULL))
);

CREATE TABLE erp.payroll_outputs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  file_id uuid,
  kind varchar(20) NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  status varchar(16) NOT NULL DEFAULT 'queued',
  finished_at timestamptz,
  failure varchar(500),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, file_id) REFERENCES erp.files(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, version_id, kind, revision),
  CHECK (kind IN ('bank_file', 'gl_summary', 'paye_schedule', 'social_schedule')),
  CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  CHECK ((status = 'completed') = (file_id IS NOT NULL)),
  CHECK ((status IN ('completed','failed')) = (finished_at IS NOT NULL)),
  CHECK (status <> 'failed' OR length(btrim(coalesce(failure, ''))) > 0)
);

CREATE TABLE erp.payslips (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  run_employee_id uuid NOT NULL,
  file_id uuid,
  published_at timestamptz NOT NULL,
  withdrawn_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, run_employee_id) REFERENCES erp.payroll_run_employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, file_id) REFERENCES erp.files(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, run_employee_id),
  CHECK (withdrawn_at IS NULL OR withdrawn_at >= published_at)
);

CREATE TABLE erp.payroll_payments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  bank_output_id uuid,
  external_reference varchar(160) NOT NULL,
  paid_at timestamptz NOT NULL,
  amount erp.money_amount NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, bank_output_id) REFERENCES erp.payroll_outputs(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, external_reference)
);

CREATE TABLE erp.statutory_remittances (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  authority_id uuid NOT NULL,
  receipt_file_id uuid,
  receipt_reference varchar(160) NOT NULL,
  amount erp.money_amount NOT NULL CHECK (amount > 0),
  paid_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, authority_id) REFERENCES erp.statutory_bodies(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, receipt_file_id) REFERENCES erp.files(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, authority_id, receipt_reference)
);

CREATE TABLE erp.payroll_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL,
  event_type erp.code NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  note varchar(700),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT
);


COMMIT;

