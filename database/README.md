# CBE SSL ERP database

The PostgreSQL schema covers the current application routes, forms and fixture models. The migrations create the `erp` schema. The running NestJS service uses Better Auth with SQLite, and the current screens still use their existing data sources. Importing real records and wiring the ERP screens to PostgreSQL are separate deployment steps.

## Install and verify

Use PostgreSQL 15 or later with `psql` and the `btree_gist` extension available. Run from the repository root against an empty development database with a role that can create the schema and extension.

```powershell
createdb cbe_erp
if ($LASTEXITCODE -ne 0) { throw 'Could not create cbe_erp' }
Get-ChildItem -LiteralPath database/migrations -Filter '*.sql' |
  Sort-Object Name |
  ForEach-Object {
    psql -X -v ON_ERROR_STOP=1 -d cbe_erp -f $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Migration failed: $($_.Name)" }
  }
psql -X -v ON_ERROR_STOP=1 -d cbe_erp -f database/verify.sql
if ($LASTEXITCODE -ne 0) { throw 'Database verification failed' }
```

Use an administrative role on an isolated database for verification. The test creates a temporary test role and two tenant fixtures inside a transaction and rolls them back. The migrations are ordered and each file is atomic. Record applied versions with the deployment migration runner if using a persistent environment.

The seed migration supplies shared currencies, permission definitions, notification categories and report measures. Tenant membership, roles and grants, workflow versions, local holiday calendars, tax brackets, contribution rates and other operational settings must be supplied by authorised owners. The prototype's sample payroll rates have no authority in this schema.

## Coverage

| Existing area | PostgreSQL records |
|---|---|
| Sign-in, Settings security and Administration access | Provider principals, memberships, scoped roles and grants, device and factor references, recovery-set metadata, session policies and security events |
| Workforce dashboard, Employee directory and organisation chart | Entities, branches, departments, teams, positions and grades, effective-dated assignments and managers, attendance, activity and onboarding reviews |
| Employee profile and Add Employee | Personal and contact data, dependents, education, identifiers, document types, scanned-file metadata, bank accounts, compensation, and profile-change requests and reviews |
| Leave overview, requests, balances, calendar and register | Workweek and holiday calendars, policy versions, request days, evidence, approval cases, balances and append-only ledger postings including expiry, cash-out and reversal |
| Payroll inputs and FX register | Compensation, allowance schedules, overtime, recurring deductions, arrears, unpaid-leave imports, settlements, FX sources and reviewed rates |
| Payroll runs, approvals, outputs, statutory and payslips | Periods, run versions, inputs and calculated components, blockers, verification checks, run history, bank and GL outputs, tax and social schedules, remittances, payslips and payment references |
| Reports | Library and custom definitions, versioned measures, grouping, schedule recipients, export retries and per-recipient delivery history |
| Notifications and Settings preferences | Events, templates, per-recipient inbox state, typed link targets, delivery attempts, opt-in settings and required channels |
| Support | Topics, article steps and votes, contacts, monitored service status, ticket threads, attachments and status changes |
| Administration | Effective-dated workflow and system policy, reviewed access grants and configuration changes, backup jobs and append-only audit events |

## Data model decisions

- Entity primary keys are generated with `gen_random_uuid()`. Junctions use composite UUID primary keys. Staff numbers, request numbers and reference codes have separate uniqueness constraints.
- The schema uses bounded text, exact `NUMERIC` amounts and rates, and `INET` for addresses. Event timestamps use `TIMESTAMPTZ`. Birth dates, leave dates, holidays and payroll periods use `DATE` because they are local calendar dates. Recurring wall-clock schedules use a minute of day and an IANA time zone, with the next execution stored as an instant.
- Business facts are stored in separate relations. The tenant UUID and composite scope keys recur where necessary for physical isolation and foreign-key validation. The initial schema stores no cached headcounts, balances, payroll totals, exception counts or report summaries. Leave and payroll totals are calculated by invoker-security views. Stored historical results, export artifacts and changes to fields represent the records that were calculated, issued or reviewed at that time.
- Payroll register amounts use the version's currency. Financial rounding and regulatory calculations are service responsibilities driven by approved schedules. The database checks amounts, rate ranges, independent review, state transitions, approved release and typed references. Historical recalculation should use retained rule versions and posted amounts.
- Soft-deleted business records keep their relationships. Directory and queue reads should filter `deleted_at IS NULL`. References to records and audit history normally restrict deletion. Cascades are reserved for dependent associations or details. Files live in private object storage. The database stores metadata, scan state and references. Government IDs and bank account numbers use application-encrypted payloads and keyed lookup digests. Key management belongs outside PostgreSQL.
- The initial B-tree indexes cover tenant-scoped directory and approval queues, payroll and attendance screens, reports, support threads and inbox tabs. GiST exclusions enforce nonoverlapping effective ranges and approved leave periods. This schema uses one approved leave request per employee per overlapping calendar period. Production query plans and latency need representative data before adding more indexes or materialized reads.

## Tenancy and authorization

### PostgreSQL Employee directory

After applying migrations `007_employee_directory.sql` and `008_employee_profile.sql`, use a dedicated PostgreSQL login for NestJS. As an administrator, grant that login database connection access and the following schema and function privileges. Replace `cbe_directory_runtime` with the name of the login you provisioned.

```sql
GRANT USAGE ON SCHEMA erp TO cbe_directory_runtime;
GRANT EXECUTE ON FUNCTION erp.employee_directory(uuid, text, text, text, integer)
  TO cbe_directory_runtime;
GRANT EXECUTE ON FUNCTION erp.employee_profile(uuid, text, uuid)
  TO cbe_directory_runtime;
```

Use a non-owner login with no underlying table grants. Configure `ERP_DATABASE_URL` and `ERP_TENANT_ID` in NestJS and `ERP_DIRECTORY_MODE=postgres` in Next.js, then restart both services. The mode also switches local sign-in to NestJS.

Provision an active ERP principal with provider `better-auth` and the account's stable Better Auth user ID as its subject. Give it an active membership in the configured tenant and an entity-scoped role with `workforce.read` set to `granted`. Link by the identity provider's user ID. An email match alone does not grant access.

The directory reads 25 employees at a time and supports name or staff-number search and an exact department filter. A directory row links to the employee's name, staff ID, status, and current primary assignment. The SQL functions enforce tenant, membership, and permission checks and restore their internal context on return. Users with narrower grants need a separately scoped policy.

Apply `009_employee_name_edit.sql` and grant the runtime login access to its function to enable first, middle, and last name edits on live profiles. Editors need an active, entity-scoped `workforce.edit` grant in addition to the `workforce.read` grant used to navigate from the directory. A revision check protects concurrent edits. PostgreSQL records an audit event with the actor and employee for each actual name change.

```sql
GRANT EXECUTE ON FUNCTION erp.employee_name_edit(uuid, text, uuid, uuid, text, text, text)
  TO cbe_directory_runtime;
```

Apply `010_employee_onboarding.sql` and grant the runtime login access to its function to enable **Add Employee** in PostgreSQL mode. The form uses active tenant subsidiaries, their direct branches, positions, and grades. The employee starts in `pending` status. PostgreSQL inserts the employee, initial primary assignment, and audit event together. Users need entity-scoped `workforce.edit` to create records and `workforce.read` to view the resulting profile.

```sql
GRANT EXECUTE ON FUNCTION erp.employee_onboarding(uuid, text, jsonb)
  TO cbe_directory_runtime;
```

Create a fresh transaction for every authenticated operation. NestJS should map the Better Auth user ID to `erp.principals(provider, subject)`, verify the selected membership and role or ownership scope, and set tenant and actor from that verified server context. Keep those settings transaction-local, including when pooling connections.

```sql
BEGIN;
-- Parameters supplied by trusted NestJS code after authentication.
SELECT set_config('erp.tenant_id', $1, true);
SELECT set_config('erp.actor_id', $2, true);
-- Run the scoped operation and write required business audit events.
COMMIT;
```

The migration grants no runtime table access. Create a separate non-owner, non-superuser runtime role with `NOBYPASSRLS` and grant only the operations needed by each service. Tenant business tables enforce both matching tenant UUID and active membership. The tenant and membership tables are identity bootstrap tables with context-only policies. Limit access to them to a trusted provisioning or membership interface. Invoker-security views require the relevant underlying table privileges. Never expose direct SQL or let a client supply the database session settings.

RLS is a tenant boundary. The service must still enforce branch, department and own-record scope, reviewer eligibility, file downloads, report recipient authorization, and access to sensitive payroll or personal fields. Tenant administrators should reach those operations through scoped API commands. Credential hashes, authenticator secrets, recovery codes and bearer tokens stay with Better Auth. ERP security tables hold metadata and non-secret provider references.

The audit trigger stamps authenticated actors and timestamps and protects primary keys and tenant assignment. Append-only tables reject changes to posted leave, recorded workflow decisions and operational audit history. The service must record the domain transition and its audit event in the same transaction. The migration actor is reserved for initial provisioning and schema data changes.
