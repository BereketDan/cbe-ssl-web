-- Run after the migrations using an isolated database and an administrative role.
-- The fixtures and test role are rolled back.
BEGIN;

CREATE ROLE erp_schema_probe NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA erp TO erp_schema_probe;
GRANT EXECUTE ON FUNCTION erp.tenant_id(), erp.actor_id(), erp.has_tenant_access() TO erp_schema_probe;
GRANT SELECT, INSERT ON erp.employees TO erp_schema_probe;
GRANT EXECUTE ON FUNCTION erp.employee_directory(uuid, text, text, text, integer) TO erp_schema_probe;
GRANT EXECUTE ON FUNCTION erp.employee_profile(uuid, text, uuid) TO erp_schema_probe;
GRANT EXECUTE ON FUNCTION erp.employee_name_edit(uuid, text, uuid, uuid, text, text, text) TO erp_schema_probe;
GRANT EXECUTE ON FUNCTION erp.employee_onboarding(uuid, text, jsonb) TO erp_schema_probe;
GRANT SELECT ON erp.audit_events TO erp_schema_probe;
GRANT SELECT ON erp.payroll_register_totals, erp.payroll_run_employees, erp.payroll_amounts,
  erp.pay_components TO erp_schema_probe;

DO $$
DECLARE
  bootstrap uuid := (SELECT id FROM erp.principals WHERE provider = 'erp' AND subject = 'migration');
  tenant_a uuid;
  tenant_b uuid;
  maker uuid;
  checker uuid;
  member_a uuid;
  member_b uuid;
  employee uuid;
  root_a uuid;
  root_b uuid;
  branch uuid;
  template uuid;
  version uuid;
  step uuid;
  review_case uuid;
  another_case uuid;
  leave_type uuid;
  leave_request uuid;
  second_leave uuid;
  posting uuid;
  period uuid;
  run uuid;
  run_version uuid;
  run_employee uuid;
  payroll_case uuid;
  payroll_step uuid;
  component uuid;
  tax_authority uuid;
  tax_schedule uuid;
  report uuid;
  report_revision uuid;
  policy uuid;
  event uuid;
  missing_audit integer;
  non_uuid_keys integer;
  missing_rls integer;
BEGIN
  PERFORM set_config('erp.actor_id', bootstrap::text, true);
  INSERT INTO erp.principals(kind, provider, subject) VALUES ('user','better-auth','fixture-maker') RETURNING id INTO maker;
  INSERT INTO erp.principals(kind, provider, subject) VALUES ('user','better-auth','fixture-checker') RETURNING id INTO checker;
  INSERT INTO erp.tenants(code,name,country,currency,timezone) VALUES ('probe-a','A','SS','SSP','Africa/Juba') RETURNING id INTO tenant_a;
  INSERT INTO erp.tenants(code,name,country,currency,timezone) VALUES ('probe-b','B','ET','ETB','Africa/Addis_Ababa') RETURNING id INTO tenant_b;
  INSERT INTO erp.memberships(tenant_id,principal_id,work_email,display_name)
    VALUES (tenant_a,maker,'maker@example.invalid','Maker') RETURNING id INTO member_a;
  INSERT INTO erp.memberships(tenant_id,principal_id,work_email,display_name)
    VALUES (tenant_a,checker,'checker@example.invalid','Checker') RETURNING id INTO member_b;
  INSERT INTO erp.employees(tenant_id,staff_number,first_name,last_name,sex,work_email)
    VALUES (tenant_a,'EMP-001','Fixture','One','unspecified','one@example.invalid') RETURNING id INTO employee;
  INSERT INTO erp.employees(id,tenant_id,staff_number,first_name,last_name,sex,work_email)
    VALUES ('1399c429-b0a4-4d58-9f62-415642ae3c50',tenant_b,'EMP-001','Fixture','Two','unspecified','two@example.invalid');
  BEGIN
    UPDATE erp.employees SET id = gen_random_uuid() WHERE id = employee;
    RAISE EXCEPTION 'Mutable UUID';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    DELETE FROM erp.employees WHERE id = employee;
    RAISE EXCEPTION 'Hard-delete allowed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.org_units(tenant_id,code,name,kind)
    VALUES (tenant_a,'root','Root A','entity') RETURNING id INTO root_a;
  INSERT INTO erp.org_units(tenant_id,code,name,kind)
    VALUES (tenant_b,'root','Root B','entity') RETURNING id INTO root_b;
  INSERT INTO erp.org_units(tenant_id,code,name,kind)
    VALUES (tenant_a,'other-root','Root Z','entity');
  BEGIN
    INSERT INTO erp.org_units(tenant_id,parent_id,code,name,kind) VALUES (tenant_a,root_b,'foreign','Foreign','branch');
    RAISE EXCEPTION 'Cross-tenant parent allowed';
  EXCEPTION WHEN foreign_key_violation OR check_violation THEN NULL;
  END;
  INSERT INTO erp.org_units(tenant_id,parent_id,code,name,kind)
    VALUES (tenant_a,root_a,'branch','Branch','branch') RETURNING id INTO branch;
  INSERT INTO erp.positions(tenant_id,code,title) VALUES (tenant_a,'fixture-position','Fixture Officer');
  INSERT INTO erp.grades(tenant_id,code,name,rank) VALUES (tenant_a,'fixture-grade','Fixture Grade',1);
  INSERT INTO erp.employee_assignments(tenant_id,employee_id,unit_id,position_id,grade_id,employment_type,starts_on)
    SELECT tenant_a,employee,branch,p.id,g.id,'permanent',current_date - 10
    FROM erp.positions p CROSS JOIN erp.grades g WHERE p.tenant_id = tenant_a AND g.tenant_id = tenant_a;
  BEGIN
    INSERT INTO erp.membership_unit_roles(tenant_id,membership_id,role_id,unit_id)
      VALUES (tenant_b,member_a,gen_random_uuid(),branch);
    RAISE EXCEPTION 'Cross-tenant foreign key allowed';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  INSERT INTO erp.roles(tenant_id,code,name) VALUES (tenant_a,'reviewer','Reviewer');
  INSERT INTO erp.membership_roles(tenant_id,membership_id,role_id,scope)
    SELECT tenant_a,member_a,id,'entity' FROM erp.roles WHERE tenant_id = tenant_a AND code = 'reviewer';
  INSERT INTO erp.role_permissions(tenant_id,role_id,permission_id,access)
    SELECT tenant_a,r.id,p.id,'granted' FROM erp.roles r CROSS JOIN erp.permissions p
    WHERE r.tenant_id = tenant_a AND r.code = 'reviewer' AND p.code IN ('workforce.read', 'workforce.edit');
  INSERT INTO erp.workflow_templates(tenant_id,code,name,process)
    VALUES (tenant_a,'leave','Leave','leave') RETURNING id INTO template;
  INSERT INTO erp.workflow_versions(tenant_id,template_id,version,effective_at)
    VALUES (tenant_a,template,1,statement_timestamp()) RETURNING id INTO version;
  INSERT INTO erp.workflow_steps(tenant_id,workflow_version_id,step_number,role_id,action,scope)
    SELECT tenant_a,version,1,id,'approve','entity' FROM erp.roles WHERE tenant_id = tenant_a RETURNING id INTO step;
  INSERT INTO erp.workflow_cases(tenant_id,workflow_version_id,initiator_id)
    VALUES (tenant_a,version,member_a) RETURNING id INTO review_case;
  BEGIN
    UPDATE erp.workflow_cases SET state = 'approved', closed_at = statement_timestamp() WHERE id = review_case;
    RAISE EXCEPTION 'Workflow approved without a decision';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO erp.workflow_decisions(tenant_id,case_id,step_id,decider_id,decision)
      VALUES (tenant_a,review_case,step,member_a,'approved');
    RAISE EXCEPTION 'Self-approval allowed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.workflow_decisions(tenant_id,case_id,step_id,decider_id,decision)
    VALUES (tenant_a,review_case,step,member_b,'approved');
  UPDATE erp.workflow_cases SET state = 'approved', closed_at = statement_timestamp() WHERE id = review_case;
  BEGIN
    UPDATE erp.workflow_steps SET scope = 'branch' WHERE id = step;
    RAISE EXCEPTION 'A used workflow could be rewritten';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.leave_types(tenant_id,code,name,is_paid) VALUES (tenant_a,'annual','Annual',true) RETURNING id INTO leave_type;
  INSERT INTO erp.leave_accounts(tenant_id,employee_id,leave_type_id) VALUES (tenant_a,employee,leave_type);
  INSERT INTO erp.leave_requests(tenant_id,employee_id,leave_type_id,case_id,request_number,starts_on,ends_on,reason)
    VALUES (tenant_a,employee,leave_type,review_case,'LR-1',current_date + 1,current_date + 1,'Fixture') RETURNING id INTO leave_request;
  BEGIN
    INSERT INTO erp.leave_request_days(tenant_id,request_id,leave_on,day_fraction) VALUES (tenant_a,leave_request,current_date,1);
    RAISE EXCEPTION 'Out-of-range leave day allowed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.leave_request_days(tenant_id,request_id,leave_on,day_fraction) VALUES (tenant_a,leave_request,current_date + 1,1);
  UPDATE erp.leave_requests SET status = 'approved' WHERE id = leave_request;
  BEGIN
    DELETE FROM erp.leave_request_days WHERE request_id = leave_request;
    RAISE EXCEPTION 'Days on approved leave could be removed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.workflow_cases(tenant_id,workflow_version_id,initiator_id)
    VALUES (tenant_a,version,member_a) RETURNING id INTO another_case;
  INSERT INTO erp.workflow_decisions(tenant_id,case_id,step_id,decider_id,decision)
    VALUES (tenant_a,another_case,step,member_b,'approved');
  UPDATE erp.workflow_cases SET state = 'approved', closed_at = statement_timestamp() WHERE id = another_case;
  INSERT INTO erp.leave_requests(tenant_id,employee_id,leave_type_id,case_id,request_number,starts_on,ends_on,reason)
    VALUES (tenant_a,employee,leave_type,another_case,'LR-2',current_date + 1,current_date + 1,'Fixture') RETURNING id INTO second_leave;
  INSERT INTO erp.leave_request_days(tenant_id,request_id,leave_on,day_fraction) VALUES (tenant_a,second_leave,current_date + 1,1);
  BEGIN
    UPDATE erp.leave_requests SET status = 'approved' WHERE id = second_leave;
    RAISE EXCEPTION 'Overlapping approved leave allowed';
  EXCEPTION WHEN exclusion_violation THEN NULL;
  END;
  UPDATE erp.leave_requests SET status = 'cancelled' WHERE id = second_leave;
  INSERT INTO erp.leave_ledger(tenant_id,employee_id,leave_type_id,posting_key,effective_on,kind,days)
    VALUES (tenant_a,employee,leave_type,'accrual-1',current_date - 1,'accrual',12) RETURNING id INTO posting;
  IF (SELECT available_days FROM erp.leave_availability WHERE employee_id = employee) IS DISTINCT FROM 11::numeric THEN
    RAISE EXCEPTION 'Leave availability is incorrect';
  END IF;
  BEGIN
    UPDATE erp.leave_ledger SET days = 42 WHERE id = posting;
    RAISE EXCEPTION 'Posted leave can be rewritten';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.payroll_periods(tenant_id,period_number,starts_on,ends_before,pay_on)
    VALUES (tenant_a,'2026-11','2026-11-01','2026-12-01','2026-11-30') RETURNING id INTO period;
  INSERT INTO erp.payroll_runs(tenant_id,period_id,run_number) VALUES (tenant_a,period,'RUN-1') RETURNING id INTO run;
  BEGIN
    INSERT INTO erp.payroll_run_versions(tenant_id,run_id,version,currency,case_id)
      VALUES (tenant_a,run,1,'SSP',review_case);
    RAISE EXCEPTION 'Payroll accepted a leave workflow';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.workflow_templates(tenant_id,code,name,process)
    VALUES (tenant_a,'payroll','Payroll','payroll') RETURNING id INTO template;
  INSERT INTO erp.workflow_versions(tenant_id,template_id,version,effective_at)
    VALUES (tenant_a,template,1,statement_timestamp()) RETURNING id INTO version;
  INSERT INTO erp.workflow_steps(tenant_id,workflow_version_id,step_number,role_id,action,scope)
    SELECT tenant_a,version,1,id,'approve','entity' FROM erp.roles WHERE tenant_id = tenant_a RETURNING id INTO payroll_step;
  INSERT INTO erp.workflow_cases(tenant_id,workflow_version_id,initiator_id)
    VALUES (tenant_a,version,member_a) RETURNING id INTO payroll_case;
  INSERT INTO erp.payroll_run_versions(tenant_id,run_id,version,currency,case_id,calculated_at)
    VALUES (tenant_a,run,1,'SSP',payroll_case,statement_timestamp()) RETURNING id INTO run_version;
  INSERT INTO erp.payroll_run_employees(tenant_id,version_id,employee_id)
    VALUES (tenant_a,run_version,employee) RETURNING id INTO run_employee;
  INSERT INTO erp.statutory_bodies(tenant_id,code,name,kind)
    VALUES (tenant_a,'fixture-tax','Tax fixture','tax') RETURNING id INTO tax_authority;
  INSERT INTO erp.tax_schedules(tenant_id,authority_id,starts_on,currency,rounding_increment)
    VALUES (tenant_a,tax_authority,'2026-01-01','SSP',0.01) RETURNING id INTO tax_schedule;
  INSERT INTO erp.tax_bands(tenant_id,tax_schedule_id,lower_bound,upper_bound,rate)
    VALUES (tenant_a,tax_schedule,0,NULL,0.1);
  INSERT INTO erp.payroll_run_tax_schedules(tenant_id,version_id,tax_schedule_id)
    VALUES (tenant_a,run_version,tax_schedule);
  INSERT INTO erp.pay_components(tenant_id,code,name,kind)
    VALUES (tenant_a,'basic','Basic','earning') RETURNING id INTO component;
  INSERT INTO erp.payroll_amounts(tenant_id,run_employee_id,component_id,posting_number,amount)
    VALUES (tenant_a,run_employee,component,1,1000.1250);
  INSERT INTO erp.pay_components(tenant_id,code,name,kind)
    VALUES (tenant_a,'paye','PAYE','employee_tax') RETURNING id INTO component;
  INSERT INTO erp.payroll_amounts(tenant_id,run_employee_id,component_id,posting_number,amount)
    VALUES (tenant_a,run_employee,component,2,100);
  INSERT INTO erp.payroll_exceptions(tenant_id,version_id,code,summary)
    VALUES (tenant_a,run_version,'fixture','Blocking fixture');
  BEGIN
    UPDATE erp.payroll_run_versions SET status = 'in_review' WHERE id = run_version;
    RAISE EXCEPTION 'Payroll advanced while blocked';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  UPDATE erp.payroll_exceptions SET resolved_at = statement_timestamp(), resolved_by = member_b, resolution = 'Confirmed'
    WHERE version_id = run_version;
  UPDATE erp.payroll_run_versions SET status = 'in_review' WHERE id = run_version;
  BEGIN
    UPDATE erp.tax_schedules SET personal_relief = 500 WHERE id = tax_schedule;
    RAISE EXCEPTION 'A used payroll tax schedule could be re-priced';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE erp.tax_bands SET rate = 0.2 WHERE tax_schedule_id = tax_schedule;
    RAISE EXCEPTION 'A used payroll tax band could be re-priced';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  UPDATE erp.tax_schedules SET ends_before = '2027-01-01' WHERE id = tax_schedule;
  BEGIN
    INSERT INTO erp.payslips(tenant_id,run_employee_id,published_at) VALUES (tenant_a,run_employee,statement_timestamp());
    RAISE EXCEPTION 'Premature payslip published';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE erp.payroll_amounts SET amount = 500 WHERE run_employee_id = run_employee;
    RAISE EXCEPTION 'Submitted payroll was mutable';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.payroll_checks(tenant_id,version_id,code,label,checked_at,checked_by)
    VALUES (tenant_a,run_version,'ready','Ready',statement_timestamp(),member_b);
  UPDATE erp.payroll_run_versions SET status = 'verified', locked_at = statement_timestamp() WHERE id = run_version;
  INSERT INTO erp.workflow_decisions(tenant_id,case_id,step_id,decider_id,decision)
    VALUES (tenant_a,payroll_case,payroll_step,member_b,'approved');
  UPDATE erp.workflow_cases SET state = 'approved', closed_at = statement_timestamp() WHERE id = payroll_case;
  UPDATE erp.payroll_run_versions SET status = 'approved' WHERE id = run_version;
  INSERT INTO erp.payslips(tenant_id,run_employee_id,published_at) VALUES (tenant_a,run_employee,statement_timestamp());
  INSERT INTO erp.security_policies(tenant_id,owner_unit_id,effective_at,idle_timeout_minutes)
    VALUES (tenant_a,branch,statement_timestamp(),15) RETURNING id INTO policy;
  INSERT INTO erp.security_events(tenant_id,membership_id,event_type,outcome,remote_ip)
    VALUES (tenant_a,member_a,'sign_in','success','192.0.2.15');
  INSERT INTO erp.notification_events(code,category,name,in_app_required)
    VALUES ('fixture-security','security_system','Fixture alert',true) RETURNING id INTO event;
  BEGIN
    INSERT INTO erp.notification_preferences(tenant_id,membership_id,event_id,in_app_enabled)
      VALUES (tenant_a,member_a,event,false);
    RAISE EXCEPTION 'Required notifications could be disabled';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.reports(tenant_id,name,kind,subject)
    VALUES (tenant_a,'Payroll register','library','payroll') RETURNING id INTO report;
  INSERT INTO erp.report_versions(tenant_id,report_id,version,group_by)
    VALUES (tenant_a,report,1,'department') RETURNING id INTO report_revision;
  BEGIN
    INSERT INTO erp.report_version_measures(tenant_id,report_version_id,measure_id,position)
      SELECT tenant_a,report_revision,id,1 FROM erp.report_measures WHERE code = 'headcount';
    RAISE EXCEPTION 'A measure from a different subject could be assigned';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO erp.report_version_measures(tenant_id,report_version_id,measure_id,position)
    SELECT tenant_a,report_revision,id,1 FROM erp.report_measures WHERE code = 'net_pay';
  SELECT count(*) INTO missing_audit FROM information_schema.tables t
  WHERE table_schema = 'erp' AND table_type = 'BASE TABLE' AND
    (SELECT count(*) FROM information_schema.columns c
     WHERE (c.table_schema,c.table_name) = (t.table_schema,t.table_name)
       AND c.column_name IN ('created_at','updated_at','created_by','updated_by')
       AND c.is_nullable = 'NO') <> 4;
  IF missing_audit <> 0 THEN RAISE EXCEPTION 'Missing required audit columns'; END IF;
  SELECT count(*) INTO non_uuid_keys FROM pg_constraint c
  JOIN pg_class r ON r.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = r.relnamespace
  CROSS JOIN LATERAL unnest(c.conkey) k(attnum)
  JOIN pg_attribute a ON a.attrelid = r.oid AND a.attnum = k.attnum
  WHERE n.nspname = 'erp' AND c.contype = 'p' AND a.atttypid <> 'uuid'::regtype;
  IF non_uuid_keys <> 0 THEN RAISE EXCEPTION 'A primary key contains a non-UUID column'; END IF;
  SELECT count(*) INTO missing_rls FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'erp' AND c.relkind = 'r'
    AND (c.relname = 'tenants' OR EXISTS (
      SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
    )) AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity);
  IF missing_rls <> 0 THEN RAISE EXCEPTION 'A tenant table lacks enforced row-level security'; END IF;
  PERFORM set_config('erp.tenant_id', tenant_a::text, true);
  PERFORM set_config('erp.actor_id', maker::text, true);
  PERFORM set_config('erp.test_foreign_tenant', tenant_b::text, true);
END;
$$;

SET LOCAL ROLE erp_schema_probe;
DO $$
DECLARE
  allowed_tenant uuid := erp.tenant_id();
  foreign_tenant uuid := current_setting('erp.test_foreign_tenant')::uuid;
  profile jsonb;
  employee_id uuid;
  original_revision uuid;
  saved_revision uuid;
  options jsonb;
  submission jsonb;
  new_employee uuid;
BEGIN
  IF (SELECT count(*) FROM erp.employees) <> 1 THEN RAISE EXCEPTION 'Tenant read scope failed'; END IF;
  profile := erp.employee_profile(allowed_tenant, 'fixture-maker', (SELECT id FROM erp.employees));
  IF profile->>'staffNumber' IS DISTINCT FROM 'EMP-001' OR profile#>>'{assignment,position}' IS DISTINCT FROM 'Fixture Officer'
    OR profile ?| ARRAY['email','workEmail','birthDate','phone','address'] THEN
    RAISE EXCEPTION 'Employee profile has incorrect fields';
  END IF;
  IF erp.employee_profile(allowed_tenant, 'fixture-maker', '1399c429-b0a4-4d58-9f62-415642ae3c50') IS NOT NULL THEN
    RAISE EXCEPTION 'Employee profile leaked a cross-tenant record';
  END IF;
  BEGIN
    PERFORM erp.employee_profile(allowed_tenant, 'fixture-checker', (SELECT id FROM erp.employees));
    RAISE EXCEPTION 'A member without workforce.read accessed an employee profile';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF (erp.employee_directory(allowed_tenant, 'fixture-maker', 'fixture', '', 1)->>'total')::integer <> 1 THEN
    RAISE EXCEPTION 'Employee directory did not return tenant-local matches';
  END IF;
  IF erp.employee_directory(allowed_tenant, 'fixture-maker', 'EMP-001', 'Branch', 1)#>>'{employees,0,position}'
    IS DISTINCT FROM 'Fixture Officer' THEN
    RAISE EXCEPTION 'Employee directory did not resolve the current assignment';
  END IF;
  IF (erp.employee_directory(allowed_tenant, 'fixture-maker', '', 'Unknown department', 1)->>'total')::integer <> 0 THEN
    RAISE EXCEPTION 'Directory department filter was ignored';
  END IF;
  IF (erp.employee_directory(allowed_tenant, 'fixture-maker', '%', '', 10000)->>'total')::integer <> 0 THEN
    RAISE EXCEPTION 'Directory text search did not treat wildcard characters literally';
  END IF;
  IF erp.tenant_id() IS DISTINCT FROM allowed_tenant THEN
    RAISE EXCEPTION 'The directory function changed the caller tenant scope';
  END IF;
  BEGIN
    PERFORM erp.employee_directory(allowed_tenant, 'fixture-checker', '', '', 1);
    RAISE EXCEPTION 'A member without workforce.read accessed the directory';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM erp.employee_directory(foreign_tenant, 'fixture-maker', '', '', 1);
    RAISE EXCEPTION 'Directory leaked another tenant';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF (SELECT net FROM erp.payroll_register_totals) IS DISTINCT FROM 900.1250::numeric THEN
    RAISE EXCEPTION 'Exact payroll total or view RLS failed';
  END IF;
  SELECT id INTO employee_id FROM erp.employees;
  profile := erp.employee_name_edit(allowed_tenant, 'fixture-maker', employee_id, NULL, NULL, NULL, NULL);
  original_revision := (profile->>'revision')::uuid;
  BEGIN
    PERFORM erp.employee_name_edit(allowed_tenant, 'fixture-checker', employee_id, original_revision, 'Denied', NULL, 'Name');
    RAISE EXCEPTION 'Employee edit permission was bypassed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM erp.employee_name_edit(allowed_tenant, 'fixture-maker', employee_id, original_revision, ' ', NULL, 'Name');
    RAISE EXCEPTION 'An invalid employee name was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  IF erp.employee_name_edit(allowed_tenant, 'fixture-maker', '1399c429-b0a4-4d58-9f62-415642ae3c50',
    original_revision, 'Denied', NULL, 'Name') IS NOT NULL THEN
    RAISE EXCEPTION 'Employee edit crossed tenant boundaries';
  END IF;
  profile := erp.employee_name_edit(allowed_tenant, 'fixture-maker', employee_id, original_revision, 'Updated', NULL, 'Fixture');
  saved_revision := (profile->>'revision')::uuid;
  IF profile->>'firstName' IS DISTINCT FROM 'Updated' OR saved_revision IS NULL OR saved_revision = original_revision THEN
    RAISE EXCEPTION 'Employee name or revision was not updated';
  END IF;
  IF erp.employee_name_edit(allowed_tenant, 'fixture-maker', employee_id, original_revision, 'Stale', NULL, 'Fixture')
    IS DISTINCT FROM '{"conflict":true}'::jsonb THEN
    RAISE EXCEPTION 'Stale employee revision was accepted';
  END IF;
  PERFORM erp.employee_name_edit(allowed_tenant, 'fixture-maker', employee_id, saved_revision, 'Updated', NULL, 'Fixture');
  IF (SELECT count(*) FROM erp.audit_events WHERE action = 'employee.name.updated' AND object_id = employee_id
      AND created_by = erp.actor_id()) <> 1 THEN
    RAISE EXCEPTION 'Employee edit audit did not record exactly one change';
  END IF;
  BEGIN
    INSERT INTO erp.employees(tenant_id,staff_number,first_name,last_name,sex,work_email)
      VALUES (foreign_tenant,'EMP-002','Fixture','Denied','unspecified','denied@example.invalid');
    RAISE EXCEPTION 'Tenant write escaped RLS';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  options := erp.employee_onboarding(allowed_tenant, 'fixture-maker', NULL);
  IF jsonb_array_length(options->'subsidiaries') <> 2 OR jsonb_array_length(options->'branches') <> 1 THEN
    RAISE EXCEPTION 'Onboarding options leaked another tenant or missed local branches';
  END IF;
  submission := jsonb_build_object(
    'subsidiary', options#>>'{subsidiaries,0,id}', 'branch', options#>>'{branches,0,id}',
    'position', options#>>'{positions,0,id}', 'grade', options#>>'{grades,0,id}',
    'staffId', 'EMP-002', 'firstName', 'New', 'lastName', 'Hire', 'sex', 'unspecified',
    'workEmail', 'NEW@example.invalid', 'employmentType', 'permanent', 'startDate', current_date::text);
  BEGIN
    PERFORM erp.employee_onboarding(allowed_tenant, 'fixture-checker', submission);
    RAISE EXCEPTION 'A member without edit permission created an employee';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM erp.employee_onboarding(allowed_tenant, 'fixture-maker', submission || jsonb_build_object('subsidiary', options#>>'{subsidiaries,1,id}'));
    RAISE EXCEPTION 'A mismatched subsidiary was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM erp.employee_onboarding(allowed_tenant, 'fixture-maker', submission || '{"employmentType":"contract"}'::jsonb);
    RAISE EXCEPTION 'A contract without an end date was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  new_employee := (erp.employee_onboarding(allowed_tenant, 'fixture-maker', submission)->>'id')::uuid;
  BEGIN
    PERFORM erp.employee_onboarding(allowed_tenant, 'fixture-maker', submission);
    RAISE EXCEPTION 'A duplicate staff ID was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    PERFORM erp.employee_onboarding(allowed_tenant, 'fixture-maker', submission || '{"staffId":"EMP-003"}'::jsonb);
    RAISE EXCEPTION 'A duplicate work email was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  IF erp.employee_profile(allowed_tenant, 'fixture-maker', new_employee)#>>'{assignment,position}' IS DISTINCT FROM 'Fixture Officer'
    OR (SELECT count(*) FROM erp.employees WHERE staff_number IN ('EMP-002', 'EMP-003')) <> 1
    OR (SELECT count(*) FROM erp.audit_events WHERE action = 'employee.created' AND created_by = erp.actor_id() AND object_id = new_employee) <> 1
    OR erp.tenant_id() IS DISTINCT FROM allowed_tenant THEN
    RAISE EXCEPTION 'Onboarding did not save employee, assignment, and audit in the expected scope';
  END IF;
  PERFORM set_config('erp.tenant_id', foreign_tenant::text, true);
  IF (SELECT count(*) FROM erp.employees) <> 0 THEN RAISE EXCEPTION 'Missing membership did not deny access'; END IF;
  PERFORM set_config('erp.tenant_id', '', true);
  IF (SELECT count(*) FROM erp.employees) <> 0 THEN RAISE EXCEPTION 'Absent context did not deny access'; END IF;
  PERFORM set_config('erp.tenant_id', allowed_tenant::text, true);
  PERFORM set_config('erp.actor_id', gen_random_uuid()::text, true);
  IF (SELECT count(*) FROM erp.employees) <> 0 THEN RAISE EXCEPTION 'Missing actor membership did not deny access'; END IF;
END;
$$;

RESET ROLE;
ROLLBACK;
