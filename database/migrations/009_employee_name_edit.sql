BEGIN;

ALTER TABLE erp.employees ADD COLUMN name_revision uuid NOT NULL DEFAULT gen_random_uuid();

CREATE FUNCTION erp.rotate_employee_name_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.name_revision := CASE WHEN (NEW.first_name, NEW.middle_name, NEW.last_name)
    IS DISTINCT FROM (OLD.first_name, OLD.middle_name, OLD.last_name)
    THEN gen_random_uuid() ELSE OLD.name_revision END;
  RETURN NEW;
END;
$$;

CREATE TRIGGER employee_name_revision BEFORE UPDATE OF first_name, middle_name, last_name, name_revision ON erp.employees
FOR EACH ROW EXECUTE FUNCTION erp.rotate_employee_name_revision();
REVOKE ALL ON FUNCTION erp.rotate_employee_name_revision() FROM PUBLIC;

CREATE FUNCTION erp.employee_name_edit(
  tenant uuid, subject_id text, employee_id uuid, expected_revision uuid,
  first text, middle text, last text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
SET erp.tenant_id TO ''
SET erp.actor_id TO ''
AS $$
DECLARE
  actor uuid;
  employee erp.employees%ROWTYPE;
BEGIN
  IF tenant IS NULL OR employee_id IS NULL OR subject_id IS NULL OR length(subject_id) NOT BETWEEN 1 AND 255
    OR (expected_revision IS NULL AND (first IS NOT NULL OR middle IS NOT NULL OR last IS NOT NULL))
    OR (expected_revision IS NOT NULL AND (
        first IS NULL OR last IS NULL OR length(btrim(first)) NOT BETWEEN 1 AND 100
        OR length(btrim(last)) NOT BETWEEN 1 AND 100 OR length(btrim(middle)) > 100
        OR first ~ '[[:cntrl:]]' OR last ~ '[[:cntrl:]]' OR middle ~ '[[:cntrl:]]'
    )) THEN
    RAISE EXCEPTION 'Invalid employee name parameters' USING ERRCODE = '22023';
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
      AND r.deleted_at IS NULL AND mr.scope = 'entity' AND rp.access = 'granted' AND p.code = 'workforce.edit'
  ) THEN
    RAISE EXCEPTION 'Workforce access denied' USING ERRCODE = '42501';
  END IF;

  IF expected_revision IS NULL THEN
    SELECT e.* INTO employee FROM erp.employees e
      WHERE e.tenant_id = tenant AND e.id = employee_id AND e.deleted_at IS NULL;
  ELSE
    SELECT e.* INTO employee FROM erp.employees e
      WHERE e.tenant_id = tenant AND e.id = employee_id AND e.deleted_at IS NULL FOR UPDATE;
  END IF;
  IF employee.id IS NULL THEN RETURN NULL; END IF;

  IF expected_revision IS NOT NULL THEN
    IF expected_revision <> employee.name_revision THEN
      RETURN jsonb_build_object('conflict', true);
    END IF;
    IF (employee.first_name, employee.middle_name, employee.last_name)
      IS DISTINCT FROM (btrim(first), nullif(btrim(middle), ''), btrim(last)) THEN
      UPDATE erp.employees AS e
        SET first_name = btrim(first), middle_name = nullif(btrim(middle), ''), last_name = btrim(last)
        WHERE e.tenant_id = tenant AND e.id = employee_id
        RETURNING e.* INTO employee;
      INSERT INTO erp.audit_events (tenant_id, module, action, object_type, object_id, summary)
        VALUES (tenant, 'workforce', 'employee.name.updated', 'employee', employee.id, 'Employee name updated');
    END IF;
  END IF;

  RETURN jsonb_build_object('firstName', employee.first_name, 'middleName', employee.middle_name,
    'lastName', employee.last_name, 'revision', employee.name_revision);
END;
$$;

REVOKE ALL ON FUNCTION erp.employee_name_edit(uuid, text, uuid, uuid, text, text, text) FROM PUBLIC;
COMMIT;
