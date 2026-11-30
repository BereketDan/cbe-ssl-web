BEGIN;

CREATE FUNCTION erp.employee_directory(tenant uuid, subject_id text, search_text text, unit_name text, page_number integer)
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
  IF tenant IS NULL OR subject_id IS NULL OR length(subject_id) NOT BETWEEN 1 AND 255
    OR length(search_text) > 120 OR length(unit_name) > 160
    OR page_number IS NULL OR page_number NOT BETWEEN 1 AND 10000 THEN
    RAISE EXCEPTION 'Invalid directory parameters' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('erp.tenant_id', tenant::text, true);
  SELECT id INTO actor FROM erp.principals
    WHERE provider = 'better-auth' AND subject = subject_id AND kind = 'user' AND deleted_at IS NULL;
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Directory access denied' USING ERRCODE = '42501';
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
    RAISE EXCEPTION 'Directory access denied' USING ERRCODE = '42501';
  END IF;
  SELECT (statement_timestamp() AT TIME ZONE timezone)::date INTO local_day
    FROM erp.tenants WHERE id = tenant AND deleted_at IS NULL;
  IF local_day IS NULL THEN
    RAISE EXCEPTION 'Directory access denied' USING ERRCODE = '42501';
  END IF;

  RETURN (
    WITH filtered AS (
      SELECT e.id, e.staff_number, e.first_name, e.middle_name, e.last_name, e.status
      FROM erp.employees e
      WHERE e.tenant_id = tenant AND e.deleted_at IS NULL
        AND (coalesce(search_text, '') = '' OR strpos(lower(concat_ws(' ', e.staff_number, e.first_name, e.middle_name, e.last_name)), lower(search_text)) > 0)
        AND (coalesce(unit_name, '') = '' OR EXISTS (
          SELECT 1 FROM erp.employee_assignments a
          JOIN erp.org_units u ON (u.tenant_id, u.id) = (a.tenant_id, a.unit_id)
          WHERE a.tenant_id = tenant AND a.employee_id = e.id AND a.is_primary AND a.deleted_at IS NULL
            AND a.starts_on <= local_day AND (a.ends_before IS NULL OR a.ends_before > local_day)
            AND u.deleted_at IS NULL AND u.name = unit_name
        ))
    ), totals AS (SELECT count(*) AS total FROM filtered),
    selected AS (
      SELECT * FROM filtered ORDER BY last_name, first_name, id
      LIMIT 25 OFFSET (SELECT least(page_number - 1, greatest(0, (total - 1) / 25), 9999) * 25 FROM totals)
    )
    SELECT jsonb_build_object(
      'total', totals.total,
      'page', least(page_number, greatest(1, (totals.total + 24) / 25), 10000),
      'pageSize', 25,
      'employees', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', e.id, 'staffNumber', e.staff_number, 'name', concat_ws(' ', e.first_name, e.middle_name, e.last_name),
          'status', e.status, 'department', u.name, 'position', p.title, 'employmentType', a.employment_type
        ) ORDER BY e.last_name, e.first_name, e.id)
        FROM selected e
        LEFT JOIN erp.employee_assignments a ON a.tenant_id = tenant AND a.employee_id = e.id
          AND a.is_primary AND a.deleted_at IS NULL AND a.starts_on <= local_day
          AND (a.ends_before IS NULL OR a.ends_before > local_day)
        LEFT JOIN erp.org_units u ON (u.tenant_id, u.id) = (a.tenant_id, a.unit_id) AND u.deleted_at IS NULL
        LEFT JOIN erp.positions p ON (p.tenant_id, p.id) = (a.tenant_id, a.position_id) AND p.deleted_at IS NULL
      ), '[]'::jsonb)
    ) FROM totals
  );
END;
$$;

REVOKE ALL ON FUNCTION erp.employee_directory(uuid, text, text, text, integer) FROM PUBLIC;
COMMIT;
