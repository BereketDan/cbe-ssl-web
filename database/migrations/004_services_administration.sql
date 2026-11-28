-- Reports, notifications, support, user preferences, operational policies and audit events.
BEGIN;

CREATE TABLE erp.report_measures (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  subject varchar(16) NOT NULL,
  code erp.code NOT NULL UNIQUE,
  name varchar(120) NOT NULL,
  unit varchar(12) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  CHECK (subject IN ('workforce', 'leave', 'payroll')),
  CHECK (unit IN ('count', 'days', 'money', 'ratio'))
);

CREATE TABLE erp.reports (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  owner_id uuid,
  unit_id uuid,
  name varchar(160) NOT NULL,
  description varchar(700),
  kind varchar(14) NOT NULL,
  subject varchar(16) NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, owner_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  CHECK (kind IN ('library', 'custom')),
  CHECK (subject IN ('workforce', 'leave', 'payroll')),
  CHECK (kind <> 'custom' OR owner_id IS NOT NULL)
);

CREATE TABLE erp.report_versions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  report_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  group_by varchar(20) NOT NULL,
  sort_direction varchar(4) NOT NULL DEFAULT 'desc',
  default_period varchar(16) NOT NULL DEFAULT 'month',
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, report_id) REFERENCES erp.reports(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, report_id, version),
  CHECK (group_by IN ('department', 'branch', 'employment_type')),
  CHECK (sort_direction IN ('asc', 'desc')),
  CHECK (default_period IN ('month', 'quarter', 'year_to_date'))
);

CREATE TABLE erp.report_version_measures (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  report_version_id uuid NOT NULL,
  measure_id uuid NOT NULL REFERENCES erp.report_measures(id) ON DELETE RESTRICT,
  position smallint NOT NULL CHECK (position > 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, report_version_id, measure_id),
  FOREIGN KEY (tenant_id, report_version_id) REFERENCES erp.report_versions(tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, report_version_id, position)
);

CREATE TABLE erp.report_schedules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  report_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  name varchar(160) NOT NULL,
  frequency varchar(12) NOT NULL,
  timezone varchar(64) NOT NULL CHECK (erp.is_timezone(timezone)),
  local_run_minute smallint NOT NULL CHECK (local_run_minute BETWEEN 0 AND 1439),
  format varchar(12) NOT NULL,
  status varchar(12) NOT NULL DEFAULT 'active',
  next_run_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, report_id) REFERENCES erp.reports(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, owner_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  CHECK (frequency IN ('daily', 'weekly', 'monthly', 'quarterly')),
  CHECK (format IN ('pdf', 'excel_xml', 'csv')),
  CHECK (status IN ('active', 'paused')),
  CHECK (status <> 'active' OR next_run_at IS NOT NULL)
);

CREATE TABLE erp.report_schedule_members (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  schedule_id uuid NOT NULL,
  membership_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, schedule_id, membership_id),
  FOREIGN KEY (tenant_id, schedule_id) REFERENCES erp.report_schedules(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.report_schedule_addresses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  schedule_id uuid NOT NULL,
  email erp.email NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, schedule_id, email),
  FOREIGN KEY (tenant_id, schedule_id) REFERENCES erp.report_schedules(tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE erp.report_exports (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  report_version_id uuid NOT NULL,
  schedule_id uuid,
  requested_by uuid NOT NULL,
  unit_id uuid,
  file_id uuid,
  retry_of_id uuid,
  starts_on date NOT NULL,
  ends_before date NOT NULL,
  row_count integer CHECK (row_count >= 0),
  format varchar(12) NOT NULL,
  status varchar(12) NOT NULL DEFAULT 'queued',
  finished_at timestamptz,
  failure varchar(500),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, report_version_id) REFERENCES erp.report_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, schedule_id) REFERENCES erp.report_schedules(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, requested_by) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, file_id) REFERENCES erp.files(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, retry_of_id) REFERENCES erp.report_exports(tenant_id, id) ON DELETE RESTRICT,
  CHECK (retry_of_id IS DISTINCT FROM id),
  CHECK (ends_before > starts_on),
  CHECK (format IN ('pdf', 'excel_xml', 'csv')),
  CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  CHECK ((status = 'completed') = (file_id IS NOT NULL AND row_count IS NOT NULL)),
  CHECK ((status IN ('completed','failed')) = (finished_at IS NOT NULL)),
  CHECK (status <> 'failed' OR length(btrim(coalesce(failure, ''))) > 0)
);

CREATE TABLE erp.report_deliveries (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  export_id uuid NOT NULL,
  recipient_email erp.email NOT NULL,
  status varchar(12) NOT NULL DEFAULT 'queued',
  sent_at timestamptz,
  failure varchar(500),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, export_id, recipient_email),
  FOREIGN KEY (tenant_id, export_id) REFERENCES erp.report_exports(tenant_id, id) ON DELETE RESTRICT,
  CHECK (status IN ('queued', 'sent', 'failed')),
  CHECK ((status = 'sent') = (sent_at IS NOT NULL)),
  CHECK (status <> 'failed' OR length(btrim(coalesce(failure, ''))) > 0)
);

CREATE TABLE erp.support_topics (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(100) NOT NULL,
  assigned_unit_id uuid,
  description varchar(500),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, assigned_unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, code)
);

CREATE TABLE erp.support_articles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  topic_id uuid NOT NULL,
  slug erp.code NOT NULL,
  title varchar(160) NOT NULL,
  summary varchar(500) NOT NULL,
  destination varchar(512) CHECK (destination ~ '^/[^/]' AND strpos(destination, chr(92)) = 0),
  published_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, topic_id) REFERENCES erp.support_topics(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, slug)
);

CREATE TABLE erp.support_article_steps (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  article_id uuid NOT NULL,
  position smallint NOT NULL CHECK (position > 0),
  instruction varchar(1000) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, article_id, position),
  FOREIGN KEY (tenant_id, article_id) REFERENCES erp.support_articles(tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE erp.support_article_votes (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  article_id uuid NOT NULL,
  membership_id uuid NOT NULL,
  helpful boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, article_id, membership_id),
  FOREIGN KEY (tenant_id, article_id) REFERENCES erp.support_articles(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.support_contacts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  topic_id uuid NOT NULL,
  label varchar(100) NOT NULL,
  email erp.email,
  phone varchar(17) CHECK (phone ~ '^\+?[0-9]{8,16}$'),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, topic_id) REFERENCES erp.support_topics(tenant_id, id) ON DELETE RESTRICT,
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE TABLE erp.monitored_services (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  code erp.code NOT NULL,
  name varchar(140) NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE erp.service_status_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  service_id uuid NOT NULL,
  state varchar(16) NOT NULL,
  note varchar(500),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, service_id) REFERENCES erp.monitored_services(tenant_id, id) ON DELETE RESTRICT,
  CHECK (state IN ('operational', 'degraded', 'maintenance', 'outage')),
  CHECK (ends_at IS NULL OR ends_at > starts_at),
  EXCLUDE USING gist (tenant_id WITH =, service_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
);

CREATE TABLE erp.support_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  topic_id uuid NOT NULL,
  requester_id uuid NOT NULL,
  assignee_id uuid,
  assigned_unit_id uuid,
  request_number erp.code NOT NULL,
  subject varchar(180) NOT NULL CHECK (length(btrim(subject)) > 0),
  priority varchar(12) NOT NULL DEFAULT 'normal',
  status varchar(16) NOT NULL DEFAULT 'open',
  closed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, topic_id) REFERENCES erp.support_topics(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, requester_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, assignee_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, assigned_unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, request_number),
  CHECK (priority IN ('low', 'normal', 'high')),
  CHECK (status IN ('open', 'in_progress', 'awaiting_user', 'resolved', 'closed')),
  CHECK ((status = 'closed') = (closed_at IS NOT NULL))
);

CREATE TABLE erp.support_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL,
  author_id uuid NOT NULL,
  body varchar(10000) NOT NULL CHECK (length(btrim(body)) > 0),
  sender_kind varchar(12) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, request_id) REFERENCES erp.support_requests(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, author_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  CHECK (sender_kind IN ('requester', 'staff'))
);

CREATE TABLE erp.support_attachments (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  message_id uuid NOT NULL,
  file_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, message_id, file_id),
  FOREIGN KEY (tenant_id, message_id) REFERENCES erp.support_messages(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, file_id) REFERENCES erp.files(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.support_status_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL,
  from_status varchar(16),
  to_status varchar(16) NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  note varchar(500),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, request_id) REFERENCES erp.support_requests(tenant_id, id) ON DELETE RESTRICT,
  CHECK (from_status IN ('open', 'in_progress', 'awaiting_user', 'resolved', 'closed')),
  CHECK (to_status IN ('open', 'in_progress', 'awaiting_user', 'resolved', 'closed')),
  CHECK (from_status IS DISTINCT FROM to_status)
);

CREATE TABLE erp.notification_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code erp.code NOT NULL UNIQUE,
  category varchar(20) NOT NULL,
  name varchar(100) NOT NULL,
  in_app_required boolean NOT NULL DEFAULT false,
  email_required boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  CHECK (category IN ('leave', 'payroll', 'employees', 'reports', 'approvals', 'security_system', 'support'))
);

CREATE TABLE erp.notification_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES erp.notification_events(id) ON DELETE RESTRICT,
  channel varchar(12) NOT NULL,
  language varchar(12) NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  subject varchar(180) NOT NULL,
  body varchar(10000) NOT NULL,
  published_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, event_id, channel, language, version),
  CHECK (channel IN ('in_app', 'email'))
);

CREATE TABLE erp.notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES erp.notification_events(id) ON DELETE RESTRICT,
  title varchar(180) NOT NULL,
  body varchar(3000) NOT NULL,
  priority varchar(12) NOT NULL DEFAULT 'normal',
  action_label varchar(80),
  employee_id uuid,
  leave_request_id uuid,
  payroll_version_id uuid,
  report_export_id uuid,
  workflow_case_id uuid,
  support_request_id uuid,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES erp.employees(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, leave_request_id) REFERENCES erp.leave_requests(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, payroll_version_id) REFERENCES erp.payroll_run_versions(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, report_export_id) REFERENCES erp.report_exports(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, workflow_case_id) REFERENCES erp.workflow_cases(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, support_request_id) REFERENCES erp.support_requests(tenant_id, id) ON DELETE RESTRICT,
  CHECK (priority IN ('normal', 'high', 'critical')),
  CHECK (num_nonnulls(employee_id, leave_request_id, payroll_version_id, report_export_id, workflow_case_id, support_request_id) <= 1),
  CHECK (action_label IS NULL OR num_nonnulls(employee_id, leave_request_id, payroll_version_id, report_export_id, workflow_case_id, support_request_id) = 1)
);

CREATE TABLE erp.notification_recipients (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  notification_id uuid NOT NULL,
  membership_id uuid NOT NULL,
  received_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  read_at timestamptz,
  archived_at timestamptz,
  action_done_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, notification_id, membership_id),
  FOREIGN KEY (tenant_id, notification_id) REFERENCES erp.notifications(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  CHECK (read_at IS NULL OR read_at >= received_at),
  CHECK (archived_at IS NULL OR archived_at >= received_at),
  CHECK (action_done_at IS NULL OR action_done_at >= received_at)
);

CREATE TABLE erp.notification_deliveries (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  notification_id uuid NOT NULL,
  membership_id uuid NOT NULL,
  template_id uuid,
  attempt smallint NOT NULL CHECK (attempt > 0),
  state varchar(12) NOT NULL DEFAULT 'queued',
  sent_at timestamptz,
  failure varchar(500),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, notification_id, membership_id) REFERENCES erp.notification_recipients(tenant_id, notification_id, membership_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, template_id) REFERENCES erp.notification_templates(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, notification_id, membership_id, attempt),
  CHECK (state IN ('queued', 'sent', 'failed')),
  CHECK ((state = 'sent') = (sent_at IS NOT NULL)),
  CHECK (state <> 'failed' OR length(btrim(coalesce(failure, ''))) > 0)
);

CREATE TABLE erp.user_preferences (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  membership_id uuid NOT NULL,
  language varchar(12) NOT NULL DEFAULT 'en' CHECK (language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$'),
  density varchar(14) NOT NULL DEFAULT 'standard',
  text_size varchar(10) NOT NULL DEFAULT 'standard',
  reduce_motion boolean NOT NULL DEFAULT false,
  date_format varchar(12) NOT NULL DEFAULT 'dmy',
  clock_hours smallint NOT NULL DEFAULT 24 CHECK (clock_hours IN (12,24)),
  rows_per_page smallint NOT NULL DEFAULT 10 CHECK (rows_per_page BETWEEN 5 AND 100),
  settings_start erp.code NOT NULL DEFAULT 'overview',
  email_cadence varchar(12) NOT NULL DEFAULT 'immediate',
  timezone varchar(64) CHECK (erp.is_timezone(timezone)),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, membership_id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE CASCADE,
  CHECK (density IN ('compact', 'standard', 'comfortable')),
  CHECK (text_size IN ('standard', 'large')),
  CHECK (date_format IN ('dmy', 'mdy', 'iso')),
  CHECK (email_cadence IN ('immediate', 'daily', 'weekly', 'off'))
);

CREATE TABLE erp.notification_preferences (
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  membership_id uuid NOT NULL,
  event_id uuid NOT NULL REFERENCES erp.notification_events(id) ON DELETE RESTRICT,
  in_app_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, membership_id, event_id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE erp.security_policies (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  owner_unit_id uuid NOT NULL,
  effective_at timestamptz NOT NULL,
  retired_at timestamptz,
  mfa_required boolean NOT NULL DEFAULT true,
  idle_timeout_minutes smallint NOT NULL CHECK (idle_timeout_minutes BETWEEN 1 AND 1440),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, owner_unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  CHECK (retired_at IS NULL OR retired_at > effective_at),
  EXCLUDE USING gist (tenant_id WITH =, tstzrange(effective_at, retired_at, '[)') WITH &&)
);

CREATE TABLE erp.identity_devices (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  membership_id uuid NOT NULL,
  provider_session_ref varchar(255) NOT NULL,
  device_label varchar(160),
  user_agent varchar(512),
  remote_ip inet,
  signed_in_at timestamptz NOT NULL,
  last_seen_at timestamptz,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, membership_id, provider_session_ref),
  CHECK (expires_at > signed_in_at),
  CHECK (last_seen_at IS NULL OR last_seen_at >= signed_in_at),
  CHECK (revoked_at IS NULL OR revoked_at >= signed_in_at)
);

CREATE TABLE erp.identity_factors (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  membership_id uuid NOT NULL,
  provider_factor_ref varchar(255) NOT NULL,
  kind varchar(16) NOT NULL,
  label varchar(100) NOT NULL,
  verified_at timestamptz,
  is_primary boolean NOT NULL DEFAULT false,
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, membership_id, provider_factor_ref),
  CHECK (kind IN ('authenticator', 'sms', 'security_key')),
  CHECK (NOT is_primary OR (verified_at IS NOT NULL AND removed_at IS NULL))
);

CREATE UNIQUE INDEX identity_factors_one_primary ON erp.identity_factors(tenant_id, membership_id) WHERE is_primary;
CREATE TABLE erp.identity_recovery_sets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  membership_id uuid NOT NULL,
  provider_set_ref varchar(255) NOT NULL,
  issued_at timestamptz NOT NULL,
  revoked_at timestamptz,
  issued_count smallint NOT NULL CHECK (issued_count > 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, membership_id, provider_set_ref),
  CHECK (revoked_at IS NULL OR revoked_at >= issued_at)
);

CREATE UNIQUE INDEX identity_recovery_sets_one_active ON erp.identity_recovery_sets(tenant_id, membership_id) WHERE revoked_at IS NULL;

CREATE TABLE erp.security_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  membership_id uuid,
  event_type erp.code NOT NULL,
  outcome varchar(14) NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  remote_ip inet,
  user_agent varchar(512),
  details varchar(700),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  CHECK (outcome IN ('success', 'failure', 'blocked'))
);

CREATE TABLE erp.backup_policies (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  owner_unit_id uuid NOT NULL,
  effective_at timestamptz NOT NULL,
  retired_at timestamptz,
  timezone varchar(64) NOT NULL CHECK (erp.is_timezone(timezone)),
  local_run_minute smallint NOT NULL CHECK (local_run_minute BETWEEN 0 AND 1439),
  retention_days integer NOT NULL CHECK (retention_days > 0),
  rpo_minutes integer NOT NULL CHECK (rpo_minutes > 0),
  rto_minutes integer NOT NULL CHECK (rto_minutes > 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, owner_unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  CHECK (retired_at IS NULL OR retired_at > effective_at),
  EXCLUDE USING gist (tenant_id WITH =, tstzrange(effective_at, retired_at, '[)') WITH &&)
);

CREATE TABLE erp.backup_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  policy_id uuid NOT NULL,
  kind varchar(16) NOT NULL,
  status varchar(12) NOT NULL,
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  artifact_reference varchar(512),
  detail varchar(900),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, policy_id) REFERENCES erp.backup_policies(tenant_id, id) ON DELETE RESTRICT,
  CHECK (kind IN ('snapshot', 'incremental', 'restore_test')),
  CHECK (status IN ('running', 'success', 'failed')),
  CHECK ((status = 'running') = (finished_at IS NULL)),
  CHECK (finished_at IS NULL OR finished_at >= started_at),
  CHECK (status <> 'failed' OR length(btrim(coalesce(detail, ''))) > 0)
);

CREATE TABLE erp.admin_change_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  change_number erp.code NOT NULL,
  kind varchar(24) NOT NULL,
  effective_at timestamptz,
  applied_at timestamptz,
  summary varchar(500) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, case_id) REFERENCES erp.workflow_cases(tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, case_id),
  UNIQUE (tenant_id, change_number),
  CHECK (kind IN ('access', 'workflow', 'policy', 'organisation', 'template', 'security', 'backup'))
);

CREATE TABLE erp.access_change_grants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  change_id uuid NOT NULL,
  membership_id uuid NOT NULL,
  role_id uuid NOT NULL,
  unit_id uuid,
  action varchar(12) NOT NULL,
  scope varchar(16) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, change_id) REFERENCES erp.admin_change_requests(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, membership_id) REFERENCES erp.memberships(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, role_id) REFERENCES erp.roles(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, unit_id) REFERENCES erp.org_units(tenant_id, id) ON DELETE RESTRICT,
  CHECK (action IN ('grant', 'revoke')),
  CHECK (scope IN ('entity', 'branch', 'department', 'own_record')),
  CHECK ((scope IN ('branch','department')) = (unit_id IS NOT NULL))
);

CREATE TABLE erp.admin_change_diffs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  change_id uuid NOT NULL,
  position smallint NOT NULL CHECK (position > 0),
  field erp.code NOT NULL,
  before_value varchar(3000),
  after_value varchar(3000),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, change_id, position),
  FOREIGN KEY (tenant_id, change_id) REFERENCES erp.admin_change_requests(tenant_id, id) ON DELETE RESTRICT,
  CHECK (before_value IS DISTINCT FROM after_value)
);

CREATE TABLE erp.audit_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES erp.tenants(id) ON DELETE RESTRICT,
  module erp.code NOT NULL,
  action erp.code NOT NULL,
  object_type erp.code NOT NULL,
  object_id uuid,
  correlation_id uuid,
  remote_ip inet,
  occurred_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  summary varchar(800),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL DEFAULT erp.actor_id() REFERENCES erp.principals(id) ON DELETE RESTRICT,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id)
);


COMMIT;

