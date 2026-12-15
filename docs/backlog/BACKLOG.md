# GI backlog for Azure Boards

Built from [RELEASE_NOTES.md](../RELEASE_NOTES.md) on 2026-12-02: **31 Product Backlog Items** and **139 Tasks**. Done work is marked Done; work the release notes name as not built yet is New / To Do.

**Dates** are the Phoenix dates in the release notes: start = the day the work first appears, finish = the day it was finished. **Effort** is an estimate in hours of what a developer would need for each task by hand; the real time was not tracked. Total: 647 h done, 42 h open.

Import: Azure Boards > Work items > Import Work Items > choose `azure-backlog.csv`. Each Task row sits under the PBI above it (Title 1 = PBI, Title 2 = Task). Tags: `GI` plus the area. Task columns: Start Date, Finish Date, Original Estimate, Completed Work, Remaining Work (hours); PBI column: Effort (total hours of its tasks). The date and effort are also written in each Description, so they are kept if a column has to be removed because your process doesn't have that field.

## Foundation

### PBI: Requirements, data model and UI mockups (Done, 36 h)

URD v0.1 to v0.10 with the decisions recorded (Oracle as the issue source, MariaDB, stock = starting count + deliveries - issues, layout by device type, unregistered garments). Data model review with 10 schema fixes. Started 2026-10-19.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Write the URD (v0.1-v0.10) and the build plan | Done | 2026-10-19 | 2026-11-18 | 24 h |
| Record open questions in docs/TODO.md | Done | 2026-10-21 | 2026-10-21 | 2 h |
| Add the UI mockups and the Broadsheet design system | Done | 2026-10-19 | 2026-10-19 | 2 h |
| Data model review: app_user, DATETIME(6), real foreign keys, delivery_correction, audit_log, correction reasons as ENUM | Done | 2026-10-21 | 2026-11-18 | 8 h |

### PBI: Stock ledger as the only way stock changes (Done, 32 h)

Every stock change is a ledger entry; a nightly check confirms stock equals the sum of its ledger. Delivered 2026-11-18.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Schema migrations and reference data (sizes, colors, garment types, locations) | Done | 2026-11-18 | 2026-11-18 | 8 h |
| Ledger-based stock updates for deliveries, issues, counts and corrections | Done | 2026-11-18 | 2026-11-18 | 16 h |
| Nightly ledger check (stock = sum of ledger) | Done | 2026-11-18 | 2026-11-18 | 4 h |
| Garment units: gowns and hoods in pieces, boots in pairs | Done | 2026-11-20 | 2026-11-20 | 4 h |

### PBI: Python backend and a web page without a build step (Done, 74 h)

Company CI builds from a Python base image, so no Node.js anywhere: backend rewritten in Python (FastAPI, SQLAlchemy Core, PyMySQL); web page in plain HTML, CSS and JavaScript modules. API and screens unchanged. Delivered 2026-11-19.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Rewrite the backend in Python (FastAPI) | Done | 2026-11-19 | 2026-11-19 | 32 h |
| Rewrite the web page as plain HTML/CSS/JS (no React, no build step) | Done | 2026-11-19 | 2026-11-19 | 32 h |
| Port the backend tests to pytest | Done | 2026-11-19 | 2026-11-19 | 6 h |
| Check every screen against the previous version (laptop and phone) | Done | 2026-11-19 | 2026-11-19 | 4 h |

### PBI: Database set-up and migrations (Done, 12 h)

Migrations run by themselves at start-up under a database lock. Base schema consolidated into 001_schema.sql and 002_reference_data.sql (drop and re-create, 2026-11-23 and 2026-11-24); an older database is refused at start-up with a clear message. Later migrations 003-007 need no drop.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Automatic migrations under a MariaDB lock | Done | 2026-11-19 | 2026-11-19 | 4 h |
| Consolidate the schema into two base files | Done | 2026-11-23 | 2026-11-24 | 4 h |
| Refuse a database set up by an older GI version | Done | 2026-11-23 | 2026-11-23 | 3 h |
| Document the drop / re-create steps for the owner | Done | 2026-11-23 | 2026-11-24 | 1 h |

## Deployment

### PBI: One Docker image on the company Kubernetes, deployed by Azure DevOps (Done, 44 h)

GI ships as one image (API + web page) built from the root Dockerfile on the company Python base image, deployed by deploy/azure-pipelines.yml to the company Kubernetes with the on-premise MariaDB. Passwords only in secret pipeline variables -> Secret gi-secrets. Delivered 2026-11-19.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Dockerfile on the company Python base image (PYTHON_IMAGE, PIP_INDEX_URL, proxy, company CA) | Done | 2026-11-19 | 2026-11-19 | 6 h |
| Azure pipeline: build and push in two steps (Docker@2) | Done | 2026-11-19 | 2026-11-19 | 4 h |
| Kubernetes manifests, ConfigMap and Secret gi-secrets from secret variables | Done | 2026-11-19 | 2026-11-19 | 6 h |
| Port 8000 and user 1000, read-only filesystem (company Kubernetes / Istio) | Done | 2026-11-19 | 2026-11-19 | 2 h |
| Two replicas: import and migrations under a MariaDB lock, clean shutdown | Done | 2026-11-19 | 2026-11-19 | 8 h |
| Start without MariaDB: liveness OK, readiness 503 with the reason, retry in the background | Done | 2026-11-19 | 2026-11-19 | 4 h |
| Docker Compose for the test environment, with backup script | Done | 2026-11-19 | 2026-11-19 | 6 h |
| Deployment SOP and Kubernetes deployment guide | Done | 2026-11-19 | 2026-11-19 | 8 h |

### PBI: CI: frontend checks before the image build (Done, 5 h)

A Test stage in deploy/azure-pipelines.yml runs the frontend checks (Node.js 22 via NodeTool@0); if one fails the image is not built or deployed. Results in the run's Tests tab. Delivered 2026-11-30.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Add the Test stage before Build | Done | 2026-11-30 | 2026-11-30 | 3 h |
| Publish the test results to the Tests tab | Done | 2026-11-30 | 2026-11-30 | 1 h |
| Document what to do when agents cannot reach nodejs.org | Done | 2026-11-30 | 2026-11-30 | 1 h |

### PBI: Online demo on GitHub Pages (Done, 12 h)

The real web page in read-only demo mode with recorded responses, at https://hltsai9.github.io/GI/. The user can be switched to see each role.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Pages workflow and recorded demo data (frontend/demo-data) | Done | 2026-11-18 | 2026-11-19 | 4 h |
| Demo mode: read-only, refuses every change | Done | 2026-11-19 | 2026-11-19 | 3 h |
| Choose the user in the demo (Settings > This device) | Done | 2026-11-20 | 2026-11-20 | 2 h |
| Fix: demo stopped updating (script check parses .mjs copies) | Done | 2026-11-30 | 2026-11-30 | 2 h |
| Publish the user-flows page at /flows/ | Done | 2026-12-02 | 2026-12-02 | 1 h |

### PBI: Backend tests in the company pipeline (New, 7 h)

The backend tests (about 8 s) need a throwaway MariaDB next to them, and one test needs changing to run without MariaDB's root user.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Throwaway MariaDB service in the Test stage | To Do | - | - | 4 h |
| Change the test that needs the MariaDB root user | To Do | - | - | 2 h |
| Publish the backend results to the Tests tab | To Do | - | - | 1 h |

## Receive

### PBI: Receive a delivery (floor staff) (Done, 34 h)

Floor staff type what came off the truck and post it; stock goes up at once. Size x color grid with every size and color in a fixed place, pinned garment / location / color header, Enter moves to the next box. A retry never double-posts. Page title "Off truck".

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Post a delivery (idempotency key, never double-posted) | Done | 2026-11-18 | 2026-11-18 | 8 h |
| Size x color grid entry with Enter to the next box | Done | 2026-11-24 | 2026-11-24 | 12 h |
| Fixed positions for every size and color; pinned header while scrolling | Done | 2026-11-24 | 2026-11-24 | 4 h |
| Draft kept when switching garment, location or mode, and across a reload | Done | 2026-11-24 | 2026-11-24 | 4 h |
| Totals per unit and a button per garment / location already typed | Done | 2026-11-20 | 2026-11-24 | 4 h |
| Tapping a box selects its number so typing replaces it | Done | 2026-11-30 | 2026-11-30 | 2 h |

### PBI: Fix or void a past delivery (Receive > History) (Done, 24 h)

Open a delivery, type the right quantities (changes listed as "10 -> 12, +2" with the stock effect), one Save correction (HIS-02, HIS-03). Void takes the whole delivery out of stock. Admin can delete a test delivery completely.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Correct a delivery (difference only) and void it | Done | 2026-11-18 | 2026-11-18 | 8 h |
| Type quantities instead of -/+; list the changes; one Save correction | Done | 2026-12-02 | 2026-12-02 | 6 h |
| Confirmation in the app's own panel (browser confirm() blocked on some phones) | Done | 2026-11-30 | 2026-11-30 | 4 h |
| Admin: delete a test delivery and recalculate stock (audited, migration 005) | Done | 2026-11-30 | 2026-11-30 | 6 h |

### PBI: Site option: "One line at a time" (admin) (Done, 10 h)

Settings > Options (admin only) has a switch for line-by-line entry in Receive > New delivery. Off by default: only the size x color grid. Stored in app_option (migration 007), every change audited (RCV-09).

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Table app_option (migration 007) and audit of changes | Done | 2026-12-02 | 2026-12-02 | 2 h |
| PUT /api/options, admin only | Done | 2026-12-02 | 2026-12-02 | 2 h |
| Settings > Options section with the switch | Done | 2026-12-02 | 2026-12-02 | 3 h |
| Hide the Entry choice in Receive when the option is off | Done | 2026-12-02 | 2026-12-02 | 1 h |
| Tests: off by default, admin only | Done | 2026-12-02 | 2026-12-02 | 2 h |

### PBI: UX plan phase 2: faster deliveries (remaining items) (New, 18 h)

Not built yet from phase 2 of docs/UX_PLAN.md.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| 2.2 Usual sizes and colors first | To Do | - | - | 8 h |
| 2.3 Review screen before posting | To Do | - | - | 6 h |
| 2.4 "My location" per phone | To Do | - | - | 4 h |

## Stock

### PBI: Stock summary per location (Done, 16 h)

Stock > Summary shows P1 and P2 per garment, each with today's in and out, plus the unregistered count; no total and no days of cover (STK-01). Reorder lists items below minimum, most urgent first. Numbers refresh every minute.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| P1 / P2 side by side with today's in (blue) and out (pink) | Done | 2026-11-20 | 2026-11-30 | 6 h |
| Remove the total and the days-of-cover estimate (STK-01) | Done | 2026-11-30 | 2026-11-30 | 1 h |
| Reorder table with column titles, most urgent first | Done | 2026-11-20 | 2026-11-20 | 3 h |
| Unregistered count per location and the warning | Done | 2026-11-20 | 2026-11-20 | 2 h |
| Refresh the numbers on screen every minute; Summary "out" matches the Daily grid | Done | 2026-11-30 | 2026-11-30 | 4 h |

### PBI: Stock grid and minimums (Done, 23 h)

Stock > Grid by size and color with below / close-to-minimum marks. Minimums are typed: one item in its sheet, or many at once in Minimums mode, saved in one request and one transaction (PUT /api/stock/minimums; GRD-03, GRD-07).

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Hide empty sizes and colors, with "Show all" | Done | 2026-11-24 | 2026-11-24 | 4 h |
| Full column names; marks for below and close to minimum | Done | 2026-11-24 | 2026-11-24 | 3 h |
| Item details in a bottom sheet on phones | Done | 2026-11-24 | 2026-11-24 | 4 h |
| Type a minimum in the sheet with one Save | Done | 2026-12-02 | 2026-12-02 | 2 h |
| Minimums mode: type many, changes listed, one bulk save (all or nothing, audited) | Done | 2026-12-02 | 2026-12-02 | 10 h |

## Trends

### PBI: Trends over time and breakdown (Done, 19 h)

Stock, deliveries and issues over 7 / 14 / 30 / 90 days, P1 and P2 shown separately in every chart, with an instant hover read-out. Delivered per day in Breakdown; issued bars in pink.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Charts with instant hover / tap read-out | Done | 2026-11-19 | 2026-11-19 | 6 h |
| P1 and P2 in every chart (byLocation in the API) | Done | 2026-11-20 | 2026-11-20 | 8 h |
| Move Delivered to Breakdown; issued charts in pink | Done | 2026-11-20 | 2026-11-20 | 3 h |
| Same spacing under the title on every page | Done | 2026-11-20 | 2026-11-20 | 2 h |

### PBI: Trends daily grid (Done, 13 h)

For one garment and location: delivered (+) and issued (-) per size and color on one day, with totals; day navigation and Today. Totals name the location and include hidden sizes and colors.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| API: /api/stock/grid with day or days adds delivered and issued | Done | 2026-11-20 | 2026-11-20 | 4 h |
| Daily grid view with previous / next day, date field and Today | Done | 2026-11-20 | 2026-11-20 | 6 h |
| Totals per location, including sizes and colors hidden in Settings | Done | 2026-11-30 | 2026-11-30 | 3 h |

## Counts

### PBI: Starting count and full count (admin only) (Done, 22 h)

The starting count with an as-of time sets stock at go-live; later deliveries are kept and later issues applied. A full spot check resets the Unregistered count. Only an admin can use Settings > Full count (DQ-06, ADJ-05); the server refuses everyone else.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Starting count with an as-of cut-off | Done | 2026-11-18 | 2026-11-18 | 8 h |
| Full spot check clears the location's Unregistered count | Done | 2026-11-18 | 2026-11-18 | 3 h |
| Full count restricted to admin in the UI and on the server | Done | 2026-12-02 | 2026-12-02 | 4 h |
| Admin: reset a location's starting count (audited) | Done | 2026-11-30 | 2026-11-30 | 5 h |
| Fix: full count could not be saved on phones (app confirmation panel) | Done | 2026-11-30 | 2026-11-30 | 2 h |

### PBI: Correct stock as a grid (Done, 15 h)

Settings > Correct stock: choose garment and location, GI's number in grey in each box, type only what differs, changes listed, one reason for all, one confirmed save (ADJ-02). Never changes the Unregistered count.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Grid with GI's number as a placeholder; changed boxes marked | Done | 2026-12-01 | 2026-12-01 | 6 h |
| Changes list with remove, across garments and locations | Done | 2026-12-01 | 2026-12-01 | 4 h |
| One reason (note for Other) and one confirmed save | Done | 2026-12-01 | 2026-12-01 | 3 h |
| Recent corrections: latest 5 with Show more, starting counts left out | Done | 2026-11-24 | 2026-11-24 | 2 h |

## Import

### PBI: Issue import from Oracle (Done, 40 h)

Issues come from the Oracle issue table (STATE = EMPLOYEE GOWN ISSUE). INSERT_TIME is Phoenix time; RECTIME is not used. Each run reads from the newest scan minus 24 h (ORA-03); each scan counts once (ORA-02); a daily 3-day sweep alerts on late records. Mock source for testing.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Oracle source and a mock generator (same data on every replica) | Done | 2026-11-18 | 2026-11-19 | 16 h |
| Read from the newest scan minus ORACLE_LOOKBACK_HOURS (ORA-03) | Done | 2026-11-23 | 2026-11-23 | 8 h |
| Daily 3-day sweep with an alert for late records | Done | 2026-11-18 | 2026-11-18 | 4 h |
| Time check: flag scan times in the future (ORA-13) | Done | 2026-11-18 | 2026-11-23 | 2 h |
| Each scan once (barcode + INSERT_TIME); trim padding spaces from barcodes | Done | 2026-11-18 | 2026-11-20 | 4 h |
| Unmapped values held until mapped; GOWN / OTHER / OTHER to the unregistered bucket | Done | 2026-11-18 | 2026-11-18 | 6 h |

### PBI: Upload an Oracle export (CSV) in Settings > Import (Done, 31 h)

Until Oracle is reachable, an admin uploads the issue export. The whole file is checked first; rows already in GI are skipped; the import runs in the background with progress. ISSUE_SOURCE=csv.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Upload with a check of the whole file first (problem lines listed) | Done | 2026-11-20 | 2026-11-20 | 8 h |
| Background import with progress saved every 500 rows | Done | 2026-11-20 | 2026-11-20 | 8 h |
| Skip rows already in GI; overlapping files are safe | Done | 2026-11-20 | 2026-11-20 | 3 h |
| Accept Oracle date formats with seconds | Done | 2026-11-20 | 2026-11-20 | 3 h |
| Refuse barcodes damaged by Excel (scientific notation with a sign); accept real ones like 996000027999E030 | Done | 2026-11-20 | 2026-11-24 | 3 h |
| Keep barcodes exact: spaces, quotes, case (migration 005) | Done | 2026-11-20 | 2026-11-20 | 6 h |

### PBI: Barcode master (Done, 35 h)

GI keeps the latest row per barcode (ORA-14) and uses it to decide repeated scans (ORA-15) and fill empty values; scans it cannot decide wait. Large files are saved in the background in batches; the daily Oracle read takes only new rows.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Latest row per barcode; ties not used and listed; rows without RECTIME count as oldest | Done | 2026-11-24 | 2026-11-25 | 8 h |
| Decide repeated scans and fill empty type / color / size | Done | 2026-11-24 | 2026-11-24 | 10 h |
| "Waiting for the barcode master" list, re-decided after every upload | Done | 2026-11-24 | 2026-11-24 | 4 h |
| Upload in the background, 2,000 rows per batch, with progress (238,000 rows tested) | Done | 2026-11-24 | 2026-11-24 | 8 h |
| Daily read of only new rows (BARCODE_MASTER_LOOKBACK_HOURS); Read from Oracle now | Done | 2026-11-24 | 2026-11-24 | 4 h |
| Setting renamed to ORACLE_BARCODE_MASTER_TABLE | Done | 2026-11-24 | 2026-11-24 | 1 h |

### PBI: Oracle value mapping and reference values (Done, 16 h)

Settings > Oracle values maps each Oracle value to GI's; held rows are released when all four values are mapped. Values are compared without case or surrounding spaces. New sizes and colors added.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Map values; clear result message under the row | Done | 2026-11-18 | 2026-11-20 | 6 h |
| Treat "White" and "WHITE" as the same (migration 004 clean-up) | Done | 2026-11-25 | 2026-11-25 | 6 h |
| Locations named P1 and P2 | Done | 2026-11-20 | 2026-11-24 | 2 h |
| New sizes and colors: Grey, XSM, 5XLG-7XLG, UNI, ESD | Done | 2026-11-20 | 2026-11-24 | 2 h |

### PBI: Oracle indexes (questions for the DBA) (New, 2 h)

Open questions in docs/TODO.md: index on (STATE, INSERT_TIME) in the issue table (ORA-10), and on RECTIME in the barcode master (ORA-14).

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Ask the DBA about an index on (STATE, INSERT_TIME) | To Do | - | - | 1 h |
| Ask the DBA about an index on RECTIME in the barcode master | To Do | - | - | 1 h |

## Data quality

### PBI: Data quality: unregistered barcodes (Done, 19 h)

Settings > Data quality lists garments issued with unregistered barcodes per day; a barcode can be left out (and counted again). Downloads are Excel files that keep all 16 digits.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Unregistered barcodes per day, top 200 with Find a barcode | Done | 2026-11-18 | 2026-11-23 | 6 h |
| Leave out / Count again per barcode (table excluded_barcode) | Done | 2026-11-20 | 2026-11-20 | 6 h |
| Excel downloads with barcodes as text cells | Done | 2026-11-30 | 2026-11-30 | 6 h |
| Locations shown as P1 / P2 | Done | 2026-11-24 | 2026-11-24 | 1 h |

### PBI: Data quality: conflicting values and barcode master disagreements (Done, 14 h)

Reports barcodes counted with different values, same-scan rows that were not counted, and barcode master rows that disagree. History is kept; decided repeated scans are no longer listed.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Record same-scan rows with other values (issue_import_conflict) and alert | Done | 2026-11-20 | 2026-11-20 | 5 h |
| Conflicting values: count and download only | Done | 2026-11-30 | 2026-11-30 | 2 h |
| Leave out repeated scans the barcode master decided | Done | 2026-11-30 | 2026-11-30 | 3 h |
| "Barcode master: rows that disagree" list with download | Done | 2026-11-25 | 2026-11-25 | 4 h |

### PBI: Performance with a large issue history (Done, 18 h)

Measured on a test database of about six months (180,000 issues): Data quality page 260 ms -> 150 ms; earlier, one week of issues 282 ms -> 74 ms.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Indexes for day and barcode lookups | Done | 2026-11-23 | 2026-11-23 | 4 h |
| Data quality: only the top 200 barcodes, search on the server | Done | 2026-11-23 | 2026-11-23 | 4 h |
| Fetch all script files at once (first load 1.0 s -> 0.5 s) | Done | 2026-11-23 | 2026-11-23 | 2 h |
| Server-Timing header and slow-request log | Done | 2026-11-23 | 2026-11-23 | 2 h |
| Data quality step 1: indexes and a stored flag (migration 006) | Done | 2026-12-01 | 2026-12-01 | 6 h |

### PBI: Data quality step 2: per-barcode summary table (New, 14 h)

The conflicting-values count still groups all issues (about 60 ms at six months, roughly double after a year). A per-barcode summary table removes that.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Design the per-barcode summary table and how it is kept up to date | To Do | - | - | 4 h |
| Migration and back-fill | To Do | - | - | 6 h |
| Switch the Data quality queries to it and measure | To Do | - | - | 4 h |

## Roles

### PBI: Roles and the admin passcode (Done, 12 h)

Settings sections shown by role and checked on the server: floor staff, cleanroom lead, viewer, admin. Admin needs a passcode (secret GI_ADMIN_PASSCODE), unlocked for 12 hours per device.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Settings sections by role, same rules on the server | Done | 2026-11-20 | 2026-11-20 | 4 h |
| Admin passcode lock (12 h per device) | Done | 2026-11-20 | 2026-11-20 | 5 h |
| Fix: the passcode could not be typed | Done | 2026-11-20 | 2026-11-20 | 2 h |
| Opening tab per role (floor staff on Receive, others on Stock) | Done | 2026-11-24 | 2026-11-24 | 1 h |

## UX

### PBI: Phone layout (UX plan phase 1) and look and feel (Done, 29 h)

Restyled to the mockups (Broadsheet). Phone review and plan (docs/UX_PLAN.md); phase 1 done 2026-11-24. Bottom tab bar on phones (approved change from the mockup). One number size in every grid (15px semibold), with iPhone tap zoom stopped.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Restyle to the mockups with the Broadsheet stylesheet | Done | 2026-11-19 | 2026-11-19 | 12 h |
| Phone UX review and 4-phase plan | Done | 2026-11-24 | 2026-11-24 | 6 h |
| Bottom tab bar on phones | Done | 2026-11-24 | 2026-11-24 | 3 h |
| Readable small text; long help folded; wide tables as cards on phones | Done | 2026-11-24 | 2026-11-24 | 6 h |
| One number size in every grid; no iPhone zoom on tap (maximum-scale=1 on iOS) | Done | 2026-12-02 | 2026-12-02 | 2 h |

## Docs

### PBI: User guide and getting-started page (Done, 17 h)

docs/USER_GUIDE.md for the people using GI (by role, How to start in go-live order), a shared getting-started page, README, and scan-state diagrams.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| User guide by role | Done | 2026-11-30 | 2026-11-30 | 6 h |
| "How to start" in go-live order | Done | 2026-11-30 | 2026-11-30 | 3 h |
| Shared getting-started page | Done | 2026-11-30 | 2026-12-02 | 4 h |
| Scan-state diagrams (docs/SCAN_STATES.md) | Done | 2026-11-24 | 2026-11-24 | 2 h |
| README brought up to date | Done | 2026-11-24 | 2026-11-24 | 2 h |

### PBI: User flows prototype (Committed, 26 h)

design/flows: 15 short flows, each one job with its purpose, played on real phone screenshots in a centred phone. Screens captured from the running app by design/flows/capture.js. Shipped in the GI image at /flows/ and on the demo site.

| Task | State | Start | Finish | Effort |
|---|---|---|---|---|
| Capture script taking real screenshots with the demo data | Done | 2026-12-02 | 2026-12-02 | 8 h |
| Flow page with app map and phone viewer; every tap is a step | Done | 2026-12-02 | 2026-12-02 | 8 h |
| Phone opens in the middle over the dimmed page | Done | 2026-12-02 | 2026-12-02 | 3 h |
| List of 15 flows, each with its purpose | Done | 2026-12-02 | 2026-12-02 | 4 h |
| Ship the page in the image at /flows/ (server serves folder pages) | Done | 2026-12-02 | 2026-12-02 | 2 h |
| Check the first company pipeline build serves /flows/ | To Do | - | - | 1 h |
