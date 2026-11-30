# CBE SSL · Subsidiary ERP (web)

Next.js 15 App Router + React 19 + Tailwind CSS 3, built from the **CBE SSL** Figma file
(Subsidary ERP section) and its Align UI [1.1] components and tokens.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The loopback development demo accepts a work email, an 8+ character password, and code 2468. To use NestJS in development, set `AUTH_MODE=backend` in `.env.local` and start `npm run backend:dev` in a separate terminal.

The [quality and rollout checklist](QUALITY.md) tracks verification and outstanding work across the app.

## Test it

Stop `npm run dev` first (Ctrl + C), then once:

```bash
npm install
npm run test:setup
```

Then, every time:

```bash
npm run check
```

The checks run in order and stop at the first failure.

| Step | Command on its own | What it proves |
|---|---|---|
| 1. Types | `npm run typecheck` | the TypeScript compiles with no errors |
| 2. Lint | `npm run lint` | Next.js / React rules (hooks, images, links) pass |
| 3. Unit tests | `npm test` | sessions, forged / expired cookies, safe redirects, lockout, CSV-injection guard, file names, HTML escaping, date formats, inbox and support rules |
| 4. Backend build | `npm run backend:build` | NestJS compiles |
| 5. Frontend build | `npm run build` | the production build succeeds |
| 6. Auth integration | `npm run test:integration` | a production frontend uses NestJS and an isolated SQLite database |
| 7. Browser tests | `npm run test:e2e` | Chromium runs the app suite and Firefox and WebKit run mobile sign-in smoke tests |

The browser tests (`tests/e2e`) cover:

- **Sign-in and security:** redirect to sign in and back, wrong password, 5-try lockout, wrong code,
  masked email, `?next=` can't leave the site, forged cookie rejected, HttpOnly / SameSite cookies,
  other websites can't post to the sign-in API, forgot password, Sign out, the 15-minute idle sign-out,
  security headers and no caching of signed-in pages.
- **Every page (68):** loads with no server error, no error screen and no browser-console errors; plus
  404s, the `/` redirect, old employee links and links to notices / requests that don't exist.
- **Accessibility:** an axe-core WCAG 2.1 AA audit of 16 pages, and the Skip to content link.
- **Flows:** bell Mark all read, Archived tab, a support request (empty refused, complete sent, bad file
  refused), header Search, Add Employee checks, tampered saved preferences, sidebar.
- **Screen sizes:** no sideways page scroll at 390px (phone) and 820px (tablet).

When something fails, `npm run test:report` opens a report with a screenshot, a recording of the
steps and the full accessibility list for each page. The browser tests need `npm run build` first
when run on their own.

Physical devices, screen readers, production performance under load, and authorization on future ERP write APIs require separate verification.

## Two images to export from Figma (optional)

Until they are exported, a drawn seal and initials stand in, so nothing shows as a broken image.

| Save to | Figma layer |
|---|---|
| `public/brand/cbe-seal.png` | `image 592` on any Authentication screen (export at 2×); used as soon as it exists |
| `public/avatars/dawit.jpg` | the photo inside `Avatar [1.1]` in the sidebar footer; then add `src="/avatars/dawit.jpg"` to the sidebar's `Avatar` |

Rename `gitignore.txt` to `.gitignore`, `env.example.txt` to `.env.example` and `eslintrc.json` to
`.eslintrc.json` if you copy files by hand (the setup script does this for you).

## What's in round 1

| Route | Figma frame |
|---|---|
| `/login` | Authentication / Login / Default and Incorrect Credentials (any password under 8 characters shows the error) |
| `/login?reason=expired` | Authentication / Login / Session Expired |
| `/verify` | Authentication / Verification Code / Code Entry (demo code 2468; 5 wrong codes start over) |
| `/overview` | Overview / Workforce Dashboard, expanded and collapsed sidebar (click the bank mark) |
| `/leave`, `/report`, … | built in later rounds (see below) |

## Overview update: fits any screen, plus motion

- **Layout:** no fixed widths, so there is no empty space on the right at any screen size. The main
  column takes whatever the activity feed leaves; the feed is about a quarter of the width
  (300–440px) beside it from 1280px and drops below it otherwise. The cards go two-up from 768px; the
  figures stack on phones; the header actions wrap. The sidebar starts collapsed under 1024px. The
  employee profile and Add Employee form also fill the width now instead of stopping at 848 / 733px.
- **Motion** (all 200–900ms ease-out, switched off when the system asks for reduced motion):
  sections fade up in turn, the figures count up, the attendance line draws in, and the department,
  ring and leave bars grow in.
- **Interaction:**
  - Attendance: hover, or focus it and use ← →, to read any point. The tooltip now shows that
    day's attendance %, which fixes the old headcount-on-a-percentage-chart mismatch. Period and
    department redraw the line (only Weekly · All Departments is the file's data).
  - Department Distribution: the arrows step through departments.
  - Employment Types: hover a legend row or ring segment to pick it out.
  - Leave Statistics: hover the bar or legend.
  - Details and View reports buttons now link to Departments, Leave and Report.

## Review pass · missing screens, edge cases and security

### How to sign in now

Every page needs a signed-in session. Use any work email, a password of 8+ characters, then the
code **2468**. Opening a page while signed out takes you to sign in and back to that page after.

### Screens added

| Route / place | What it is |
|---|---|
| `/forgot-password` | The Login link went nowhere. Email → "Check your email". It reads the same whether or not the address has an account, and has a 60-second resend wait |
| any unknown address | **404** page (inside the app it keeps the sidebar) |
| a page that crashes | **"This page didn’t load"** with Try again; shows only a reference, never the technical error |
| while a module opens | a loading skeleton |
| whole app fails | a plain last-resort page with Try again and the service-desk number |
| `/employee/new` | Steps 2–7 were empty: **Employment, Contact, Dependents, Bank & Payroll, Documents, Review & Submit**, each checked before you continue. The `alert()` is now a "Sent for HR approval" screen |
| sidebar footer | **Sign out** (asks first, signs out every open tab) |
| any page | after 14 minutes idle, **"Are you still there?"** with a 60-second countdown; at 15 it signs out to the Session Expired screen |
| header **Search** icon | was a dead button; now jumps to the page’s search box |

### Security fixes

| Issue found | Fix |
|---|---|
| Any page opened without signing in; `/verify` worked straight from the address bar | `middleware.ts` checks a **signed, HttpOnly** session cookie on every request (`lib/session.ts`). Editing the cookie in the browser makes it invalid |
| Unlimited password and code guesses | 5 wrong passwords lock that email for 60 s; 5 wrong codes end the attempt. The Settings 6-digit code pauses 30 s after 5 misses |
| The full email address was in the `/verify` URL (browser history, logs) | It comes from the signed cookie and is partly hidden: `d•••t@cbe.com.et` |
| `?next=` could be used to send people to another site after signing in | `safeNext()` only allows paths on this site |
| No sign-out; no idle timeout | Sign out button, and the 15-minute idle sign-out |
| Exports could carry spreadsheet formulas (a name like `=HYPERLINK(...)` runs when opened in Excel) | Every CSV goes through `lib/download.ts`, which neutralises formulas. The PDF/HTML export escapes every value and blocks scripts from loading |
| No browser security headers | `next.config.mjs` adds Content-Security-Policy, `X-Frame-Options: DENY` (no clickjacking), nosniff, Referrer-Policy, Permissions-Policy, HSTS in production, and `no-store` so the back button can’t show pages after sign-out |
| Recovery codes used `Math.random` (predictable) | `crypto.getRandomValues` |
| Uploads trusted the file name | Leave, Support and Add Employee check both the extension and the file type, refuse empty files, and keep the size limits |
| FX register let the person who entered a rate approve it | Approval is recorded for the second person (as Administration does) and logged in the run history |
| A hand-edited `cbe.preferences` in browser storage could crash every page | Each saved value is checked; bad ones fall back to the default |
| Cross-site form posts to sign-in | The auth routes reject other origins; cookies are SameSite=Lax |

### Before this goes live (can’t be done in the browser alone)

- Production login and verification use NestJS and Better Auth. Start NestJS with `NODE_ENV=production` and configure the shared `AUTH_INTERNAL_KEY`,
  `BETTER_AUTH_SECRET`, an HTTPS `AUTH_WEB_ORIGIN`, and SMTP as shown in `.env.example`.
  The development demo is limited to loopback. Use `AUTH_MODE=backend` to exercise NestJS locally.
- Every rule that matters must also be checked **on the server**: roles, maker/checker (the demo
  plays maker, reviewer and approver itself), amounts, file scanning for viruses, audit logging.
  Today the data is sample data in the browser.
- Settings › Notifications switches don’t filter the inbox yet.

## What's in round 9 · Support (2 screens, not in the Figma file)

The file has no Support screens, so this module is designed to match the rest: same header, tabs,
tables, drawers and motion.

| Route | What it is |
|---|---|
| `/support` | Help centre: search, topic chips, popular guides, browse by topic; your open requests, contacts and system status beside it |
| `/support/requests` | My requests: every request you've raised, with the conversation in a drawer |

What works:
- **Guides:** search looks in titles, summaries and steps; topic chips filter. A guide opens in a drawer
  with numbered steps, a button to the screen it's about, **Was this helpful?**, and **Still need
  help?**, which starts a request with the topic and subject filled in. A search with no results
  offers to raise a request for it.
- **Contacts:** click a phone number to copy it; emails open your mail app.
- **New request** (header, Help centre or My requests): topic, subject, priority, description and an
  optional file (up to 10 MB). The topic decides the team. Missing fields are flagged when you send.
- **Conversation:** reply, close or reopen. About six seconds after you send a request or reply, the
  demo service desk answers; a **notification** arrives in the bell even if you've gone to another
  page, and it opens the request.
- A banner on My requests points you to requests waiting for your reply.

Requests are kept for the whole visit (they survive moving between pages) and reset on reload.
`lib/data/support.ts` is sample data; nothing is sent to a real service desk.

## What's in round 8 · Notifications (4 screens)

| Route | Figma frame |
|---|---|
| `/notifications` | Notifications / Inbox / All Notifications |
| `/notifications/unread` | Notifications / Inbox / Unread |
| `/notifications/action` | Notifications / Inbox / Action Required |
| `/notifications/archived` | Notifications / Inbox / Archived |

What works:
- **The bell in every page header** is live: a purple count of unread notices, and a click opens the
  latest four with **Mark all read** and **View all notifications**. Picking one marks it read and
  opens the screen it is about (payroll approvals, change reviews, sessions…).
- **Tabs** count from the notices themselves, so the numbers change as you work.
- **Search** (⌘1 / Ctrl+1) looks in the title, message, reference and entity; **Category** and
  **Priority** narrow the list; **Reset filters** clears all three.
- **Checkboxes** (one per row, or select all) drive **Mark selected read** and **Archive selected**
  (**Restore selected** on the Archived tab).
- **Row actions:** Mark read / Mark unread · Archive, or Restore on Archived.
- **Click a row** for the full message in a drawer. Opening it marks it read. A notice that needs
  something from you has its action button (e.g. **Review run**) and **Mark as done**, which takes it
  off Action required.
- Received times follow the date and time format in Settings › Preferences.

The inbox lives in `components/notifications/notifications-store.tsx`, wrapped around the whole app
in `app/(app)/layout.tsx`, so the bell and the screens always agree. It keeps your changes while you
move between pages and resets on reload (`lib/data/notifications.ts` is sample data).

### Round 8: changed from the file, on purpose

- **Sample rows:** every tab shows the same rows at the same time (11/11/2026 · 12:30), and the Unread
  and Archived tabs show rows marked Read and Unread. Each notice now has its own time, and each tab
  shows only what belongs on it.
- **Counts:** the tabs say All 5 · Unread 3 · Action required 2 · Archived 1 with rows that don't
  match. The counts are worked out from the rows.
- **"Archived selected"** reads "Archive selected".
- **Header icon:** the file reuses the Settings gear; it's a bell here.
- **Archived rows** offer Restore instead of Mark read - Archive, which would do nothing there.
- **Mark all read** was added to the header, where the other modules have their main button.

### Round 8: worth fixing in Figma

- Notifications has no place in the sidebar; the bell is the only way in (the file highlights Settings).
- Settings › Notifications turns alert types on and off, but nothing in the file shows the inbox
  honouring it. That link isn't wired yet.

## What's in round 7 · Settings (13 screens)

| Route | Figma frames |
|---|---|
| `/settings` | Settings / Overview / Account and Workspace Readiness |
| `/settings/profile` | My Profile / Fiker Besufikad Details (+ Request change drawer) |
| `/settings/profile/requests` | My Change Requests / No Matching Records |
| `/settings/profile/review` | Profile Review Queue / Approved Phone Change |
| `/settings/preferences` | Preferences / Workspace and Readability |
| `/settings/notifications` | Notifications / Event and Email Preferences |
| `/settings/security` | Security and MFA / Enrolled Authenticator · Add Authentication Method Drawer · Change Password Drawer · Recovery Codes / Generate Recovery Set Verification Drawer |
| `/settings/security/sessions` | Sessions and Devices / Active Device List · Verification Drawer |
| `/settings/security/activity` | Security Activity / Unsuccessful Sign In |

What works:
- **Preferences change the whole app** and are saved in this browser, so they survive a reload:
  table density (Compact / Standard / Comfortable rows in every table), text size (Large makes
  everything about 12% bigger), reduce motion (turns off the animations), date and time format (used
  across Settings), rows per page, and which tab the sidebar's Settings link opens. Changes preview
  immediately; **Discard change** puts the saved look back, **Restore defaults** resets them.
- **Security & MFA:** add a method (two steps: name, then a 6-digit code), make one primary, remove
  one (with a warning if it's your last); change password (strength meter, match check, 12+
  characters, code); generate 10 recovery codes (copy or download); end one session, or all others
  after a code. Every action appears in **Security activity** (search, status filter, export,
  details). The demo code is **246810**; nothing is sent.
- **My profile:** **Request change** edits phone, address, emergency contact and preferred name, shows
  before → after and goes to HR. Your request shows in **My change requests**; **Review queue** lets HR
  approve or reject (a note is required to reject). Approving your own request updates your profile.
- **Notifications:** in-app and email switches per event group (approvals and security alerts are
  required and locked on), and the optional email cadence, with Save / Discard / Restore defaults.

Preferences are the only thing saved; the rest is sample data in `lib/data/settings.ts` and resets
on reload.

### Round 7: changed from the file, on purpose

- **Overview figures:** the file says 86 MFA gaps and "12 profile changes awaiting review" next to
  "Profile changes to review 32". MFA gaps are counted from the Administration accounts and the review
  count from the review queue, so they agree.
- **Profile:** every row reads "Department / branch · Operations · Juba Head Office"; each row is its
  own field.
- **Review queue:** the row is "Sample employee 0011"; requests come from named staff.
- **Notifications:** the email destination is `samuel@ss.example.invalid`, a placeholder; it uses the
  work email on the profile.
- **Two drawers had no content in the file** (Sessions verification, Recovery codes verification):
  both use the same 6-digit code step as Add method.
- **Account recovery** shows "Account access · Assigned entity" (copied from the Overview); kept, with
  the recovery-code status under it.

## What's in round 6 · Administration (31 screens)

| Route | Figma frames |
|---|---|
| `/administration` | Overview / Access and Control Posture |
| `/administration/access` | Access / Workforce Accounts · Samuel Solomon Account Details Drawer · Propose Account Access Change Drawer |
| `/administration/access/roles` | Roles and Permissions / Payroll Preparer Matrix |
| `/administration/workflows` | Workflows / Approval Routes · Leave Approval Route Revision Drawer |
| `/administration/workflows/reviews` | Workflows / Pending Change Reviews · Change Reviews / Leave Request Before and After Drawer |
| `/administration/parameters` | Leave Rules / Current Policy Snapshot · Policy Revision Drawer |
| `/administration/parameters/tax` | Tax Bands and Relief / Current PAYE Snapshot · Progressive Band Revision Drawer |
| `/administration/parameters/social` | Social Contributions / Pension and NSIF Rates · Pension Revision Drawer, Cancel and Submit for Review buttons |
| `/administration/parameters/allowances` | Grade Allowances / Current Allowance Structures · Allowance Revision Drawer |
| `/administration/parameters/overtime` | Overtime Premium Rates / Current Multipliers · Multiplier Revision Drawer |
| `/administration/parameters/holidays` | Public Holiday Calendar / Holiday Entry · Revision Drawer |
| `/administration/parameters/fx` | Currencies and FX Source / Current Policy · Revision Drawer |
| `/administration/organisation` | Organization / Unit Directory · Add Unit Drawer |
| `/administration/system` | System / Read Only Audit Log |
| `/administration/system/security` | Security and MFA / Session Policy Summary · Session Policy Revision Drawer |
| `/administration/system/templates` | System / Notification Templates |
| `/administration/system/backup` | Backup and Recovery / Schedule and Job History · Backup Policy Revision Drawer |

**How changes work (maker / checker):** every Propose / Add / Edit opens a revision drawer showing
each changed field before → after, an effective date (not in the past) and a reason (10–200
characters). **Submit for review** puts it in **Workflows › Change reviews** (the header's
**Review change · N** counts them) and nothing changes yet. **Compare** shows the change; **Approve &
apply** applies it everywhere, **Reject** needs a decision note. You can't approve your own change, so
the demo approves it as Martha · Internal Control and says so. Only one open change per item, so two
reviews can't overwrite each other. Every action is written to the read-only **Audit log**.

Try: propose a new PAYE band in **Parameters › Tax bands** (the bands must join up and only the last
can be open), approve it in **Change reviews**, and the snapshot and its version history update.

Also works: account search, department / MFA filters (Overview's "Inspect" and "View team" open it
filtered) and **Export visible scope**; the permission matrix (click a grant to change it; one role
can't both prepare and verify payroll); route checks (reviewer ≠ approver); the unit directory with
type filter and edit; template editing with a live preview and unknown-placeholder check (saving makes
a new version); **Simulate backup** (a running job that finishes) and job details.

Nothing is saved yet: `lib/data/admin.ts` is sample data and resets on reload.

### Round 6: changed from the file, on purpose

- **Sample rows:** accounts repeat "Samuel Solomon · Administrator" four times, and the department,
  unit, audit and route tables have one row each. There are 36 accounts, 7 departments, 12 units,
  6 routes and a real audit trail.
- **Figures:** the file's counts disagree (MFA gaps 86, 43 and 87; "Changes awaiting review 1" next
  to "(0)"; "205 items"). They are all counted from the same lists.
- **Permission matrix:** the file shows "Enrolled" in the grant column (copied from MFA). It shows
  Granted, Scoped or Not granted, and you can change them.
- **Revision drawers:** several are copies of others (the Holiday drawer has the FX fields; the Pension
  drawer has "Expiry policy"; the band editor's third row repeats the first). Each drawer edits its own
  parameter. The header icon is a shield, not the Leave calendar.
- **Labels:** "Effective Data" reads "Effective date"; Security's title "Read-only audit log" reads
  "Session & MFA policy".
- **Policy values** are the file's and still illustrative: PAYE 0 / 5 / 10%, NSIF 4% / 8%, overtime
  1.5× / 2×. Note that Payroll (round 5) has its own fixture rates; wiring the approved values from
  here into the payroll calculation is the next step once the backend exists.

## What's in round 5 · Payroll (18 screens)

| Route | Figma frame |
|---|---|
| `/payroll` | Payroll / Overview / November 2026 Run Readiness |
| `/payroll/run` | Payroll / Run Inputs and Exceptions / Blocking Payment Details |
| `/payroll/run/register` | Payroll / Pay Register / Employee Earnings and Deductions |
| `/payroll/run/variance` | Payroll / Variance / No Matching Records |
| `/payroll/run/verification` | Payroll / Verification / Blocking Source Exceptions |
| `/payroll/run/approvals` | Payroll / Approvals / Draft Run Summary |
| `/payroll/run/outputs` | Payroll / Outputs / Approval Required and Payment Not Initiated |
| `/payroll/inputs` | Payroll / Inputs / Current Employee Compensation |
| … Inspect on a row | Payroll / Compensation / Amina Musa Payroll Detail Drawer |
| `/payroll/inputs/overtime` | Payroll / Overtime / Pending Ordinary Overtime |
| `/payroll/inputs/recurring` | Payroll / Recurring Deductions / Approved and Pending Items |
| `/payroll/inputs/arrears` | Payroll / Arrears / No Actions Recorded |
| `/payroll/inputs/unpaid-leave` | Payroll / Unpaid Leave / Awaiting Import |
| `/payroll/inputs/settlements` | Payroll / Settlements / No Actions Recorded |
| `/payroll/statutory` | Payroll / Statutory / NRA PAYE Summary |
| `/payroll/statutory/nsif` | Payroll / Statutory / NSIF Contribution Summary |
| `/payroll/payslips` | Payroll / Payslips / No Matching Records |
| `/payroll/fx` | Payroll / FX Register / Approved USD to SSP Rate |

**Try the whole run, start to finish:**
1. **Payroll runs › Inputs & exceptions** lists the blockers: 3 staff with no bank account, an
   overtime claim and a salary advance waiting for review, and unpaid leave waiting for import.
   **Resolve** each one (type an account number or use the HR record; **Review** › Approve or Reject;
   **Import**). The counts in the menus and on Overview go down as you go.
2. **Approvals › Submit for review** (it stays disabled until nothing is blocking).
3. **Verification:** tick the three confirmations › **Confirm verification**.
4. **Approvals › Approve payroll** (or **Return for correction** with a reason, which starts version 2).
5. **Outputs:** generate the bank file, GL summary and statutory schedules (each downloads a CSV) and
   **Publish** payslips. Record the bank's payment reference.
6. **Payslips** now lists everyone; **View** opens a printable payslip. **Statutory › Confirm
   remittance** takes the receipt reference.

Also works: every figure, the department table, the register, PAYE / NSIF and the variance are worked
out from the inputs, so approving an input changes them all at once. Changing anything while In review
sends the run back to Draft as a new version; once Verified, inputs lock until the run is returned. Add
input / deduction works on every input list (hours × 3,000 for overtime; days × basic ÷ 22 for unpaid
leave). The FX register takes a new rate that a second step must approve; approving it supersedes the
old one and the run uses it.

Nothing is saved yet: `lib/data/payroll.ts` is sample data and resets on reload.

### Round 5: changed from the file, on purpose

- **Sample rows:** every table repeats Amina Musa · G3, and readiness checks repeat one issue three
  times. There are 112 staff (the file's "Page 2 of 16" at 7 a page) on the file's G3 figures and
  five other grades, and three different staff are missing bank details.
- **Figures:** the file's overview figures (1,430,250,000 gross for 1,500 staff) don't add up with its
  rows. Every figure here is the sum of the register, so the checks balance.
- **Tax and contributions** are fixtures, as the file labels them: illustrative PAYE bands and NSIF
  8% / 17% on basic. Replace them with the real NRA and NSIF rules.
- **Pay register:** the column after Basic is headed "Next action" but holds housing; it reads
  "Allowances" (all four allowances).
- **Payroll detail drawer:** it shows housing 50,000 and transport 60,000 while the table shows
  260,000 and 25,000 for the same person; the drawer uses the table's figures.
- **PAYE table:** it has an unlabelled column; it shows Gross, Taxable and PAYE.
- **Run status:** the Overview shows step 2 (In review) while Approvals says Draft; the run starts at
  Draft and both screens follow it.
- **FX:** the Overview says "SSP - USD at 3,000" while the register's approved rate is 3,200. The
  Overview reads the register, so it says 3,200; 3,000 is kept as the superseded July rate.
- **Approved / pending items:** the Recurring Deductions rows all reuse reference SS-OT01; each has
  its own reference.

### Round 5: worth fixing in Figma

- "Record external payment refrence" is misspelled.
- The Statutory figures say "Not confirmed" without a way to confirm; a Confirm remittance button was
  added.

## What's in round 4 · Report (6 screens)

| Route | Figma frame |
|---|---|
| `/report` | Report / Library / Workforce Reporting Snapshot |
| `/report/custom` | Report / Custom Reports / Builder before Preview, and Department Preview Results |
| `/report/schedules` | Report / Schedules / Recurring Reports |
| … New schedule, Edit, or a row | Report / Schedules / Create Schedule Drawer |
| `/report/exports` | Report / Export History / Generated Exports |

What works:
- **Create Report** (or press **N**) opens a blank builder with the name field focused.
- **Library:** figures count up; the snapshot period (Year to date, This quarter, This month) redraws the
  table; any column header sorts it; hovering a row shows each figure's share of its column. The
  library has search (⌘1), a category filter, sorting and pages. **Open** (or a row) opens the report
  in a side panel where period and grouping can change, and **Export report** downloads it (CSV or
  Excel; PDF opens a print-ready page) and records it in Export history.
- **Custom reports:** subject, group by, measures (ticks animate) and order. **Preview report** runs it
  (a short loading state), then the preview follows every change. **Save** adds it to Saved
  definitions (or **Update** once saved); **Open** on a saved one loads it back; **Open full report**
  opens the side panel. Name and at least one measure are checked.
- **Schedules:** All / Active / Paused switch; **New schedule** and **Edit** open the drawer (date
  can't be in the past; recipients from the staff list or any email); **Pause / Resume**; **Run now**
  shows a spinner, then marks it delivered and adds the file to Export history; **Recipients** lists
  who gets it, with Delete schedule.
- **Export history:** search, filter by status or format, sort; **Download** rebuilds the file;
  failed exports offer **Retry**.

Nothing is saved yet: `lib/data/report.ts` is sample data and resets on reload.

### Round 4: changed from the file, on purpose

- **Sample rows:** the snapshot repeats "Operations / Finance / Human resources · 242 · 236,250,000",
  the preview repeats "300 · 266,250,000", nine schedules are all "Monthly payroll pack" and three
  exports are all "Payroll verification". Each row has its own figures here, built from the file's
  ratios (deductions 16.4% of gross; liability 20,000 SSP a leave day).
- **Header:** the Library screen's title says "Leave" and every Report screen uses the Leave calendar
  icon. It says "Report", with a report icon.
- **Builder:** the measures list is labelled "Group by" a second time; it reads "Measures". The
  file's example picks the Payroll subject but names it "Department leave position"; kept as drawn.
- **Export status:** a finished export shows "Active"; here it is Completed or Failed.
- **Schedule drawer:** there is no way to set recipients in the file; a Recipients section was added.

### Round 4: worth fixing in Figma

- The preview line says "5 rows · preview shows first 8" over a 4-row table.
- The figures say "Employees in scope 1,500 / 3480" while the Employee screens say 3,484.

## What's in round 3 · Leave (7 screens)

| Route | Figma frame |
|---|---|
| `/leave` | Leave / Overview / Workforce Availability and Balances |
| `/leave/requests` | Leave / Requests / Request List |
| … View on a row | Leave / Requests / Pending Manager Request Details Drawer |
| … New Request | Leave / Requests / Apply for Leave Drawer |
| `/leave/balances` | Leave / Balances / Annual Leave Balances |
| `/leave/calendar` | Leave / Calendar / November 2026 |
| `/leave/records` | Leave / Records / Leave Register |

What works:
- **All Department** in the header narrows every tab to one department.
- **Requests:** search, filter, sort and pagination. View (or click a row) opens the details drawer.
  Its buttons move a request along the route: **Approve & Send to HR**, then **Approve**, or
  **Reject** at either step. The change shows straight away in Calendar and Records.
- **New Request:** a full form. It finds employees, counts working days, checks the dates, counts
  the reason to 200 characters and takes a file by click or drag & drop (type and 50 MB checked).
  Submitting adds the request to the top of the list and shows a confirmation.
- **Balances:** low balances show in red; Details opens a drawer with the split and the employee's
  annual requests; **Export Balance** downloads a CSV of what's on screen.
- **Calendar:** month arrows (slide animation), Today, leave-type chips to show or hide types,
  "+N more" opens the day's full list, any card opens its request.
- **Records:** every request including rejected and cancelled; **Export Register** downloads a CSV.
- **Overview:** Review, Prepare and Inspect open the matching tab already filtered; View team opens
  the employee directory for that department.

Like rounds 1–2, nothing is saved yet. `lib/data/leave.ts` is sample data and resets on reload.

### Round 3: changed from the file, on purpose

- **Sample rows:** every request row is LV-026 · Bereket Daniel Gizachew, and every balance row is the
  same too. The rows use the directory's employees with different dates, types and statuses.
- **Calendar dates:** the file puts the 12th on a Monday, but 12 November 2026 is a Thursday, and its
  last row skips the 4th. The grid follows the real calendar.
- **Balance maths:** the file's row shows 23.5 credited − 14 taken − 0 reserved = 12.5 available.
  It should be 9.5, so Available is calculated.
- **Annual leave bar:** the coloured lengths don't match the day counts (172 / 43 / 21,091). The bar is
  sized from the counts, with a minimum so the small parts still show.
- **Needs attention:** the grey lines under each item are copied from other screens ("New hire added
  to Engineering dept…"). They describe each item instead.
- **Records button:** it says "Export Balance" (copied from Balances); here it says "Export Register".
- **Coverage table:** one row is repeated three times; the other departments are sample figures.

### Round 3: worth fixing in Figma

- The Overview's figures don't agree: "Annual days available 22,092" vs "Available balance 21,091 days".
- The Apply form's Reason placeholder says "Describe yourself...".
- The approval route's first step is "Sample employee 0008".

## What's in round 2 · Employee (12 screens)

| Route | Figma frame |
|---|---|
| `/employee` | Employee / Directory / Default and Row Actions Open (⋮ on a row: View, Edit, Delete) |
| `/employee?department=Operations` | the directory narrowed to one department (from a department card's View) |
| `/employee/departments` | Employee / Departments / Department Cards |
| `/employee/organization` | Employee / Organization / Leadership Chart: works like a design canvas. Press anywhere and drag to move it (a wheel or trackpad scrolls it), Ctrl / ⌘ + scroll zooms around the pointer, − / + / % zoom, the target button fits it, arrow keys move it. Press a person card and drag it onto another department to move them (Undo, Reset chart); a plain click still opens the profile. See More opens the rest of a column |
| `/employee/new` | Employee / Add Employee / Personal Information, with Subsidiary and with Birth Details |
| `/employee/profile` | Employee / Fiker Besufikad Profile / Summary |
| `/employee/profile/details` | … Profile / Personal and Contact Details |
| `/employee/profile/pay` | … Payroll / Compensation Menu Open and Published Monthly Summary |
| `/employee/profile/documents` | … Documents / Contract Identification and Guarantor |
| `/employee/profile/activity` | … Activity / Timeline |

For the prototype, **View** on every row (and every person in the chart) opens Fiker Besufikad's
profile, the one the file designs in full. `employeeHref()` in `lib/data/employees.ts` is the one
place to change when profiles come from an API. Old `/employee/emp-001/...` links redirect here.

Works in the browser: search (⌘1 / Ctrl+1), filter, sort (Sort by or click a column header),
row selection, pagination with rows per page, delete with a confirm, department add / rename / delete,
the payroll eye toggle, collapsible profile sections, payslip and document preview dialogs, and
the Add Employee form's required-field checks. Nothing is saved yet: `lib/data/employees.ts` is
sample data, same as round 1.

### Round 2: changed from the file, on purpose

- **Sample rows:** the directory repeats one row (Bereket Daniel Gizachew) eight times. The rows use the
  other names from the Employee screens instead, with staff IDs EMP-001 to EMP-014.
- **Photos:** the file uses stock photos. Avatars show initials until staff photos exist (`src` on `Avatar`).
- **Departments:** Finance and Accounting appears twice; shown once (7 cards).
- **Organization chart:** the file's third row is one placeholder card ("Dagim Misrak") repeated 12 times;
  it lists each department's people from the directory instead. "Chef" is spelled "Chief".
- **Profile tab:** every row reads "Department / branch · Operations · Juba Head Office", and Contact
  Details is listed three times. It shows the profile's own fields, in one Contact Details section.
- **Pay & Leave:** the file has two versions (a left menu, and a Payroll | Leave switch). This uses the
  left menu: Compensation shows the six-column summary, Pay slips the four-column list, Leave the balance.
- **Page description** ends mid-sentence in the file ("…and organizational"); it ends "…organizational structure."

### Round 2: kept as drawn, worth fixing in Figma

- The Add Employee step list ends with "Transfer Summary" four times (steps 5 to 8).
- Every Add Employee field uses the same person icon.
- Only step 1 of Add Employee is designed; steps 2 to 8 show a holding panel.
- Fiker's profile says she reports to "Bereket Daniel - Operations Manager" while the chart makes
  Bereket Daniel the Chief Technology Officer.
- The activity feed mentions `james@alignui.com`, a library placeholder address.

`lib/auth.ts` and `lib/data/overview.ts` are stand-ins. Swap them for real API calls; the components only read their shapes.

## Tokens

`tailwind.config.ts` holds the Align UI tokens bound in the file, under their Align UI names
(`bg-bg-weak-50`, `text-text-sub-600`, `ring-stroke-soft-200`, `text-label-sm`, …).
`primary-base` is CBE purple `#9F338E`, not Align UI's blue.

## Not exact yet

- **Sign in / Verify button:** the file uses a #6B1870 base under two image layers; this is a CSS gradient stand-in.
- **Showcase cards:** the hatch pattern, background grid and the blur on the back two cards are close matches, not exports. Their icons come from another icon set in Figma, so Remix equivalents stand in.
- **custom-md shadow:** only the outer layer of the file's 8-layer stack.
- **Employment Types ring:** drawn from the legend shares (32 / 46 / 20). The file's arcs and counts don't agree with each other.
- **Copy kept as designed, worth fixing:** "Session expiration notice and sign-in action" is placeholder text; "KES" sits beside South Sudan payroll; the attendance tooltip shows a headcount (3,484) on a percentage chart.
