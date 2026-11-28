-- Business invariants, tenant security, audit triggers, indexes and derived reads.
BEGIN;

CREATE FUNCTION erp.stamp_audit() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  actor uuid := erp.actor_id();
  key_column text;
  previous_row jsonb;
  next_row jsonb;
BEGIN
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Set a trusted ERP audit actor for writes' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := actor;
    NEW.created_at := statement_timestamp();
  ELSE
    previous_row := to_jsonb(OLD);
    next_row := to_jsonb(NEW);
    FOREACH key_column IN ARRAY TG_ARGV LOOP
      IF next_row->key_column IS DISTINCT FROM previous_row->key_column THEN
        RAISE EXCEPTION 'Record identity is immutable' USING ERRCODE = '23514';
      END IF;
    END LOOP;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_by := actor;
  NEW.updated_at := statement_timestamp();
  RETURN NEW;
END;
$$;

CREATE FUNCTION erp.reject_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION '% is not allowed on %', TG_OP, TG_TABLE_NAME USING ERRCODE = '23514';
END;
$$;

-- Serialize changes to the same tenant's hierarchy so concurrent reparents cannot form a cycle.
CREATE FUNCTION erp.check_org_hierarchy() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  parent_kind varchar(16);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text, 22));
  IF NEW.parent_id IS NULL THEN
    IF NEW.kind <> 'entity' THEN
      RAISE EXCEPTION 'Only entity units can be roots' USING ERRCODE = '23514';
    END IF;
  ELSE
    SELECT kind INTO parent_kind FROM erp.org_units
      WHERE tenant_id = NEW.tenant_id AND id = NEW.parent_id AND deleted_at IS NULL;
    IF parent_kind IS NULL OR NOT (
      (NEW.kind = 'branch' AND parent_kind = 'entity')
      OR (NEW.kind = 'department' AND parent_kind IN ('entity','branch'))
      OR (NEW.kind = 'team' AND parent_kind IN ('department','team'))
    ) THEN
      RAISE EXCEPTION 'Invalid organisational parent' USING ERRCODE = '23514';
    END IF;
    IF EXISTS (
      WITH RECURSIVE parents(id) AS (
        SELECT NEW.parent_id
        UNION
        SELECT u.parent_id FROM erp.org_units u JOIN parents p ON u.id = p.id
        WHERE u.tenant_id = NEW.tenant_id AND u.parent_id IS NOT NULL
      ) SELECT 1 FROM parents WHERE id = NEW.id
    ) THEN
      RAISE EXCEPTION 'Organisational hierarchy cannot contain a cycle' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.kind <> OLD.kind THEN
    RAISE EXCEPTION 'Organisational unit kind is immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW.deleted_at IS NOT NULL AND EXISTS (
    SELECT 1 FROM erp.org_units
    WHERE tenant_id = NEW.tenant_id AND parent_id = NEW.id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'An organisational unit with active child units cannot be deleted' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER org_hierarchy BEFORE INSERT OR UPDATE OF parent_id, kind, deleted_at ON erp.org_units
FOR EACH ROW EXECUTE FUNCTION erp.check_org_hierarchy();

CREATE FUNCTION erp.check_workflow_decision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  workflow erp.workflow_cases%ROWTYPE;
  step erp.workflow_steps%ROWTYPE;
BEGIN
  SELECT * INTO workflow FROM erp.workflow_cases
    WHERE tenant_id = NEW.tenant_id AND id = NEW.case_id FOR UPDATE;
  SELECT * INTO step FROM erp.workflow_steps
    WHERE tenant_id = NEW.tenant_id AND id = NEW.step_id;
  IF workflow.state IS DISTINCT FROM 'pending' OR step.workflow_version_id <> workflow.workflow_version_id
    OR (step.action = 'submit' AND (NEW.decision <> 'submitted' OR NEW.decider_id <> workflow.initiator_id))
    OR (step.action <> 'submit' AND (NEW.decider_id = workflow.initiator_id OR NEW.decision = 'submitted'))
    OR (step.action = 'verify' AND NEW.decision = 'approved')
    OR (step.action <> 'verify' AND NEW.decision = 'verified') THEN
    RAISE EXCEPTION 'Invalid or non-independent workflow decision' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM erp.workflow_steps s
    WHERE s.tenant_id = NEW.tenant_id AND s.workflow_version_id = workflow.workflow_version_id
      AND s.step_number < step.step_number AND NOT EXISTS (
        SELECT 1 FROM erp.workflow_decisions d
        WHERE d.tenant_id = NEW.tenant_id AND d.case_id = NEW.case_id
          AND d.step_id = s.id AND d.decision IN ('submitted','approved','verified')
      )
  ) THEN
    RAISE EXCEPTION 'Previous workflow steps must be completed' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER workflow_independent_decision BEFORE INSERT ON erp.workflow_decisions
FOR EACH ROW EXECUTE FUNCTION erp.check_workflow_decision();

CREATE FUNCTION erp.check_workflow_case() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.state <> 'pending' THEN
      RAISE EXCEPTION 'A workflow must start pending' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF (NEW.workflow_version_id, NEW.initiator_id, NEW.opened_at)
     IS DISTINCT FROM (OLD.workflow_version_id, OLD.initiator_id, OLD.opened_at)
    OR (OLD.state <> 'pending' AND (NEW.state, NEW.closed_at) IS DISTINCT FROM (OLD.state, OLD.closed_at)) THEN
    RAISE EXCEPTION 'Workflow identity and completed decisions are immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW.state = 'approved' AND (
    NOT EXISTS (SELECT 1 FROM erp.workflow_steps WHERE tenant_id = NEW.tenant_id AND workflow_version_id = NEW.workflow_version_id)
    OR EXISTS (
      SELECT 1 FROM erp.workflow_steps s
      WHERE s.tenant_id = NEW.tenant_id AND s.workflow_version_id = NEW.workflow_version_id
        AND NOT EXISTS (
          SELECT 1 FROM erp.workflow_decisions d
          WHERE d.tenant_id = s.tenant_id AND d.step_id = s.id AND d.case_id = NEW.id
            AND d.decision IN ('submitted','approved','verified')
        )
    )
  ) THEN
    RAISE EXCEPTION 'All workflow steps must be completed before approval' USING ERRCODE = '23514';
  END IF;
  IF NEW.state IN ('rejected','returned') AND NOT EXISTS (
    SELECT 1 FROM erp.workflow_decisions WHERE tenant_id = NEW.tenant_id AND case_id = NEW.id
      AND decision = NEW.state
  ) THEN
    RAISE EXCEPTION 'A terminal workflow decision is required' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER workflow_case_state BEFORE INSERT OR UPDATE ON erp.workflow_cases
FOR EACH ROW EXECUTE FUNCTION erp.check_workflow_case();

CREATE FUNCTION erp.check_workflow_process() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.case_id IS NOT NULL AND NEW.case_id IS DISTINCT FROM OLD.case_id THEN
    RAISE EXCEPTION 'An assigned workflow case is immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW.case_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM erp.workflow_cases c
    JOIN erp.workflow_versions v ON (v.tenant_id, v.id) = (c.tenant_id, c.workflow_version_id)
    JOIN erp.workflow_templates t ON (t.tenant_id, t.id) = (v.tenant_id, v.template_id)
    WHERE c.tenant_id = NEW.tenant_id AND c.id = NEW.case_id AND t.process = TG_ARGV[0]
  ) THEN
    RAISE EXCEPTION 'Workflow case is for a different process' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER onboarding_process BEFORE INSERT OR UPDATE OF case_id ON erp.employee_onboarding
FOR EACH ROW EXECUTE FUNCTION erp.check_workflow_process('onboarding');
CREATE TRIGGER leave_process BEFORE INSERT OR UPDATE OF case_id ON erp.leave_requests
FOR EACH ROW EXECUTE FUNCTION erp.check_workflow_process('leave');
CREATE TRIGGER payroll_process BEFORE INSERT OR UPDATE OF case_id ON erp.payroll_run_versions
FOR EACH ROW EXECUTE FUNCTION erp.check_workflow_process('payroll');
CREATE TRIGGER profile_process BEFORE INSERT OR UPDATE OF case_id ON erp.profile_change_requests
FOR EACH ROW EXECUTE FUNCTION erp.check_workflow_process('profile');
CREATE TRIGGER administration_process BEFORE INSERT OR UPDATE OF case_id ON erp.admin_change_requests
FOR EACH ROW EXECUTE FUNCTION erp.check_workflow_process('administration');

CREATE TRIGGER workflow_process_immutable BEFORE UPDATE OF process ON erp.workflow_templates
FOR EACH ROW WHEN (OLD.process IS DISTINCT FROM NEW.process) EXECUTE FUNCTION erp.reject_mutation();

CREATE FUNCTION erp.check_workflow_step_edit() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  scope_id uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.tenant_id ELSE NEW.tenant_id END;
  target_version uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.workflow_version_id ELSE NEW.workflow_version_id END;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.workflow_version_id <> OLD.workflow_version_id THEN
    RAISE EXCEPTION 'A workflow step cannot move between versions' USING ERRCODE = '23514';
  END IF;
  PERFORM 1 FROM erp.workflow_versions WHERE tenant_id = scope_id AND id = target_version FOR UPDATE;
  IF EXISTS (SELECT 1 FROM erp.workflow_cases WHERE tenant_id = scope_id AND workflow_version_id = target_version) THEN
    RAISE EXCEPTION 'Open a new workflow version to change steps after use' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER workflow_steps_after_use BEFORE INSERT OR UPDATE OR DELETE ON erp.workflow_steps
FOR EACH ROW EXECUTE FUNCTION erp.check_workflow_step_edit();

CREATE FUNCTION erp.check_leave_day() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  request erp.leave_requests%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT * INTO request FROM erp.leave_requests
    WHERE tenant_id = OLD.tenant_id AND id = OLD.request_id FOR UPDATE;
  ELSE
    SELECT * INTO request FROM erp.leave_requests
    WHERE tenant_id = NEW.tenant_id AND id = NEW.request_id FOR UPDATE;
  END IF;
  IF request.status IN ('approved','cancelled','rejected') THEN
    RAISE EXCEPTION 'Leave days are immutable after a final decision' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF request.id IS NULL OR NEW.leave_on NOT BETWEEN request.starts_on AND request.ends_on OR request.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Leave day is outside the active request' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER leave_day_range BEFORE INSERT OR UPDATE OR DELETE ON erp.leave_request_days
FOR EACH ROW EXECUTE FUNCTION erp.check_leave_day();

CREATE FUNCTION erp.check_leave_request() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.employee_id, NEW.leave_type_id) IS DISTINCT FROM (OLD.employee_id, OLD.leave_type_id) THEN
    RAISE EXCEPTION 'A leave request account is immutable' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('approved','cancelled','rejected') AND (
    (NEW.starts_on, NEW.ends_on) IS DISTINCT FROM (OLD.starts_on, OLD.ends_on)
    OR (NEW.status <> OLD.status AND NOT (OLD.status = 'approved' AND NEW.status = 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'A final leave decision cannot be reopened or rescheduled' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND EXISTS (
    SELECT 1 FROM erp.leave_request_days
    WHERE tenant_id = NEW.tenant_id AND request_id = NEW.id
      AND leave_on NOT BETWEEN NEW.starts_on AND NEW.ends_on
  ) THEN
    RAISE EXCEPTION 'A leave request cannot exclude its existing days' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = 'approved' THEN
    IF NOT EXISTS (SELECT 1 FROM erp.leave_request_days WHERE tenant_id = NEW.tenant_id AND request_id = NEW.id) THEN
      RAISE EXCEPTION 'Approved leave requires at least one day' USING ERRCODE = '23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM erp.workflow_cases
      WHERE tenant_id = NEW.tenant_id AND id = NEW.case_id AND state = 'approved'
    ) THEN
      RAISE EXCEPTION 'Approved leave requires an approved workflow' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER leave_request_consistency BEFORE INSERT OR UPDATE OF starts_on, ends_on, status, case_id, employee_id, leave_type_id
ON erp.leave_requests FOR EACH ROW EXECUTE FUNCTION erp.check_leave_request();

ALTER TABLE erp.leave_requests ADD CONSTRAINT no_overlapping_approved_leave
EXCLUDE USING gist (tenant_id WITH =, employee_id WITH =, daterange(starts_on, ends_on, '[]') WITH &&)
WHERE (status = 'approved' AND deleted_at IS NULL);

CREATE FUNCTION erp.check_leave_reversal() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.kind = 'reversal' AND NOT EXISTS (
    SELECT 1 FROM erp.leave_ledger
    WHERE tenant_id = NEW.tenant_id AND id = NEW.reverses_id
      AND kind <> 'reversal' AND days = -NEW.days AND effective_on <= NEW.effective_on
  ) THEN
    RAISE EXCEPTION 'A reversal must offset an earlier original posting' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER leave_reversal_consistency BEFORE INSERT ON erp.leave_ledger
FOR EACH ROW EXECUTE FUNCTION erp.check_leave_reversal();

CREATE FUNCTION erp.check_payroll_input() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  input_source varchar(20);
BEGIN
  SELECT source INTO input_source FROM erp.payroll_input_types
    WHERE tenant_id = NEW.tenant_id AND id = NEW.input_type_id;
  IF (NEW.leave_request_id IS NOT NULL) <> (input_source = 'unpaid_leave')
    OR (NEW.overtime_schedule_id IS NOT NULL AND input_source <> 'overtime')
    OR (NEW.status IN ('awaiting_import','imported') AND input_source <> 'unpaid_leave') THEN
    RAISE EXCEPTION 'Payroll input does not match its source' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = 'imported' AND NOT EXISTS (
    SELECT 1 FROM erp.leave_requests r
    JOIN erp.leave_types t ON (t.tenant_id, t.id) = (r.tenant_id, r.leave_type_id)
    WHERE r.tenant_id = NEW.tenant_id AND r.id = NEW.leave_request_id
      AND r.status = 'approved' AND r.deleted_at IS NULL AND NOT t.is_paid
  ) THEN
    RAISE EXCEPTION 'Imported payroll leave must be approved unpaid leave' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER payroll_input_consistency BEFORE INSERT OR UPDATE ON erp.payroll_inputs
FOR EACH ROW EXECUTE FUNCTION erp.check_payroll_input();

CREATE FUNCTION erp.check_payroll_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'A payroll version must start in draft' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.run_id <> OLD.run_id OR NEW.version <> OLD.version
    OR (OLD.status <> 'draft' AND (NEW.currency, NEW.case_id, NEW.calculated_at)
      IS DISTINCT FROM (OLD.currency, OLD.case_id, OLD.calculated_at)) THEN
    RAISE EXCEPTION 'Payroll version identity or submitted calculation is immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;
  IF NOT (
    (OLD.status = 'draft' AND NEW.status = 'in_review')
    OR (OLD.status = 'in_review' AND NEW.status IN ('verified','returned'))
    OR (OLD.status = 'verified' AND NEW.status IN ('approved','returned'))
    OR (OLD.status = 'approved' AND NEW.status = 'closed')
  ) THEN
    RAISE EXCEPTION 'Invalid payroll state transition' USING ERRCODE = '23514';
  END IF;
  IF NEW.status IN ('in_review','verified','approved') AND EXISTS (
    SELECT 1 FROM erp.payroll_exceptions
    WHERE tenant_id = NEW.tenant_id AND version_id = NEW.id AND blocking AND resolved_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Resolve payroll blockers before advancing' USING ERRCODE = '23514';
  END IF;
  IF NEW.status IN ('verified','approved') AND (
    NOT EXISTS (SELECT 1 FROM erp.payroll_checks WHERE tenant_id = NEW.tenant_id AND version_id = NEW.id)
    OR EXISTS (SELECT 1 FROM erp.payroll_checks WHERE tenant_id = NEW.tenant_id AND version_id = NEW.id AND checked_at IS NULL)
  ) THEN
    RAISE EXCEPTION 'Complete the payroll verification checklist' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = 'approved' AND NOT EXISTS (
    SELECT 1 FROM erp.workflow_cases
    WHERE tenant_id = NEW.tenant_id AND id = NEW.case_id AND state = 'approved'
  ) THEN
    RAISE EXCEPTION 'Payroll approvals require a completed workflow' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER payroll_state BEFORE INSERT OR UPDATE ON erp.payroll_run_versions
FOR EACH ROW EXECUTE FUNCTION erp.check_payroll_version();

CREATE FUNCTION erp.require_payroll_draft() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  row_data jsonb;
  tenant uuid;
  target_version_id uuid;
  version_status varchar(16);
BEGIN
  row_data := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  tenant := (row_data->>'tenant_id')::uuid;
  IF TG_OP = 'UPDATE' AND to_jsonb(OLD)->TG_ARGV[0] IS DISTINCT FROM row_data->TG_ARGV[0] THEN
    RAISE EXCEPTION 'A payroll fact cannot move between parents' USING ERRCODE = '23514';
  END IF;
  IF TG_ARGV[0] = 'run_employee_id' THEN
    SELECT version_id INTO target_version_id FROM erp.payroll_run_employees
      WHERE tenant_id = tenant AND id = (row_data->>'run_employee_id')::uuid;
  ELSE
    target_version_id := (row_data->>'version_id')::uuid;
  END IF;
  SELECT status INTO version_status FROM erp.payroll_run_versions
    WHERE tenant_id = tenant AND id = target_version_id FOR UPDATE;
  IF version_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION 'Payroll calculation facts are writable only in draft' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['payroll_run_employees','payroll_run_rates','payroll_run_tax_schedules','payroll_run_social_schedules'] LOOP
    EXECUTE format('CREATE TRIGGER payroll_draft BEFORE INSERT OR UPDATE OR DELETE ON erp.%I FOR EACH ROW EXECUTE FUNCTION erp.require_payroll_draft(%L)', name, 'version_id');
  END LOOP;
END;
$$;

CREATE TRIGGER payroll_draft BEFORE INSERT OR UPDATE OR DELETE ON erp.payroll_amounts
FOR EACH ROW EXECUTE FUNCTION erp.require_payroll_draft('run_employee_id');

CREATE FUNCTION erp.check_payroll_amount() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.input_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM erp.payroll_inputs i
    JOIN erp.payroll_input_types t ON (t.tenant_id, t.id) = (i.tenant_id, i.input_type_id)
    JOIN erp.payroll_run_employees e ON e.tenant_id = i.tenant_id AND e.employee_id = i.employee_id
    WHERE i.tenant_id = NEW.tenant_id AND i.id = NEW.input_id AND e.id = NEW.run_employee_id
      AND i.status IN ('approved','imported') AND i.deleted_at IS NULL AND t.component_id = NEW.component_id
  ) THEN
    RAISE EXCEPTION 'Payroll amount requires an eligible input for the same employee and component' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER payroll_amount_input BEFORE INSERT OR UPDATE ON erp.payroll_amounts
FOR EACH ROW EXECUTE FUNCTION erp.check_payroll_amount();

CREATE TRIGGER pay_component_classification BEFORE UPDATE OF kind, is_taxable, gl_code ON erp.pay_components
FOR EACH ROW WHEN ((OLD.kind, OLD.is_taxable, OLD.gl_code) IS DISTINCT FROM (NEW.kind, NEW.is_taxable, NEW.gl_code))
EXECUTE FUNCTION erp.reject_mutation();

CREATE FUNCTION erp.check_reviewed_fx_rate() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF OLD.status <> 'pending' AND (
    (NEW.policy_id, NEW.effective_on, NEW.rate, NEW.source_reference, NEW.evidence_id, NEW.maker_id,
     NEW.reviewer_id, NEW.reviewed_at, NEW.review_note) IS DISTINCT FROM
    (OLD.policy_id, OLD.effective_on, OLD.rate, OLD.source_reference, OLD.evidence_id, OLD.maker_id,
     OLD.reviewer_id, OLD.reviewed_at, OLD.review_note)
    OR (NEW.status <> OLD.status AND NOT (OLD.status = 'approved' AND NEW.status = 'superseded'))
  ) THEN
    RAISE EXCEPTION 'Reviewed exchange rates are immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER reviewed_fx_rate BEFORE UPDATE ON erp.fx_rates
FOR EACH ROW EXECUTE FUNCTION erp.check_reviewed_fx_rate();

CREATE FUNCTION erp.check_payroll_rule_edit() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  row_data jsonb := CASE WHEN TG_OP = 'INSERT' THEN to_jsonb(NEW) ELSE to_jsonb(OLD) END;
  scope_id uuid := (row_data->>'tenant_id')::uuid;
  rule_id uuid := coalesce((row_data->>'tax_schedule_id')::uuid, (row_data->>'id')::uuid);
  in_use boolean;
BEGIN
  IF TG_TABLE_NAME = 'tax_bands' THEN
    IF TG_OP = 'UPDATE' AND NEW.tax_schedule_id <> OLD.tax_schedule_id THEN
      RAISE EXCEPTION 'A tax band cannot move between schedules' USING ERRCODE = '23514';
    END IF;
    PERFORM 1 FROM erp.tax_schedules WHERE tenant_id = scope_id AND id = rule_id FOR UPDATE;
  END IF;
  IF TG_TABLE_NAME = 'social_schedules' THEN
    SELECT EXISTS (
      SELECT 1 FROM erp.payroll_run_social_schedules link
      JOIN erp.payroll_run_versions v ON (v.tenant_id, v.id) = (link.tenant_id, link.version_id)
      WHERE link.tenant_id = scope_id AND link.social_schedule_id = rule_id AND v.status <> 'draft'
    ) INTO in_use;
  ELSE
    SELECT EXISTS (
      SELECT 1 FROM erp.payroll_run_tax_schedules link
      JOIN erp.payroll_run_versions v ON (v.tenant_id, v.id) = (link.tenant_id, link.version_id)
      WHERE link.tenant_id = scope_id AND link.tax_schedule_id = rule_id AND v.status <> 'draft'
    ) INTO in_use;
  END IF;
  IF in_use THEN
    IF TG_OP <> 'UPDATE' OR TG_TABLE_NAME = 'tax_bands'
      OR (to_jsonb(NEW) - ARRAY['ends_before','updated_at','updated_by'])
        IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['ends_before','updated_at','updated_by']) THEN
      RAISE EXCEPTION 'Used payroll rules require a new effective version' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER payroll_tax_rule_after_use BEFORE UPDATE OR DELETE ON erp.tax_schedules
FOR EACH ROW EXECUTE FUNCTION erp.check_payroll_rule_edit();
CREATE TRIGGER payroll_tax_band_after_use BEFORE INSERT OR UPDATE OR DELETE ON erp.tax_bands
FOR EACH ROW EXECUTE FUNCTION erp.check_payroll_rule_edit();
CREATE TRIGGER payroll_social_rule_after_use BEFORE UPDATE OR DELETE ON erp.social_schedules
FOR EACH ROW EXECUTE FUNCTION erp.check_payroll_rule_edit();

CREATE FUNCTION erp.check_payroll_release() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  target_version_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'payslips' THEN
    SELECT version_id INTO target_version_id FROM erp.payroll_run_employees
      WHERE tenant_id = NEW.tenant_id AND id = NEW.run_employee_id;
  ELSE
    target_version_id := (to_jsonb(NEW)->>'version_id')::uuid;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM erp.payroll_run_versions
    WHERE tenant_id = NEW.tenant_id AND id = target_version_id AND status IN ('approved','closed')
      AND superseded_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Release requires a current approved payroll version' USING ERRCODE = '23514';
  END IF;
  IF TG_TABLE_NAME = 'payroll_payments' AND (to_jsonb(NEW)->>'bank_output_id') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM erp.payroll_outputs WHERE tenant_id = NEW.tenant_id AND version_id = target_version_id
      AND id = (to_jsonb(NEW)->>'bank_output_id')::uuid AND kind = 'bank_file' AND status = 'completed'
  ) THEN
    RAISE EXCEPTION 'Payment must reference a completed bank file for its payroll version' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY['payroll_outputs','payslips','payroll_payments','statutory_remittances'] LOOP
    EXECUTE format('CREATE TRIGGER payroll_release BEFORE INSERT ON erp.%I FOR EACH ROW EXECUTE FUNCTION erp.check_payroll_release()', target);
  END LOOP;
END;
$$;

CREATE FUNCTION erp.check_required_notifications() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM erp.notification_events e
    WHERE e.id = NEW.event_id
      AND ((e.in_app_required AND NOT NEW.in_app_enabled) OR (e.email_required AND NOT NEW.email_enabled))
  ) THEN
    RAISE EXCEPTION 'Required notification channels cannot be disabled' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER required_notification_channels BEFORE INSERT OR UPDATE ON erp.notification_preferences
FOR EACH ROW EXECUTE FUNCTION erp.check_required_notifications();

CREATE FUNCTION erp.check_report_links() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_TABLE_NAME = 'report_version_measures' THEN
    IF NOT EXISTS (
      SELECT 1 FROM erp.report_versions v
      JOIN erp.reports r ON (r.tenant_id, r.id) = (v.tenant_id, v.report_id)
      JOIN erp.report_measures m ON m.subject = r.subject
      WHERE v.tenant_id = NEW.tenant_id AND v.id = NEW.report_version_id AND m.id = NEW.measure_id
    ) THEN
      RAISE EXCEPTION 'Report measure belongs to a different subject' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.schedule_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM erp.report_versions v
    JOIN erp.report_schedules s ON (s.tenant_id, s.report_id) = (v.tenant_id, v.report_id)
    WHERE v.tenant_id = NEW.tenant_id AND v.id = NEW.report_version_id AND s.id = NEW.schedule_id
  ) THEN
    RAISE EXCEPTION 'Export schedule belongs to a different report' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER report_measure_subject BEFORE INSERT OR UPDATE ON erp.report_version_measures
FOR EACH ROW EXECUTE FUNCTION erp.check_report_links();
CREATE TRIGGER report_export_schedule BEFORE INSERT OR UPDATE OF report_version_id, schedule_id ON erp.report_exports
FOR EACH ROW EXECUTE FUNCTION erp.check_report_links();

-- Only the trusted service authenticates the principal and sets these transaction-local values.
-- Identity tables have simple context policies and no runtime grants by this migration.
CREATE FUNCTION erp.has_tenant_access() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
RETURN EXISTS (
  SELECT 1 FROM erp.memberships m
  JOIN erp.tenants t ON t.id = m.tenant_id
  JOIN erp.principals p ON p.id = m.principal_id
  WHERE m.tenant_id = erp.tenant_id() AND m.principal_id = erp.actor_id()
    AND m.status = 'active' AND m.deleted_at IS NULL AND t.deleted_at IS NULL AND p.deleted_at IS NULL
);

ALTER TABLE erp.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_context ON erp.tenants USING (id = (SELECT erp.tenant_id()))
  WITH CHECK (id = (SELECT erp.tenant_id()));

DO $$
DECLARE
  target record;
  identity_columns text;
BEGIN
  FOR target IN
    SELECT c.oid, c.relname,
      EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = c.oid AND attname = 'tenant_id' AND NOT attisdropped) AS tenant_scoped,
      EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = c.oid AND attname = 'deleted_at' AND NOT attisdropped) AS soft_delete
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'erp' AND c.relkind = 'r'
  LOOP
    SELECT string_agg(quote_literal(a.attname), ', ' ORDER BY k.position) INTO identity_columns
    FROM pg_constraint p CROSS JOIN LATERAL unnest(p.conkey) WITH ORDINALITY k(attnum, position)
    JOIN pg_attribute a ON a.attrelid = p.conrelid AND a.attnum = k.attnum
    WHERE p.conrelid = target.oid AND p.contype = 'p';
    IF target.tenant_scoped AND position('''tenant_id''' IN identity_columns) = 0 THEN
      identity_columns := identity_columns || ', ''tenant_id''';
    END IF;
    EXECUTE format('CREATE TRIGGER stamp_audit BEFORE INSERT OR UPDATE ON erp.%I FOR EACH ROW EXECUTE FUNCTION erp.stamp_audit(%s)', target.relname, identity_columns);
    IF target.soft_delete THEN
      EXECUTE format('CREATE TRIGGER enforce_soft_delete BEFORE DELETE ON erp.%I FOR EACH ROW EXECUTE FUNCTION erp.reject_mutation()', target.relname);
    END IF;
    IF target.tenant_scoped THEN
      EXECUTE format('ALTER TABLE erp.%I ENABLE ROW LEVEL SECURITY', target.relname);
      EXECUTE format('ALTER TABLE erp.%I FORCE ROW LEVEL SECURITY', target.relname);
      IF target.relname = 'memberships' THEN
        EXECUTE 'CREATE POLICY tenant_context ON erp.memberships USING (tenant_id = (SELECT erp.tenant_id())) WITH CHECK (tenant_id = (SELECT erp.tenant_id()))';
      ELSE
        EXECUTE format('CREATE POLICY tenant_context ON erp.%1$I USING (tenant_id = (SELECT erp.tenant_id()) AND (SELECT erp.has_tenant_access())) WITH CHECK (tenant_id = (SELECT erp.tenant_id()) AND (SELECT erp.has_tenant_access()))', target.relname);
      END IF;
    END IF;
  END LOOP;
  FOREACH target.relname IN ARRAY ARRAY['audit_events','security_events','workflow_decisions','employee_activity','leave_ledger','payroll_events','support_messages','support_status_events'] LOOP
    EXECUTE format('CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON erp.%I FOR EACH ROW EXECUTE FUNCTION erp.reject_mutation()', target.relname);
  END LOOP;
END;
$$;

-- List, queue and time-series access paths. No cached aggregates in the initial schema.
CREATE INDEX employees_directory ON erp.employees(tenant_id, last_name, first_name, id) WHERE deleted_at IS NULL;
CREATE INDEX leave_request_queue ON erp.leave_requests(tenant_id, status, submitted_at DESC, id) WHERE deleted_at IS NULL;
CREATE INDEX leave_account_dates ON erp.leave_ledger(tenant_id, employee_id, leave_type_id, effective_on, id);
CREATE INDEX workforce_attendance_dates ON erp.attendance_days(tenant_id, work_date, employee_id);
CREATE INDEX payroll_inputs_queue ON erp.payroll_inputs(tenant_id, status, effective_on, id) WHERE deleted_at IS NULL;
CREATE INDEX payroll_open_exceptions ON erp.payroll_exceptions(tenant_id, version_id, code) WHERE resolved_at IS NULL;
CREATE INDEX report_schedules_due ON erp.report_schedules(tenant_id, next_run_at, id) WHERE status = 'active' AND deleted_at IS NULL;
CREATE INDEX report_exports_recent ON erp.report_exports(tenant_id, created_at DESC, id);
CREATE INDEX support_requests_mine ON erp.support_requests(tenant_id, requester_id, updated_at DESC, id) WHERE deleted_at IS NULL;
CREATE INDEX support_conversation ON erp.support_messages(tenant_id, request_id, created_at, id);
CREATE INDEX notification_inbox ON erp.notification_recipients(tenant_id, membership_id, received_at DESC, notification_id) WHERE archived_at IS NULL;
CREATE INDEX notification_archive ON erp.notification_recipients(tenant_id, membership_id, archived_at DESC, notification_id) WHERE archived_at IS NOT NULL;
CREATE INDEX notification_unread ON erp.notification_recipients(tenant_id, membership_id, received_at DESC) WHERE read_at IS NULL AND archived_at IS NULL;
CREATE INDEX audit_event_time ON erp.audit_events(tenant_id, occurred_at DESC, id);
CREATE INDEX audit_object_history ON erp.audit_events(tenant_id, object_type, object_id, occurred_at DESC);
CREATE INDEX security_event_time ON erp.security_events(tenant_id, membership_id, occurred_at DESC, id);

-- PostgreSQL does not automatically index the referencing side of a foreign key.
-- Index business relationships when an existing non-partial btree lacks the FK prefix.
-- Audit actor columns use RESTRICT and are indexed separately only if purge workloads require it.
DO $$
DECLARE
  relationship record;
BEGIN
  FOR relationship IN
    SELECT c.oid, c.conrelid, c.conname,
      (SELECT string_agg(format('%I', a.attname), ', ' ORDER BY s.position)
       FROM unnest(c.conkey) WITH ORDINALITY s(attnum, position)
       JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = s.attnum) AS columns
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'erp' AND c.contype = 'f' AND c.conname !~ '_(created|updated)_by_fkey$'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_index i JOIN pg_class ix ON ix.oid = i.indexrelid
        JOIN pg_am am ON am.oid = ix.relam
        WHERE i.indrelid = c.conrelid AND i.indisvalid AND i.indpred IS NULL AND am.amname = 'btree'
          AND (SELECT array_agg(k.attnum ORDER BY k.position)
               FROM unnest(i.indkey) WITH ORDINALITY k(attnum, position)
               WHERE k.position <= cardinality(c.conkey)) = c.conkey
      )
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %s (%s)',
      'fk_' || substr(md5(relationship.conrelid::regclass::text || '.' || relationship.conname), 1, 20),
      relationship.conrelid::regclass, relationship.columns);
  END LOOP;
END;
$$;

CREATE VIEW erp.leave_posted_balances WITH (security_invoker = true) AS
SELECT a.tenant_id, a.employee_id, a.leave_type_id,
  coalesce(sum(l.days), 0) AS posted_days
FROM erp.leave_accounts a LEFT JOIN erp.leave_ledger l
  ON (l.tenant_id, l.employee_id, l.leave_type_id) = (a.tenant_id, a.employee_id, a.leave_type_id)
  AND l.effective_on <= (statement_timestamp() AT TIME ZONE
    (SELECT t.timezone FROM erp.tenants t WHERE t.id = a.tenant_id))::date
GROUP BY a.tenant_id, a.employee_id, a.leave_type_id;

CREATE VIEW erp.leave_availability WITH (security_invoker = true) AS
WITH reservations AS (
  SELECT r.tenant_id, r.employee_id, r.leave_type_id, sum(d.day_fraction) AS reserved_days
  FROM erp.leave_requests r
  JOIN erp.leave_request_days d ON (d.tenant_id, d.request_id) = (r.tenant_id, r.id)
  JOIN erp.tenants t ON t.id = r.tenant_id
  WHERE r.deleted_at IS NULL AND r.status IN ('pending_manager','pending_hr','approved')
    AND d.leave_on >= (statement_timestamp() AT TIME ZONE t.timezone)::date
    AND NOT EXISTS (
      SELECT 1 FROM erp.leave_ledger l
      WHERE l.tenant_id = r.tenant_id AND l.request_id = r.id AND l.effective_on = d.leave_on
        AND l.kind = 'taken' AND NOT EXISTS (
          SELECT 1 FROM erp.leave_ledger reversal WHERE reversal.tenant_id = l.tenant_id AND reversal.reverses_id = l.id
    ))
  GROUP BY r.tenant_id, r.employee_id, r.leave_type_id
)
SELECT b.*, coalesce(r.reserved_days, 0) AS reserved_days,
       b.posted_days - coalesce(r.reserved_days, 0) AS available_days
FROM erp.leave_posted_balances b LEFT JOIN reservations r USING (tenant_id, employee_id, leave_type_id);

CREATE VIEW erp.payroll_register_totals WITH (security_invoker = true) AS
SELECT e.tenant_id, e.version_id, e.employee_id,
  coalesce(sum(a.amount) FILTER (WHERE c.kind = 'earning'), 0) AS gross,
  coalesce(sum(a.amount) FILTER (WHERE c.kind IN ('deduction','employee_tax','employee_social')), 0) AS deductions,
  coalesce(sum(a.amount) FILTER (WHERE c.kind = 'earning'), 0)
    - coalesce(sum(a.amount) FILTER (WHERE c.kind IN ('deduction','employee_tax','employee_social')), 0) AS net,
  coalesce(sum(a.amount) FILTER (WHERE c.kind = 'employer_contribution'), 0) AS employer_contributions
FROM erp.payroll_run_employees e
LEFT JOIN erp.payroll_amounts a ON (a.tenant_id, a.run_employee_id) = (e.tenant_id, e.id)
LEFT JOIN erp.pay_components c ON (c.tenant_id, c.id) = (a.tenant_id, a.component_id)
GROUP BY e.tenant_id, e.version_id, e.employee_id;

REVOKE ALL ON ALL TABLES IN SCHEMA erp FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA erp FROM PUBLIC;


COMMIT;

