-- Employee records, organisation history, attendance, leave policies and leave balances.
BEGIN;

CREATE TABLE erp.employees (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  staff_number erp.code NOT NULL,
  membership_id uuid,
  honorific varchar(24),
  first_name varchar(100) NOT NULL CHECK (length(btrim(first_name)) > 0),
  middle_name varchar(100),
  last_name varchar(100) NOT NULL CHECK (length(btrim(last_name)) > 0),
  other_name varchar(100),
  preferred_name varchar(100),
  birth_date date,
  birth_place varchar(160),
  origin_state varchar(100),
  origin_county varchar(100),
  ethnic_group varchar(100),
  sex varchar(24) NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'pending',
  work_email erp.email NOT NULL,
  phone varchar(17) CHECK (phone ~ '^\+?[0-9]{8,16}$'),
  address varchar(500),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, staff_number),
  UNIQUE (tenant_id, membership_id),
  CHECK (status IN ('pending', 'active', 'inactive'))
);

CREATE UNIQUE INDEX employees_active_work_email ON erp.employees (tenant_id, work_email) WHERE deleted_at IS NULL;
CREATE TABLE erp.employee_identifiers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  kind varchar(16) NOT NULL,
  issuer_country erp.country_code NOT NULL,
  ciphertext bytea NOT NULL CHECK (octet_length(ciphertext) > 0),
  lookup_digest bytea NOT NULL CHECK (octet_length(lookup_digest) = 32),
  valid_until date,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  CHECK (kind IN ('national_id', 'passport', 'tax', 'social_security')),
  UNIQUE (tenant_id, kind, issuer_country, lookup_digest)
);

CREATE TABLE erp.employee_assignments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  position_id uuid NOT NULL,
  grade_id uuid NOT NULL,
  manager_id uuid,
  employment_type varchar(16) NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  contract_ends_on date,
  is_primary boolean NOT NULL DEFAULT true,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, position_id) REFERENCES erp.positions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, grade_id) REFERENCES erp.grades(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, manager_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  CHECK (manager_id IS DISTINCT FROM employee_id),
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  CHECK (contract_ends_on IS NULL OR contract_ends_on >= starts_on),
  CHECK (employment_type IN ('permanent', 'contract', 'probation', 'secondment')),
  EXCLUDE USING gist (tenant_id WITH =, employee_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&) WHERE (is_primary AND deleted_at IS NULL)
);

CREATE TABLE erp.org_unit_managers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  EXCLUDE USING gist (tenant_id WITH =, unit_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.employee_contacts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  kind varchar(16) NOT NULL,
  full_name varchar(200) NOT NULL,
  relationship varchar(48) NOT NULL,
  phone varchar(17) CHECK (phone ~ '^\+?[0-9]{8,16}$'),
  email erp.email,
  address varchar(500),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  CHECK (kind IN ('emergency', 'guarantor')),
  CHECK (phone IS NOT NULL OR email IS NOT NULL OR address IS NOT NULL)
);

CREATE TABLE erp.employee_dependents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  full_name varchar(200) NOT NULL,
  relationship varchar(16) NOT NULL,
  birth_date date,
  covered_from date,
  covered_until date,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  CHECK (relationship IN ('spouse', 'child', 'parent', 'sibling', 'other')),
  CHECK (covered_until IS NULL OR (covered_from IS NOT NULL AND covered_until >= covered_from))
);

CREATE TABLE erp.employee_education (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  institution varchar(180) NOT NULL,
  qualification varchar(150) NOT NULL,
  field_of_study varchar(150),
  completed_on date,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.document_types (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(100) NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE erp.employee_documents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  document_type_id uuid NOT NULL,
  file_id uuid NOT NULL,
  title varchar(180) NOT NULL,
  expires_on date,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, document_type_id) REFERENCES erp.document_types(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, file_id) REFERENCES erp.files(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, employee_id, file_id)
);

CREATE TABLE erp.employee_onboarding (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  case_id uuid NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, case_id) REFERENCES erp.workflow_cases(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, case_id)
);

CREATE TABLE erp.employee_activity (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  event_type erp.code NOT NULL,
  summary varchar(500) NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.profile_change_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  case_id uuid NOT NULL,
  effective_on date NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  applied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, case_id) REFERENCES erp.workflow_cases(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, case_id),
  CHECK (applied_at IS NULL OR applied_at >= submitted_at)
);

CREATE TABLE erp.profile_change_fields (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL,
  field varchar(24) NOT NULL,
  old_value varchar(500),
  new_value varchar(500),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, request_id, field),
  FOREIGN KEY (tenant_id, request_id) REFERENCES erp.profile_change_requests(tenant_id, id) ON DELETE CASCADE,
  CHECK (field IN ('preferred_name', 'address', 'phone', 'emergency_name', 'emergency_phone', 'emergency_relationship')),
  CHECK (old_value IS DISTINCT FROM new_value)
);

CREATE TABLE erp.work_calendars (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(140) NOT NULL,
  timezone varchar(64) NOT NULL CHECK (erp.is_timezone(timezone)),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE erp.work_calendar_days (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  calendar_id uuid NOT NULL,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  working_minutes smallint NOT NULL CHECK (working_minutes BETWEEN 0 AND 1440),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, calendar_id, weekday),
  FOREIGN KEY (tenant_id, calendar_id) REFERENCES erp.work_calendars(tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE erp.calendar_holidays (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  calendar_id uuid NOT NULL,
  holiday_on date NOT NULL,
  name varchar(150) NOT NULL,
  working_minutes smallint NOT NULL DEFAULT 0 CHECK (working_minutes BETWEEN 0 AND 1440),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, calendar_id, holiday_on),
  FOREIGN KEY (tenant_id, calendar_id) REFERENCES erp.work_calendars(tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE erp.unit_calendars (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL,
  calendar_id uuid NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, calendar_id) REFERENCES erp.work_calendars(tenant_id, id) ON DELETE RESTRICT,
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  EXCLUDE USING gist (tenant_id WITH =, unit_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.attendance_days (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  work_date date NOT NULL,
  status varchar(16) NOT NULL,
  scheduled_minutes smallint NOT NULL CHECK (scheduled_minutes BETWEEN 0 AND 1440),
  worked_minutes smallint CHECK (worked_minutes BETWEEN 0 AND 1440),
  first_clock_in timestamptz,
  last_clock_out timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, employee_id, work_date),
  CHECK (status IN ('present', 'absent', 'leave', 'holiday', 'rest_day')),
  CHECK (last_clock_out IS NULL OR (first_clock_in IS NOT NULL AND last_clock_out >= first_clock_in))
);

CREATE TABLE erp.leave_types (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(100) NOT NULL,
  is_paid boolean NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE erp.leave_policies (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  leave_type_id uuid NOT NULL,
  starts_on date NOT NULL,
  ends_before date,
  monthly_accrual erp.quantity NOT NULL DEFAULT 0,
  annual_grant erp.quantity NOT NULL DEFAULT 0,
  joining_rule varchar(24) NOT NULL,
  leaving_rule varchar(24) NOT NULL,
  evidence_required boolean NOT NULL DEFAULT false,
  carryover_limit erp.quantity,
  carryover_expiry_months smallint CHECK (carryover_expiry_months BETWEEN 1 AND 36),
  cash_out_allowed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, leave_type_id) REFERENCES erp.leave_types(tenant_id, id) ON DELETE RESTRICT,
  CHECK (ends_before IS NULL OR ends_before > starts_on),
  CHECK (joining_rule IN ('none', 'full', 'pro_rata')),
  CHECK (leaving_rule IN ('none', 'full', 'pro_rata')),
  EXCLUDE USING gist (tenant_id WITH =, leave_type_id WITH =, daterange(starts_on, ends_before, '[)') WITH &&)
);

CREATE TABLE erp.leave_accounts (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  leave_type_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, employee_id, leave_type_id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, leave_type_id) REFERENCES erp.leave_types(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.leave_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  leave_type_id uuid NOT NULL,
  case_id uuid NOT NULL,
  request_number erp.code NOT NULL,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  reason varchar(200) NOT NULL CHECK (length(btrim(reason)) > 0),
  status varchar(20) NOT NULL DEFAULT 'pending_manager',
  submitted_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id, leave_type_id) REFERENCES erp.leave_accounts(tenant_id, employee_id, leave_type_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, case_id) REFERENCES erp.workflow_cases(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, request_number),
  UNIQUE (tenant_id, case_id),
  UNIQUE (tenant_id, id, employee_id, leave_type_id),
  UNIQUE (tenant_id, id, employee_id),
  CHECK (ends_on >= starts_on),
  CHECK (status IN ('pending_manager', 'pending_hr', 'approved', 'rejected', 'cancelled'))
);

CREATE TABLE erp.leave_request_days (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL,
  leave_on date NOT NULL,
  day_fraction erp.ratio NOT NULL CHECK (day_fraction > 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, request_id, leave_on),
  FOREIGN KEY (tenant_id, request_id) REFERENCES erp.leave_requests(tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE erp.leave_attachments (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL,
  file_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, request_id, file_id),
  FOREIGN KEY (tenant_id, request_id) REFERENCES erp.leave_requests(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, file_id) REFERENCES erp.files(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.leave_ledger (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  leave_type_id uuid NOT NULL,
  request_id uuid,
  reverses_id uuid,
  posting_key erp.code NOT NULL,
  effective_on date NOT NULL,
  kind varchar(16) NOT NULL,
  days numeric(12,4) NOT NULL CHECK (days <> 0 AND days <> 'NaN'::numeric),
  note varchar(500),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id, leave_type_id) REFERENCES erp.leave_accounts(tenant_id, employee_id, leave_type_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, request_id, employee_id, leave_type_id) REFERENCES erp.leave_requests(tenant_id, id, employee_id, leave_type_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, reverses_id, employee_id, leave_type_id) REFERENCES erp.leave_ledger(tenant_id, id, employee_id, leave_type_id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, posting_key),
  UNIQUE (tenant_id, id, employee_id, leave_type_id),
  UNIQUE (tenant_id, reverses_id),
  CHECK (kind IN ('accrual', 'carryover', 'adjustment', 'taken', 'expired', 'cash_out', 'reversal')),
  CHECK ((kind = 'reversal') = (reverses_id IS NOT NULL)),
  CHECK (kind <> 'taken' OR request_id IS NOT NULL),
  CHECK (kind NOT IN ('accrual','carryover') OR days > 0),
  CHECK (kind NOT IN ('taken','expired','cash_out') OR days < 0)
);


COMMIT;

