# Employee & Project Resource Management System

Spring Boot 3 / Java 21 backend with a separate Angular frontend, organized by feature under `com.example.resourcemanagement` and `frontend/`.

## Backend setup

Install Java 21, Maven 3.9+, and MySQL 8.0.16 or later. The schema relies on enforced MySQL `CHECK` constraints; earlier MySQL 8 releases parse but do not enforce them.

Set the database username and password in the environment before starting the application. There are no default credentials. `DB_URL` is optional and defaults to a local MySQL database URL.

PowerShell:

```powershell
$env:DB_USERNAME = Read-Host 'MySQL username'
$env:DB_PASSWORD = Read-Host 'MySQL password'
mvn spring-boot:run
```

Bash:

```bash
read -r -p 'MySQL username: ' DB_USERNAME
export DB_USERNAME
read -r -s -p 'MySQL password: ' DB_PASSWORD
printf '\n'
export DB_PASSWORD
mvn spring-boot:run
```

Create the MySQL database and grant the configured user the required privileges before startup.

Flyway applies `src/main/resources/db/migration/V1__create_core_schema.sql`; Hibernate validates the schema and does not create/update tables.

The backend modules and API routes implemented across the project milestones are documented in the sections below.

## Authentication configuration

Set `JWT_SECRET` to a **standard Base64** encoding of a cryptographically generated random secret containing at least 32 bytes (256 bits). The decoded value must be at least 32 bytes; a longer value is fine. Do not use Base64URL, a human password, or a padded short string. Missing, malformed Base64, and undersized keys stop application startup with a configuration error. `JWT_ACCESS_TOKEN_EXPIRATION_MS` optionally configures token lifetime in milliseconds; it defaults to 15 minutes. JWTs are signed and accepted only with HS256; the payload contains the numeric user ID as its subject and standard issue/expiry timestamps, not the user's email or role.

PowerShell can generate an ephemeral secret for local development:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)
$rng.Dispose()
mvn spring-boot:run
```

In **Windows Command Prompt (CMD)**, generate the same standard Base64 value with PowerShell and set it in the current CMD session. Run this at an interactive prompt (`%I` is intentional):

```cmd
for /f "delims=" %I in ('powershell -NoProfile -Command "$b = New-Object byte[] 32; $r = [System.Security.Cryptography.RandomNumberGenerator]::Create(); $r.GetBytes($b); [Convert]::ToBase64String($b); $r.Dispose()"') do set "JWT_SECRET=%I"
mvn spring-boot:run
```

Bash:

```bash
export JWT_SECRET="$(openssl rand -base64 32)"
```

To create the initial Manager account, set all three bootstrap environment variables before startup: `BOOTSTRAP_MANAGER_USERNAME`, `BOOTSTRAP_MANAGER_EMAIL`, and `BOOTSTRAP_MANAGER_PASSWORD`. If no Manager exists and the values are absent or incomplete, startup fails safely with an instruction to configure them. If any Manager already exists, bootstrap is skipped regardless of the configured identity; existing Manager details and password are never overwritten. An InnoDB row lock serializes initialization across application instances. Keep bootstrap values in a deployment secret store and remove them after initial provisioning if no longer needed.

Employee accounts are created by an authenticated Manager through `POST /api/auth/register`; public registration is denied. Account identifiers use one strict policy: usernames are 3-254 ASCII letters, digits, `.`, `_`, `@`, `+`, or `-`; emails follow the ASCII form `local@domain.tld`, with alphanumeric runs separated by `.`, `_`, `+`, or `-` in the local part and alphanumeric domain labels with optional internal hyphens. The email alphabet is a subset of the username alphabet so V2 can safely derive usernames from legacy emails. Leading/trailing spaces, tabs, line breaks, other whitespace/control characters, and all non-ASCII/Unicode identifiers are rejected rather than trimmed or Unicode-normalized. Accepted ASCII letters are lowercased with `Locale.ROOT`. MySQL stores both columns as `ascii`/`ascii_bin` and applies matching CHECK constraints. Functional unique indexes on `LOWER(email)` and `LOWER(username)` reject case variants independently of the database default collation. Login usernames follow the same policy.

Before applying the pending V2 migration, legacy emails must match the supported ASCII address form, contain no whitespace/control characters, be non-NULL, and not collide after ASCII lowercasing. Non-ASCII addresses, including internationalized email addresses, are unsupported and cause V2 to fail with the named `chk_v2_legacy_email_policy` preflight constraint. V2 uses each valid legacy email to derive its username and lowercases both values; it does not invent usernames or discard users. Duplicate normalized email values also collide as derived usernames. V2 checks these conditions before persistent DDL. MySQL DDL implicitly commits, so correct offending rows before applying V2; if V2 has already been applied or partially applied in an environment, preserve its history and prepare a forward migration. V1 remains unchanged.

## Employee and skills APIs (Milestone 3)

Swagger UI is available at `/swagger-ui/index.html` and the OpenAPI document at `/v3/api-docs`. Business routes require a Bearer JWT. Manager routes require `ROLE_MANAGER`; employee self-service routes require `ROLE_EMPLOYEE`.

### Employee management

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| `POST` | `/api/manager/employees` | Manager | Create an Employee and linked login account |
| `GET` | `/api/manager/employees?page=0&size=20&sort=lastName,asc` | Manager | Paginated employee directory |
| `GET` | `/api/manager/employees/search?q=alex&page=0&size=20` | Manager | Search first name, last name, or account email |
| `GET` | `/api/manager/employees/{id}` | Manager | Retrieve an employee |
| `PUT` | `/api/manager/employees/{id}` | Manager | Replace employee and employment details |
| `GET` | `/api/employee/profile` | Employee | Retrieve the caller's own profile |
| `PUT` | `/api/employee/profile` | Employee | Update the caller's first and last name |

Create requests reuse account registration, always assign the `EMPLOYEE` role, normalize email/username under the existing ASCII policy, and return a profile DTO without password data:

```json
{
  "username": "alex.employee",
  "email": "alex@example.com",
  "password": "Strong-password-123",
  "employeeCode": "E-1042",
  "firstName": "Alex",
  "lastName": "Employee",
  "jobTitle": "Software Engineer",
  "department": "Platform",
  "hireDate": "2025-04-01"
}
```

Employee updates require a nonblank employee code (maximum 40 characters) and first/last names (maximum 100 characters each). Job title and department are optional (maximum 120 characters); `hireDate` is an ISO date or `null`. Employee self-service accepts only `firstName` and `lastName`, so it cannot change account identifiers, role, or account status. The authenticated principal supplies the user ID for all self-service lookups; clients cannot select another employee ID.

### Skills catalogue and employee skills

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| `POST` | `/api/manager/skills` | Manager | Create an active catalogue skill |
| `GET` | `/api/manager/skills` | Manager | List active and inactive catalogue skills |
| `PUT` | `/api/manager/skills/{id}` | Manager | Update name, category, and active state |
| `GET` | `/api/employee/skills` | Employee | List the caller's skills and proficiency |
| `PUT` | `/api/employee/skills` | Employee | Add skills or update proficiency |

Skill names are required and limited to 120 characters; category is optional and limited to 100. Existing unique constraints and case-insensitive duplicate checks reject duplicate catalogue names. Employee proficiency must be an integer from 1 through 5. A request can contain each skill ID only once; it upserts the listed associations and leaves unlisted skills unchanged. Inactive skills remain visible when already associated but cannot be newly added.

```json
{
  "skills": [
    { "skillId": 3, "proficiencyLevel": 4 },
    { "skillId": 8, "proficiencyLevel": 2 }
  ]
}
```

Employee and skill responses contain DTO fields only. Unique employee codes, user identifiers, skill names, and employee-skill pairs are backed by existing database constraints; conflicts return HTTP `409`, invalid requests return `400`, missing records return `404`, and insufficient or missing authentication returns `403` or `401` respectively.

## Project management APIs (Milestone 4)

All project and project-requirement endpoints below require `ROLE_MANAGER` and a valid Bearer JWT. The existing Project model has no manager relationship, so project requests do not accept a manager ID and no manager association is stored. Project lists use a stable page DTO with `content`, `number`, `size`, `totalElements`, `totalPages`, `first`, and `last` fields.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/manager/projects` | Create a project in `PLANNED` status |
| `GET` | `/api/manager/projects?page=0&size=20&name=apollo&status=ACTIVE` | Paginate and optionally filter by name and status |
| `GET` | `/api/manager/projects/{id}` | Retrieve project details and skill requirements |
| `PUT` | `/api/manager/projects/{id}` | Update project details and status |
| `POST` | `/api/manager/projects/{projectId}/requirements` | Add a required skill |
| `GET` | `/api/manager/projects/{projectId}/requirements` | List project skill requirements |
| `PUT` | `/api/manager/projects/{projectId}/requirements/{requirementId}` | Update the required skill, proficiency, or headcount |
| `DELETE` | `/api/manager/projects/{projectId}/requirements/{requirementId}` | Remove a skill requirement |

Create request:

```json
{
  "code": "PRJ-104",
  "name": "Apollo",
  "description": "Customer platform modernization",
  "startDate": "2026-02-01",
  "endDate": "2026-10-31"
}
```

Create and detail responses include the assigned ID, lifecycle status, and requirements (empty on initial creation):

```json
{
  "id": 12,
  "code": "PRJ-104",
  "name": "Apollo",
  "description": "Customer platform modernization",
  "startDate": "2026-02-01",
  "endDate": "2026-10-31",
  "status": "PLANNED",
  "requirements": []
}
```

Project code and name are required (maximum lengths 40 and 180); `startDate` is required and `endDate` is optional but cannot precede it. New projects start as `PLANNED`. Status values are `PLANNED`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, and `CANCELLED`. Allowed transitions are `PLANNED` to `ACTIVE`, `ON_HOLD`, or `CANCELLED`; `ACTIVE` to `ON_HOLD`, `COMPLETED`, or `CANCELLED`; and `ON_HOLD` to `ACTIVE` or `CANCELLED`. `COMPLETED` and `CANCELLED` are terminal. To close a project, update its status to `CANCELLED`; there is no project DELETE endpoint because allocations, tasks, timesheets, and requirements reference projects and must not be removed through this API.

Add/update requirement request:

```json
{
  "skillId": 7,
  "minimumProficiency": 3,
  "requiredCount": 2
}
```

Requirement responses include the project requirement ID and resolved skill details, for example `{"id": 25, "skillId": 7, "skillName": "Java", "category": "Engineering", "minimumProficiency": 3, "requiredCount": 2}`.

## Resource allocation APIs (Milestone 5)

Manager allocation routes require `ROLE_MANAGER`; employee self-service requires `ROLE_EMPLOYEE`. Allocation listings use the stable page DTO described above. Date filters on the manager list select allocations whose inclusive ranges overlap the requested `fromDate`/`toDate` window.

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| `POST` | `/api/manager/allocations` | Manager | Create an active employee-project allocation |
| `GET` | `/api/manager/allocations` | Manager | Paginate and filter by employee, project, status, and date range |
| `GET` | `/api/manager/allocations/{id}` | Manager | Retrieve an allocation |
| `PUT` | `/api/manager/allocations/{id}` | Manager | Update an active allocation |
| `POST` | `/api/manager/allocations/{id}/end` | Manager | End an active allocation on or before today |
| `POST` | `/api/manager/allocations/{id}/cancel` | Manager | Cancel an active allocation |
| `GET` | `/api/manager/projects/{projectId}/allocations` | Manager | List allocations for a project |
| `GET` | `/api/manager/employees/{employeeId}/allocations` | Manager | List allocations for an employee |
| `GET` | `/api/employee/allocations` | Employee | List the authenticated employee's allocations |

Create/update request:

```json
{
  "employeeId": 42,
  "projectId": 12,
  "allocationPercentage": 60.00,
  "startDate": "2027-01-01",
  "endDate": "2027-03-31"
}
```

Example response:

```json
{
  "id": 31,
  "employeeId": 42,
  "employeeCode": "E-42",
  "firstName": "Ava",
  "lastName": "Employee",
  "projectId": 12,
  "projectCode": "PRJ-104",
  "projectName": "Apollo",
  "projectStatus": "ACTIVE",
  "allocationPercentage": 60.00,
  "startDate": "2027-01-01",
  "endDate": "2027-03-31",
  "status": "ACTIVE"
}
```

`allocationPercentage` must be greater than 0 and at most 100, with at most two decimal places. `startDate` is required; `endDate` is optional and cannot be before it. New allocations are allowed only for `PLANNED` and `ACTIVE` projects. Manager end requests supply `{"endDate":"2027-01-20"}` and set the record to `COMPLETED`; the end date must be between the allocation start and today. Cancellation sets status to `CANCELLED`. Both operations retain the allocation row, and inactive historical allocations cannot be edited or reactivated.

For each candidate allocation, the service examines active allocations for that employee whose inclusive date ranges overlap. It sweeps allocation start and day-after-end events across the candidate interval, so it checks the combined percentage at every point without incorrectly summing allocations that occur at different times. Exactly 100% is allowed; any day above 100% is rejected with a conflict response. Completed and cancelled allocations do not count.

Allocation writes run transactionally and acquire a MySQL pessimistic write lock on the employee row before checking capacity. Updates lock both old and new employee rows in ID order; create, update, end, and cancel all use this employee lock so competing writes for the same employee serialize. This requires the existing InnoDB employee table and adds no schema objects. Employee allocation identity is derived from the authenticated principal's linked Employee record; query parameters cannot select another employee. The existing model has no project-manager relationship, so manager identity is not recorded on allocations.

The skill and project must already exist. Minimum proficiency must be 1–5, required count must be at least 1, and each skill can appear only once per project. Existing database constraints provide the final duplicate and foreign-key protection; conflicts return `409`, missing projects/skills/requirements return `404`, and invalid request values return `400`. No migration was required; the existing schema already contains project lifecycle, date, skill proficiency, headcount, and uniqueness constraints.

## Task management APIs (Milestone 6)

Manager routes require `ROLE_MANAGER`; employee task routes require `ROLE_EMPLOYEE`. Task listings use the stable `PageResponse` shape (`content`, `number`, `size`, `totalElements`, `totalPages`, `first`, `last`). The existing Task model has no estimated-hours, start-date, or priority fields; none were added. Actual time is displayed in the separate timesheet views and is not added to the Task response.

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| `POST` | `/api/manager/tasks` | Manager | Create a task under a project, optionally with a validated assignee |
| `GET` | `/api/manager/tasks` | Manager | Paginate/filter by project, assignee, status, title, and due-date range |
| `GET` | `/api/manager/tasks/{id}` | Manager | Retrieve task, project, and assignment details |
| `PUT` | `/api/manager/tasks/{id}` | Manager | Update project/title/description/due date while preserving status and progress |
| `POST` | `/api/manager/tasks/{id}/assignment` | Manager | Assign or reassign an employee |
| `POST` | `/api/manager/tasks/{id}/complete` | Manager | Complete a task and set progress to 100% |
| `POST` | `/api/manager/tasks/{id}/cancel` | Manager | Cancel a task while retaining its record |
| `GET` | `/api/employee/tasks` | Employee | List only the caller's assigned tasks, optionally filtered by project/status |
| `GET` | `/api/employee/tasks/{id}` | Employee | Retrieve one of the caller's assigned tasks |
| `PUT` | `/api/employee/tasks/{id}/progress` | Employee | Update progress and an allowed work status |

Create request:

```json
{
  "projectId": 12,
  "assigneeId": 42,
  "title": "Prepare release",
  "description": "Run release checks",
  "dueDate": "2027-01-20"
}
```

Example response:

```json
{
  "id": 30,
  "projectId": 12,
  "projectCode": "PRJ-104",
  "projectName": "Apollo",
  "assigneeId": 42,
  "assigneeEmployeeCode": "E-42",
  "assigneeName": "Ava Employee",
  "title": "Prepare release",
  "description": "Run release checks",
  "dueDate": "2027-01-20",
  "status": "TODO",
  "progressPercent": 0
}
```

Task titles are required and limited to 180 characters. A due date, when provided, must be on or after the project's start date and on or before its end date when one exists. The current model has no task start date. Therefore assignment validates that an ACTIVE allocation for the same employee and project covers the due date; when the task has no due date, it checks that the allocation covers today. This point-in-time check cannot prove coverage across an unmodeled task duration.

Existing task statuses are `TODO`, `IN_PROGRESS`, `BLOCKED`, `COMPLETED`, and `CANCELLED`. New tasks start `TODO` at 0%. Employee transitions are `TODO` to `IN_PROGRESS`; `IN_PROGRESS` to itself, `BLOCKED`, or `COMPLETED`; and `BLOCKED` to itself, `IN_PROGRESS`, or `COMPLETED`. Employee completion requires 100% progress. Employees cannot set `TODO` or `CANCELLED`, and cannot modify task metadata or assignment. Managers can complete nonterminal tasks (sets progress to 100%) or cancel them. Completed/cancelled tasks cannot be reopened or deleted.

Assignment and reassignment require an existing employee and a covering ACTIVE allocation. Changes to a task's project or due date recheck the current assignee's allocation. If an allocation later ends or is cancelled, existing task assignments remain in place for history and employee visibility; they are not silently removed. Further assignment, reassignment, or assignment-window changes must pass the allocation check. Self-service task ownership is derived from the authenticated principal's linked Employee record; any client-supplied employee ID is ignored. No schema migration was needed.

## Timesheet management APIs (Milestone 7)

Employees can submit and update only their own timesheet data. Managers have read-only company-wide timesheet access. All list endpoints use the stable `PageResponse` fields (`content`, `number`, `size`, `totalElements`, `totalPages`, `first`, `last`) with Spring pagination parameters such as `page` and `size`.

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| `POST` | `/api/employee/timesheets` | Employee | Create an entry or upsert the same task/date entry |
| `PUT` | `/api/employee/timesheets/{id}` | Employee | Update hours and notes on an owned entry |
| `GET` | `/api/employee/timesheets` | Employee | Paginate own entries; optional `fromDate`, `toDate`, `projectId`, `taskId` |
| `GET` | `/api/employee/timesheets/{id}` | Employee | Retrieve an owned entry |
| `GET` | `/api/employee/timesheets/summary?fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD` | Employee | Return total, daily, and Monday-to-Sunday weekly totals |
| `GET` | `/api/manager/timesheets` | Manager | Paginate all entries; optional `employeeId`, `projectId`, `taskId`, `fromDate`, `toDate` |
| `GET` | `/api/manager/timesheets/{id}` | Manager | Retrieve any entry |
| `GET` | `/api/manager/employees/{employeeId}/timesheets` | Manager | View an employee's paginated history; optional date range |
| `GET` | `/api/manager/timesheets/projects/{projectId}/hours` | Manager | Calculate project total hours and entry count |
| `GET` | `/api/manager/timesheets/tasks/{taskId}/hours` | Manager | Calculate task total hours and entry count |

Employee create/upsert request:

```json
{
  "taskId": 30,
  "workDate": "2027-01-15",
  "workingHours": 8.25,
  "notes": "Release checks"
}
```

Example entry response:

```json
{
  "id": 71,
  "employeeId": 42,
  "employeeCode": "E-42",
  "employeeName": "Ava Employee",
  "taskId": 30,
  "taskTitle": "Prepare release",
  "projectId": 12,
  "projectCode": "PRJ-104",
  "projectName": "Apollo",
  "workDate": "2027-01-15",
  "workingHours": 8.25,
  "notes": "Release checks",
  "status": "APPROVED",
  "submittedAt": "2027-01-15T10:30:00Z"
}
```

Hours must be positive, at most 24 per entry, and have at most two fractional digits. The combined hours across every task for one employee and work date cannot exceed 24. Submitting the same task and date again updates the existing entry, returns `200 OK`, and recalculates the cap without counting its previous hours. A new entry returns `201 Created`. A `PUT` request accepts only `workingHours` and `notes`; it does not change the task, employee, work date, or status. The server assigns `APPROVED` automatically, and the API has no approval or manager-edit workflow.

The authenticated user's linked Employee record determines ownership; request bodies cannot supply an employee ID or status. Logging is allowed only for an assigned task that is not cancelled. Historical entries for completed tasks are allowed while the task remains assigned to the employee. Task status is not changed by timesheet submission. The service locks the employee row before looking up the day's total, then locks the task while checking its assignment/status. This serializes concurrent timesheet writes for one employee, and the existing database unique key remains the last guard against duplicate employee/task/date rows. Task/project actual hours are calculated from stored approved entries rather than maintained as separate counters. This milestone uses the existing schema and adds no migration.

The summary endpoint requires both date bounds and groups weeks Monday through Sunday. Manager project/task totals accept the same optional bounds. No manager API is provided to alter employee-entered hours or approval status.

## Reports and analytics APIs (Milestone 8)

All report endpoints below require `ROLE_MANAGER`. Date inputs use ISO `YYYY-MM-DD` values. Range endpoints require both `fromDate` and `toDate`, reject a `toDate` before `fromDate`, and include both boundary dates.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/manager/reports/dashboard?fromDate=...&toDate=...&date=...` | Company counts, task status counts, approved hours for the range, and active allocation capacity for `date` |
| `GET` | `/api/manager/reports/utilization?date=...&projectId=...&category=...` | Employee allocation totals and active project allocation details on a date; project and category filters are optional |
| `GET` | `/api/manager/reports/utilization/employees/{employeeId}?date=...&projectId=...` | One employee's utilization and active allocations |
| `GET` | `/api/manager/reports/utilization/underallocated?date=...&projectId=...` | Employees below 100% allocation |
| `GET` | `/api/manager/reports/utilization/fully-allocated?date=...&projectId=...` | Employees exactly at 100% allocation |
| `GET` | `/api/manager/reports/utilization/unallocated?date=...` | Employees with no active allocation |
| `GET` | `/api/manager/reports/utilization/projects?date=...` | Project allocation distribution, including projects with no active allocations |
| `GET` | `/api/manager/reports/projects/hours?fromDate=...&toDate=...` | Approved logged hours grouped by project |
| `GET` | `/api/manager/reports/projects/{projectId}?date=...&fromDate=...&toDate=...` | Project status, task status counts, assigned employees, active allocation, and approved hours |
| `GET` | `/api/manager/reports/projects/{projectId}/activity?fromDate=...&toDate=...` | Approved activity entry, contributor, task, and hour totals |
| `GET` | `/api/manager/reports/employees/{employeeId}?fromDate=...&toDate=...&date=...` | Employee daily, weekly, monthly, and project hours; task counts; active allocation details |
| `GET` | `/api/manager/reports/tasks/status-counts?projectId=...` | Task status counts, optionally scoped to a project |
| `GET` | `/api/manager/reports/tasks/by-project` | Task counts grouped by project and status |
| `GET` | `/api/manager/reports/tasks?fromDate=...&toDate=...&projectId=...&status=...&hasActivity=...` | Paginated task actual hours and approved activity in the date range |

### Metric definitions

- `totalEmployees` counts Employee records. `activeEmployees` counts employees whose linked login account is enabled; the Employee schema has no separate employment-status field. A Manager without an Employee record is not counted.
- Dashboard `activeAllocationCapacityUtilizationPercentage` is the sum of active allocation percentages on `date` divided by total Employee records, rounded to two decimal places. `employeesWithActiveAllocations` is provided separately. An employee with no allocation contributes zero to this capacity average.
- An allocation is active for a report date only when its status is `ACTIVE`, `startDate <= date`, and `endDate` is null or `endDate >= date`. Historical, completed, and cancelled allocations are excluded. When utilization is filtered by `projectId`, employee totals and categories are calculated only from that project's active allocations.
- Utilization categories are `NO_ACTIVE_ALLOCATIONS` (0%), `UNDERALLOCATED` (>0% and <100%), `FULLY_ALLOCATED` (exactly 100%), and `OVERALLOCATED` (>100%, exposed to make legacy or inconsistent data visible). Milestone 5 prevents new allocations from exceeding 100% through employee locking and validation.
- Project and employee logged-hour metrics use approved Timesheet entries only. Daily totals are grouped by work date. Weekly totals use Monday through Sunday weeks; monthly totals use calendar months. Reports query aggregates in the database rather than loading raw Timesheet rows.
- Task `approvedLoggedHours` is actual time recorded in the requested inclusive range. `hasActivity=false` filters to tasks with no approved Timesheet entry in that period. Outstanding task count excludes both completed and cancelled tasks. No estimates, remaining hours, or overrun metrics are calculated because the Task model has no estimate field.
- Project activity means approved Timesheet activity in the requested period (entry count, distinct contributors, distinct tasks, and total hours). The model has no task creation or modification timestamp, so this endpoint does not claim to measure general project changes.

The reports return DTOs and do not expose User password hashes or other authentication data. No schema migration was required. Allocation and timesheet sums, daily/monthly hours, task status counts, and project grouping use repository aggregation queries. The task report is paginated and computes actual hours for the page's task IDs.

## Angular frontend (Milestone 9)

The standalone Angular application lives in `frontend/` and is independent of Maven. It uses Angular 22, strict TypeScript, Angular Material, the Angular Router, and Reactive Forms. Install Node.js 24.15 or later (Node 24 LTS recommended) with npm, then run:

```sh
cd frontend
npm install
npm start
```

The development frontend is available at `http://localhost:4200`; its API base URL is `http://localhost:8080` in `frontend/src/environments/environment.ts`. The production build replaces this with an empty base URL, so deploy the frontend and API behind the same origin or configure the production environment for the API host before building.

Start the backend separately using the Java/Maven/MySQL and environment setup above, including `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, and (when provisioning the initial manager) `BOOTSTRAP_MANAGER_USERNAME`, `BOOTSTRAP_MANAGER_EMAIL`, and `BOOTSTRAP_MANAGER_PASSWORD`. Sign in with that bootstrapped manager account. Employee users sign in with the username and password assigned by a manager. The UI obtains `/api/auth/me` after restoring a session; the role returned by the backend drives dashboard routing and navigation. Access tokens are kept in browser session storage for this prototype and are cleared on logout or an API 401 response.

### Frontend API and role access

| Role | Frontend page | Backend API used |
|---|---|---|
| Public | Sign in | `POST /api/auth/login` with `{ "username": "...", "password": "..." }` |
| Authenticated | Session identity | `GET /api/auth/me` |
| Manager | Overview dashboard | `GET /api/manager/reports/dashboard?fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD&date=YYYY-MM-DD` |
| Employee | Overview and profile | `GET /api/employee/profile` |

Example login request:

```json
{ "username": "team.manager", "password": "<manager-password>" }
```

Example login response (the backend issues the real token and identity):

```json
{
  "accessToken": "<issued-jwt>",
  "tokenType": "Bearer",
  "expiresInSeconds": 900,
  "user": { "id": 1, "username": "team.manager", "email": "manager@example.com", "role": "MANAGER" }
}
```

`GET /api/auth/me` returns the same user summary shape. The employee profile response includes `id`, `employeeCode`, `firstName`, `lastName`, `jobTitle`, `department`, `hireDate`, `userId`, `username`, and `email`. The dashboard response uses the names in the API table's described metrics, including `tasksByStatus` entries shaped as `{ "status": "IN_PROGRESS", "count": 3 }`.

The manager dashboard date selector sends a month-to-date range ending on the selected date, plus that date for allocation capacity. It renders the backend's employee, project, task-status, approved-hours, and capacity-utilization fields and shows loading/error/empty task-status states. Employee screens show the authenticated employee's actual profile. Skills is the remaining employee-facing later-milestone placeholder; Allocations, Tasks, and Timesheets have functional views. No dashboard metrics are mocked. Login validates the backend's 3–254 character ASCII username alphabet and a non-empty password up to 72 characters. The backend continues to enforce authorization; the frontend guards only control navigation and do not replace server-side security.

For local development the backend allows CORS only from `http://localhost:4200` on `/api/**`, with GET/POST/PUT/DELETE/OPTIONS and Authorization/Content-Type headers. Authentication remains stateless and all existing Spring Security route rules are unchanged.

Frontend verification commands:

```sh
cd frontend
npm run build
npm test
```

Frontend unit tests cover login and employee form validation, token storage and `/me`, logout, Bearer header and 401 handling, role guarding, employee listing/search/error states, management API requests, and dashboard query parameters.

## Manager employee and skills UI (Milestone 10)

The manager sidebar now links to the employee directory and skills catalogue. Employee APIs require `ROLE_MANAGER` and use the existing employee profile fields; login username, email, and password are supplied only when creating the linked account. Passwords are not returned by the API and are not editable after account creation through these APIs.

| Method | Endpoint | UI operation |
|---|---|---|
| `GET` | `/api/manager/employees?page=0&size=20` | Paginated employee directory |
| `GET` | `/api/manager/employees/search?q=...&page=0&size=20` | Name/email search |
| `POST` | `/api/manager/employees` | Create employee and linked `EMPLOYEE` account |
| `GET` | `/api/manager/employees/{id}` | Employee details and edit form load |
| `PUT` | `/api/manager/employees/{id}` | Update employee code, names, job title, department, and hire date |
| `GET` | `/api/manager/skills` | Catalogue list, including inactive skills |
| `POST` | `/api/manager/skills` | Create catalogue skill |
| `PUT` | `/api/manager/skills/{id}` | Edit skill and active status |
| `GET` | `/api/manager/employees/{id}/skills` | Read that employee's assigned skills |
| `PUT` | `/api/manager/employees/{id}/skills` | Assign skills or update their proficiency |

Employee directory pagination uses the backend's page index and size. The skills catalogue endpoint returns a list rather than a page, so its UI paginates the returned catalogue locally. The backend skill DTO has `name`, `category`, and `active` fields (no description field), and employee list responses do not include skills; assignments appear on each employee's details page. Inactive skills remain visible on existing profiles and can have proficiency updated, but cannot be newly assigned. The UI prevents duplicate assignment options and restricts proficiency to levels 1–5; the server remains authoritative.

Employee creation payload example:

```json
{
  "username": "avery.lee",
  "email": "avery@example.com",
  "password": "<temporary-password>",
  "employeeCode": "E-104",
  "firstName": "Avery",
  "lastName": "Lee",
  "jobTitle": "Software Engineer",
  "department": "Platform",
  "hireDate": "2026-12-07"
}
```

Skill assignment/proficiency request example:

```json
{ "skills": [{ "skillId": 5, "proficiencyLevel": 4 }] }
```

The employee skill assignment routes were added under the manager API because the previous skill endpoints are self-service only and derive the employee from the logged-in employee principal. The new routes are protected by the existing `/api/manager/**` `ROLE_MANAGER` rule and reuse the existing skill validation, persistence, inactive-skill handling, and response DTOs. No migration or additional role was introduced.

## Manager project management UI (Milestone 11)

The manager sidebar includes a project directory with server-side pagination, project-name and status filters, status indicators, and links to project details and editing. Managers can create projects, update their details, manage the project status through the backend's allowed transitions, and maintain skill requirements. Project creation always starts in `PLANNED`; the status is assigned by the server.

| Method | Endpoint | UI operation |
|---|---|---|
| `GET` | `/api/manager/projects?page=0&size=20&name=...&status=...` | Paginated project directory and filters |
| `POST` | `/api/manager/projects` | Create project (server sets `PLANNED`) |
| `GET` | `/api/manager/projects/{id}` | Project details |
| `PUT` | `/api/manager/projects/{id}` | Update project and valid status transition |
| `GET` | `/api/manager/projects/{projectId}/requirements` | List project skill requirements |
| `POST` | `/api/manager/projects/{projectId}/requirements` | Add a skill requirement |
| `PUT` | `/api/manager/projects/{projectId}/requirements/{requirementId}` | Update a skill requirement |
| `DELETE` | `/api/manager/projects/{projectId}/requirements/{requirementId}` | Remove a requirement after confirmation |

All project-management routes require `ROLE_MANAGER`. Project code and name are required (maximum lengths 40 and 180); start date is required and an optional end date must be on or after it. Requirements select one catalogue skill per project, use proficiency levels 1–5, and require a positive whole-number headcount. Duplicate skill requirements are prevented by the backend. Inactive skills remain selectable because the project requirement API permits them; the UI labels inactive catalogue entries. Status changes are limited to the transitions accepted by the backend: `PLANNED` can move to `ACTIVE`, `ON_HOLD`, or `CANCELLED`; `ACTIVE` can move to `ON_HOLD`, `COMPLETED`, or `CANCELLED`; `ON_HOLD` can return to `ACTIVE` or move to `CANCELLED`; `COMPLETED` and `CANCELLED` are terminal. No project deletion, allocation, task, or timesheet UI is included in this milestone.

Example project create payload:

```json
{
  "code": "PRJ-204",
  "name": "Platform Refresh",
  "description": "Upgrade shared platform services",
  "startDate": "2026-12-15",
  "endDate": "2027-06-30"
}
```

Example project requirement payload:

```json
{ "skillId": 5, "minimumProficiency": 4, "requiredCount": 2 }
```

The Angular project directory and forms use the existing backend APIs and DTOs. No backend changes or database migration were required. Project UI tests cover directory pagination and filtering, create DTO behavior and date validation, requirement validation and duplicate prevention, and the service endpoint/payload mappings.

## Manager resource allocation UI (Milestone 12)

Managers can browse allocations with backend pagination and filters for employee, project, status, and inclusive overlapping date range. Active allocations can be edited, ended with a required last-allocation date, or cancelled after confirmation. Completed and cancelled records remain visible as read-only history. The create/edit form loads employees and project options from the existing manager directories; only `PLANNED` and `ACTIVE` projects are offered for assignments. Employee capacity conflicts are validated by the backend and the returned conflict date/message is shown in the form.

Employees have a paginated, read-only `My allocations` view. It calls the identity-derived employee endpoint and does not send an employee ID. Allocation status is shown on every row so active, completed, and cancelled assignments are easy to distinguish.

| Method | Endpoint | UI operation |
|---|---|---|
| `GET` | `/api/manager/allocations?page=0&size=20&employeeId=...&projectId=...&status=...&fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD` | Filtered, paginated manager directory |
| `POST` | `/api/manager/allocations` | Create an active employee/project allocation |
| `GET` | `/api/manager/allocations/{id}` | Allocation detail view |
| `PUT` | `/api/manager/allocations/{id}` | Update an active allocation |
| `POST` | `/api/manager/allocations/{id}/end` | End an active allocation and preserve history |
| `POST` | `/api/manager/allocations/{id}/cancel` | Cancel an active allocation and preserve history |
| `GET` | `/api/employee/allocations?page=0&size=20` | Authenticated employee's own allocations |

Manager routes require `ROLE_MANAGER`; the employee route requires `ROLE_EMPLOYEE`. The allocation request uses `employeeId`, `projectId`, `allocationPercentage`, `startDate`, and optional `endDate`. Percentage must be greater than zero, at most 100, and have no more than two decimal places. End dates are inclusive and must be on or after start dates. Ending is allowed only on or before today. The backend remains authoritative for the 100% overlapping active capacity rule, project status eligibility, and historical allocation protections; the UI does not calculate or promise remaining capacity.

Example create/update request:

```json
{
  "employeeId": 7,
  "projectId": 4,
  "allocationPercentage": 60.00,
  "startDate": "2026-12-15",
  "endDate": "2027-03-31"
}
```

Example end request:

```json
{ "endDate": "2027-02-28" }
```

No backend code or schema changes were needed. Allocation UI tests cover query filters and pagination, DTO calls for create/update/end/cancel, backend conflict messages, edit-form validation, detail rendering, employee identity-derived retrieval, and empty/error states.

## Task management UI (Milestone 13)

Managers can browse paginated tasks and filter by project, assignee, status, title, and due-date range. They can create tasks, edit supported details, assign or reassign via a dedicated route, and complete or cancel open tasks after confirmation. Employees can browse and filter their own assigned tasks and update progress from the authenticated task detail view. Employee task APIs derive the employee from the authenticated principal; no employee ID is sent by the client.

| Method | Endpoint | UI operation |
|---|---|---|
| `GET` | `/api/manager/tasks?page=0&size=20&projectId=...&assigneeId=...&status=...&title=...&dueFrom=YYYY-MM-DD&dueTo=YYYY-MM-DD` | Filtered manager task directory |
| `POST` | `/api/manager/tasks` | Create a task with optional validated assignee |
| `GET` | `/api/manager/tasks/{id}` | Manager task details |
| `PUT` | `/api/manager/tasks/{id}` | Edit project, title, description, and due date without sending status/progress |
| `POST` | `/api/manager/tasks/{id}/assignment` | Assign or reassign a task |
| `POST` | `/api/manager/tasks/{id}/complete` | Complete an open task; backend sets progress to 100% |
| `POST` | `/api/manager/tasks/{id}/cancel` | Cancel an open task and preserve it in history |
| `GET` | `/api/employee/tasks?page=0&size=20&projectId=...&status=...` | Authenticated employee's own task directory |
| `GET` | `/api/employee/tasks/{id}` | Retrieve one task assigned to the authenticated employee |
| `PUT` | `/api/employee/tasks/{id}/progress` | Update progress and permitted employee status |

Manager routes require `ROLE_MANAGER`; employee routes require `ROLE_EMPLOYEE`. New tasks use the backend's default `TODO` status and 0% progress. Titles are required, nonblank, and limited to 180 characters. A due date, when set, must fall within the selected project's dates. Assignment choices are derived from active allocations covering the due date (or today if no due date exists), and the backend revalidates eligibility on submit. Task edits omit status and progress so they remain unchanged. Employee transitions are limited to `TODO` → `IN_PROGRESS`, `IN_PROGRESS` → `IN_PROGRESS`/`BLOCKED`/`COMPLETED`, and `BLOCKED` → `BLOCKED`/`IN_PROGRESS`/`COMPLETED`; completion requires 100% progress. Completed and cancelled tasks are terminal. The Task API response has no approved-hours field, so task views do not invent or display hours.

Example task creation request:

```json
{
  "projectId": 4,
  "assigneeId": 7,
  "title": "Implement service endpoint",
  "description": "Add the project resource endpoint",
  "dueDate": "2026-12-20"
}
```

Example employee progress request:

```json
{ "progressPercent": 100, "status": "COMPLETED" }
```

No backend code or database migration was changed. Task UI tests cover pagination and filters, creation and project-date validation, edit payload preservation, allocation-based assignment options and conflict responses, manager completion/cancellation, employee-only task retrieval, progress transitions and completion validation, route role placement, and loading/empty/error states.

## Timesheet management UI (Milestone 14)

The employee sidebar now opens **My Timesheets**, where an employee can review their own paginated entries, filter by project/task/date, navigate daily and weekly hour summaries, view an entry, submit hours, and edit hours or notes. The task selector uses the authenticated employee task API and excludes cancelled tasks; completed tasks remain available for historical entries. Submitting the same task and work date uses the backend's upsert response (201 for a new entry, 200 for an existing entry updated). Both are displayed as automatically approved. Employee requests never send an employee ID, and edits never send task, date, identity, or status fields.

Managers can browse the paginated company timesheet directory and filter by employee, project, task, and work date. They can open entry details, an employee's paginated timesheet history, or project/task logged-hour summaries. The latter use the existing aggregation APIs and display actual approved hours and entry counts; the history endpoint provides entries rather than daily/weekly aggregate totals, so the history screen does not invent those metrics. Manager routes sit below the existing `ROLE_MANAGER` route guard; employee routes sit below the `ROLE_EMPLOYEE` guard.

| Method | Endpoint | UI operation |
|---|---|---|
| `GET` | `/api/employee/timesheets?page=0&size=20&projectId=...&taskId=...&fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD` | Authenticated employee's own entries |
| `GET` | `/api/employee/timesheets/summary?fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD` | Daily and Monday-to-Sunday weekly totals |
| `GET` | `/api/employee/timesheets/{id}` | Own entry details |
| `POST` | `/api/employee/timesheets` | Submit/upsert `{ "taskId": 9, "workDate": "2026-12-08", "workingHours": 7.5, "notes": "API implementation" }` |
| `PUT` | `/api/employee/timesheets/{id}` | Edit `{ "workingHours": 6.5, "notes": "Updated work summary" }` |
| `GET` | `/api/manager/timesheets?page=0&size=20&employeeId=...&projectId=...&taskId=...&fromDate=...&toDate=...` | Filtered manager directory |
| `GET` | `/api/manager/timesheets/{id}` | Manager entry details |
| `GET` | `/api/manager/employees/{employeeId}/timesheets?page=0&size=20&fromDate=...&toDate=...` | Employee history |
| `GET` | `/api/manager/timesheets/projects/{projectId}/hours?fromDate=...&toDate=...` | Actual approved project hours and entry count |
| `GET` | `/api/manager/timesheets/tasks/{taskId}/hours?fromDate=...&toDate=...` | Actual approved task hours and entry count |

Hours must be greater than zero, at most 24 per entry, and have no more than two decimal places. The backend enforces a 24-hour total per employee per work date across all tasks and disallows future dates. Employees can submit hours only for assigned, non-cancelled tasks; completed tasks can accept historical hours as allowed by the backend. Each employee/task/date combination is upserted. All valid submissions are immediately `APPROVED`; there are no approval, rejection, or delete controls. Frontend checks provide early feedback, while server validation remains authoritative.

No backend changes or migrations were needed for this milestone. Frontend tests cover employee/manager endpoint paths and filters, pagination parameters, 201/200 upsert response handling, update payload restrictions, summary endpoints, aggregate endpoints, and guarded route placement.
