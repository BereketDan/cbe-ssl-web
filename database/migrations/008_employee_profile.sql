BEGIN;

CREATE FUNCTION erp.employee_profile(tenant uuid, subject_id text, employee_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
SET erp.tenant_id TO ''
SET erp.actor_id TO ''
AS $$
DECLARE
  actor uuid;
  local_day date;
BEGIN
  IF tenant IS NULL OR employee_id IS NULL OR subject_id IS NULL OR length(subject_id) NOT BETWEEN 1 AND 255 THEN
    RAISE EXCEPTION 'Invalid employee profile parameters' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('erp.tenant_id', tenant::text, true);
  SELECT id INTO actor FROM erp.principals
    WHERE provider = 'better-auth' AND subject = subject_id AND kind = 'user' AND deleted_at IS NULL;
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Workforce access denied' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('erp.actor_id', actor::text, true);

  IF NOT EXISTS (
    SELECT 1 FROM erp.memberships m
    JOIN erp.membership_roles mr ON (mr.tenant_id, mr.membership_id) = (m.tenant_id, m.id)
    JOIN erp.roles r ON (r.tenant_id, r.id) = (mr.tenant_id, mr.role_id)
    JOIN erp.role_permissions rp ON (rp.tenant_id, rp.role_id) = (r.tenant_id, r.id)
    JOIN erp.permissions p ON p.id = rp.permission_id
    WHERE m.tenant_id = tenant AND m.principal_id = actor AND m.status = 'active' AND m.deleted_at IS NULL
      AND r.deleted_at IS NULL AND mr.scope = 'entity' AND rp.access = 'granted' AND p.code = 'workforce.read'
  ) THEN
    RAISE EXCEPTION 'Workforce access denied' USING ERRCODE = '42501';
  END IF;
  SELECT (statement_timestamp() AT TIME ZONE timezone)::date INTO local_day
    FROM erp.tenants WHERE id = tenant AND deleted_at IS NULL;
  IF local_day IS NULL THEN
    RAISE EXCEPTION 'Workforce access denied' USING ERRCODE = '42501';
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'id', e.id, 'staffNumber', e.staff_number,
      'name', concat_ws(' ', e.first_name, e.middle_name, e.last_name), 'status', e.status,
      'assignment', (
        SELECT jsonb_build_object(
          'department', u.name, 'position', p.title, 'grade', g.name,
          'employmentType', a.employment_type, 'startsOn', a.starts_on, 'endsBefore', a.ends_before,
          'contractEndsOn', a.contract_ends_on
        )
        FROM erp.employee_assignments a
        LEFT JOIN erp.org_units u ON (u.tenant_id, u.id) = (a.tenant_id, a.unit_id) AND u.deleted_at IS NULL
        LEFT JOIN erp.positions p ON (p.tenant_id, p.id) = (a.tenant_id, a.position_id) AND p.deleted_at IS NULL
        LEFT JOIN erp.grades g ON (g.tenant_id, g.id) = (a.tenant_id, a.grade_id) AND g.deleted_at IS NULL
        WHERE a.tenant_id = tenant AND a.employee_id = e.id AND a.is_primary AND a.deleted_at IS NULL
          AND a.starts_on <= local_day AND (a.ends_before IS NULL OR a.ends_before > local_day)
      )
    )
    FROM erp.employees e
    WHERE e.tenant_id = tenant AND e.id = $3 AND e.deleted_at IS NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION erp.employee_profile(uuid, text, uuid) FROM PUBLIC;
COMMIT;
