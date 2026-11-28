-- Tenancy, identity, organisation, role grants and controlled files.
BEGIN;

CREATE SCHEMA erp;
REVOKE ALL ON SCHEMA erp FROM PUBLIC;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;

CREATE FUNCTION erp.tenant_id() RETURNS uuid
LANGUAGE sql STABLE SET search_path = pg_catalog
RETURN NULLIF(current_setting('erp.tenant_id', true), '')::uuid;

CREATE FUNCTION erp.actor_id() RETURNS uuid
LANGUAGE sql STABLE SET search_path = pg_catalog
RETURN NULLIF(current_setting('erp.actor_id', true), '')::uuid;

CREATE DOMAIN erp.code AS varchar(48)
  CHECK (VALUE ~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]*$');
CREATE DOMAIN erp.email AS varchar(254)
  CHECK (VALUE = lower(VALUE) AND VALUE ~ '^[^[:space:]@,;]+@[^[:space:]@,;]+[.][^[:space:]@,;]+$');
CREATE DOMAIN erp.currency_code AS varchar(3)
  CHECK (VALUE ~ '^[A-Z]{3}$');
CREATE DOMAIN erp.money_amount AS numeric(20,4)
  CHECK (VALUE >= 0 AND VALUE <> 'NaN'::numeric);
CREATE DOMAIN erp.quantity AS numeric(12,4)
  CHECK (VALUE >= 0 AND VALUE <> 'NaN'::numeric);
CREATE DOMAIN erp.ratio AS numeric(10,8)
  CHECK (VALUE BETWEEN 0 AND 1);
CREATE DOMAIN erp.country_code AS varchar(2)
  CHECK (VALUE ~ '^[A-Z]{2}$');

-- Bootstrap the first service principal with its own UUID as its audit actor.
CREATE TABLE erp.principals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind varchar(10) NOT NULL CHECK (kind IN ('user', 'service')),
  provider erp.code NOT NULL,
  subject varchar(255) NOT NULL CHECK (length(btrim(subject)) > 0),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  UNIQUE (provider, subject)
);
SELECT set_config('erp.actor_id', gen_random_uuid()::text, true);
INSERT INTO erp.principals (id, kind, provider, subject)
VALUES (erp.actor_id(), 'service', 'erp', 'migration');

CREATE FUNCTION erp.is_timezone(value text) RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog
RETURN EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = value);

CREATE TABLE erp.currencies (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code erp.currency_code NOT NULL UNIQUE,
  name varchar(90) NOT NULL,
  minor_units smallint NOT NULL CHECK (minor_units BETWEEN 0 AND 4),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id)
);

INSERT INTO erp.currencies (code, name, minor_units) VALUES
  ('SSP', 'South Sudanese pound', 2),
  ('ETB', 'Ethiopian birr', 2),
  ('USD', 'US dollar', 2);
CREATE TABLE erp.tenants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code erp.code NOT NULL UNIQUE,
  name varchar(160) NOT NULL,
  country erp.country_code NOT NULL,
  currency erp.currency_code NOT NULL REFERENCES erp.currencies(code) ON DELETE RESTRICT,
  timezone varchar(64) NOT NULL CHECK (erp.is_timezone(timezone)),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id)
);

CREATE TABLE erp.memberships (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  principal_id uuid NOT NULL REFERENCES erp.principals(id) ON DELETE RESTRICT,
  work_email erp.email NOT NULL,
  display_name varchar(160) NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'active',
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, principal_id),
  CHECK (status IN ('invited', 'active', 'suspended'))
);

CREATE UNIQUE INDEX memberships_active_email ON erp.memberships (tenant_id, work_email) WHERE deleted_at IS NULL;
CREATE TABLE erp.org_units (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  parent_id uuid,
  code erp.code NOT NULL,
  name varchar(160) NOT NULL,
  kind varchar(16) NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, parent_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  CHECK (parent_id IS DISTINCT FROM id),
  CHECK (kind IN ('entity', 'branch', 'department', 'team'))
);

CREATE UNIQUE INDEX org_units_active_code ON erp.org_units (tenant_id, code) WHERE deleted_at IS NULL;
CREATE TABLE erp.grades (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(100) NOT NULL,
  rank smallint NOT NULL CHECK (rank > 0),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code),
  UNIQUE (tenant_id, rank)
);

CREATE TABLE erp.positions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  title varchar(160) NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE erp.roles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(100) NOT NULL,
  description varchar(500),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE erp.permissions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code erp.code NOT NULL UNIQUE,
  description varchar(250) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id)
);

CREATE TABLE erp.role_permissions (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  role_id uuid NOT NULL,
  permission_id uuid NOT NULL REFERENCES erp.permissions(id) ON DELETE RESTRICT,
  access varchar(12) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, role_id, permission_id),
  FOREIGN KEY (tenant_id, role_id) REFERENCES erp.roles(tenant_id, id) ON DELETE CASCADE,
  CHECK (access IN ('granted', 'scoped'))
);

CREATE TABLE erp.membership_roles (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  membership_id uuid NOT NULL,
  role_id uuid NOT NULL,
  scope varchar(16) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, membership_id, role_id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, role_id) REFERENCES erp.roles(tenant_id, id) ON DELETE RESTRICT,
  CHECK (scope IN ('entity', 'own_record'))
);

CREATE TABLE erp.membership_unit_roles (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  membership_id uuid NOT NULL,
  role_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, membership_id, role_id, unit_id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, role_id) REFERENCES erp.roles(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.files (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  object_key varchar(512) NOT NULL,
  original_name varchar(255) NOT NULL,
  content_type varchar(127) NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size > 0),
  sha256 bytea CHECK (octet_length(sha256) = 32),
  scan_status varchar(16) NOT NULL DEFAULT 'pending',
  scanned_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, object_key),
  CHECK (scan_status IN ('pending', 'clean', 'infected', 'failed')),
  CHECK ((scan_status = 'pending') = (scanned_at IS NULL))
);

CREATE TABLE erp.workflow_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(120) NOT NULL,
  process varchar(16) NOT NULL CHECK (process IN ('onboarding','leave','payroll','profile','administration')),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE erp.workflow_versions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  template_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  effective_at timestamptz NOT NULL,
  retired_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, template_id) REFERENCES erp.workflow_templates(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, template_id, version),
  CHECK (retired_at IS NULL OR retired_at > effective_at),
  EXCLUDE USING gist (tenant_id WITH =, template_id WITH =, tstzrange(effective_at, retired_at, '[)') WITH &&)
);

CREATE TABLE erp.workflow_steps (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  workflow_version_id uuid NOT NULL,
  step_number smallint NOT NULL CHECK (step_number > 0),
  role_id uuid NOT NULL,
  action varchar(14) NOT NULL,
  scope varchar(16) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, workflow_version_id) REFERENCES erp.workflow_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, role_id) REFERENCES erp.roles(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, workflow_version_id, step_number),
  CHECK (action IN ('submit', 'review', 'verify', 'approve')),
  CHECK (scope IN ('entity', 'branch', 'department', 'own_record'))
);

CREATE TABLE erp.workflow_cases (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  workflow_version_id uuid NOT NULL,
  initiator_id uuid NOT NULL,
  state varchar(16) NOT NULL DEFAULT 'pending',
  opened_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, workflow_version_id) REFERENCES erp.workflow_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, initiator_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  CHECK (state IN ('pending', 'approved', 'rejected', 'returned', 'cancelled')),
  CHECK ((state = 'pending') = (closed_at IS NULL)),
  CHECK (closed_at IS NULL OR closed_at >= opened_at)
);

CREATE TABLE erp.workflow_decisions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  step_id uuid NOT NULL,
  decider_id uuid NOT NULL,
  decision varchar(14) NOT NULL,
  note varchar(1000),
  decided_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, case_id) REFERENCES erp.workflow_cases(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, step_id) REFERENCES erp.workflow_steps(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, decider_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, case_id, step_id),
  CHECK (decision IN ('submitted', 'approved', 'verified', 'rejected', 'returned')),
  CHECK (decision NOT IN ('rejected','returned') OR length(btrim(coalesce(note, ''))) > 0)
);


COMMIT;

