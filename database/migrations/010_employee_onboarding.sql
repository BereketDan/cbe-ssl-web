BEGIN;

CREATE FUNCTION erp.employee_onboarding(tenant uuid, subject_id text, submission jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog SET erp.tenant_id TO '' SET erp.actor_id TO ''
AS $$
DECLARE
  actor uuid;
  employee uuid;
  subsidiary uuid;
  branch uuid;
  position uuid;
  grade uuid;
  start_date date;
  contract_end date;
  employment text;
BEGIN
  PERFORM set_config('erp.tenant_id', tenant::text, true);
  SELECT id INTO actor FROM erp.principals
    WHERE provider = 'better-auth' AND subject = subject_id AND kind = 'user' AND deleted_at IS NULL;
  IF actor IS NULL OR NOT EXISTS (
    SELECT 1 FROM erp.memberships m
    JOIN erp.membership_roles mr ON (mr.tenant_id, mr.membership_id) = (m.tenant_id, m.id)
    JOIN erp.roles r ON (r.tenant_id, r.id) = (mr.tenant_id, mr.role_id)
    JOIN erp.role_permissions rp ON (rp.tenant_id, rp.role_id) = (r.tenant_id, r.id)
    JOIN erp.permissions p ON p.id = rp.permission_id
    WHERE m.tenant_id = tenant AND m.principal_id = actor AND m.status = 'active' AND m.deleted_at IS NULL
      AND r.deleted_at IS NULL AND mr.scope = 'entity' AND rp.access = 'granted' AND p.code = 'workforce.edit'
  ) THEN
    RAISE EXCEPTION 'Workforce access denied' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('erp.actor_id', actor::text, true);

  IF submission IS NULL THEN
    RETURN jsonb_build_object(
      'subsidiaries', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'label', e.name || ' (' || e.code || ')') ORDER BY e.name, e.code), '[]')
        FROM erp.org_units e WHERE e.tenant_id = tenant AND e.kind = 'entity' AND e.deleted_at IS NULL),
      'branches', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'parentId', b.parent_id, 'label', b.name || ' (' || b.code || ')') ORDER BY b.name, b.code), '[]')
        FROM erp.org_units b JOIN erp.org_units e ON (e.tenant_id, e.id) = (b.tenant_id, b.parent_id)
        WHERE b.tenant_id = tenant AND b.kind = 'branch' AND e.kind = 'entity' AND b.deleted_at IS NULL AND e.deleted_at IS NULL),
      'positions', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'label', p.title || ' (' || p.code || ')') ORDER BY p.title, p.code), '[]')
        FROM erp.positions p WHERE p.tenant_id = tenant AND p.deleted_at IS NULL),
      'grades', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'label', g.name || ' (' || g.code || ')') ORDER BY g.rank), '[]')
        FROM erp.grades g WHERE g.tenant_id = tenant AND g.deleted_at IS NULL)
    );
  END IF;

  IF jsonb_typeof(submission) <> 'object' THEN
    RAISE EXCEPTION 'Invalid onboarding input' USING ERRCODE = '22023';
  END IF;
  subsidiary := (submission->>'subsidiary')::uuid;
  branch := (submission->>'branch')::uuid;
  position := (submission->>'position')::uuid;
  grade := (submission->>'grade')::uuid;
  employment := submission->>'employmentType';
  IF coalesce(submission->>'startDate', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    OR (nullif(submission->>'contractEnd', '') IS NOT NULL AND submission->>'contractEnd' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
    OR coalesce(submission->>'staffId', '') !~ '^EMP-[0-9]{3,6}$'
    OR coalesce(submission->>'sex', '') NOT IN ('male', 'female', 'other', 'unspecified')
    OR coalesce(employment, '') NOT IN ('permanent', 'contract', 'probation', 'secondment')
    OR coalesce(submission->>'firstName', '') ~ '[[:cntrl:]]'
    OR coalesce(submission->>'middleName', '') ~ '[[:cntrl:]]'
    OR coalesce(submission->>'lastName', '') ~ '[[:cntrl:]]'
  THEN RAISE EXCEPTION 'Invalid onboarding input' USING ERRCODE = '22023'; END IF;
  start_date := (submission->>'startDate')::date;
  contract_end := nullif(submission->>'contractEnd', '')::date;
  IF (employment = 'contract') <> (contract_end IS NOT NULL) OR contract_end < start_date THEN
    RAISE EXCEPTION 'Invalid contract dates' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM erp.org_units e JOIN erp.org_units b ON (b.tenant_id, b.parent_id) = (e.tenant_id, e.id)
    WHERE e.tenant_id = tenant AND e.id = subsidiary AND b.id = branch
      AND e.kind = 'entity' AND b.kind = 'branch' AND e.deleted_at IS NULL AND b.deleted_at IS NULL
    FOR SHARE OF e, b;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid subsidiary and branch' USING ERRCODE = '22023'; END IF;
  PERFORM 1 FROM erp.positions p WHERE p.tenant_id = tenant AND p.id = position AND p.deleted_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid position' USING ERRCODE = '22023'; END IF;
  PERFORM 1 FROM erp.grades g WHERE g.tenant_id = tenant AND g.id = grade AND g.deleted_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid grade' USING ERRCODE = '22023'; END IF;

  INSERT INTO erp.employees (tenant_id, staff_number, first_name, middle_name, last_name, sex, work_email)
  VALUES (tenant, submission->>'staffId', btrim(submission->>'firstName'), nullif(btrim(submission->>'middleName'), ''),
    btrim(submission->>'lastName'), submission->>'sex', lower(btrim(submission->>'workEmail')))
  RETURNING id INTO employee;
  INSERT INTO erp.employee_assignments (tenant_id, employee_id, unit_id, position_id, grade_id, employment_type, starts_on, contract_ends_on)
  VALUES (tenant, employee, branch, position, grade, employment, start_date, contract_end);
  INSERT INTO erp.audit_events (tenant_id, module, action, object_type, object_id, summary)
  VALUES (tenant, 'workforce', 'employee.created', 'employee', employee, 'Employee created with initial assignment');
  RETURN jsonb_build_object('id', employee);
END;
$$;

REVOKE ALL ON FUNCTION erp.employee_onboarding(uuid, text, jsonb) FROM PUBLIC;
COMMIT;
