# GI backlog for Azure Boards

Built from [RELEASE_NOTES.md](../RELEASE_NOTES.md) on 2026-12-03: **31 Product Backlog Items** and **139 Tasks**. Done work is marked Done; work the release notes name as not built yet is New / To Do.

Import: Azure Boards > Work items > Import Work Items > choose `azure-backlog.csv`. Each Task row sits under the PBI above it (Title 1 = PBI, Title 2 = Task). Tags: `GI` plus the area.

## Foundation

### PBI: Requirements, data model and UI mockups (Done)

URD v0.1 to v0.10 with the decisions recorded (Oracle as the issue source, MariaDB, stock = starting count + deliveries - issues, layout by device type, unregistered garments). Data model review with 10 schema fixes. Started 2026-10-19.

- [x] Task: Write the URD (v0.1-v0.10) and the build plan
- [x] Task: Record open questions in docs/TODO.md
- [x] Task: Add the UI mockups and the Broadsheet design system
- [x] Task: Data model review: app_user, DATETIME(6), real foreign keys, delivery_correction, audit_log, correction reasons as ENUM

### PBI: Stock ledger as the only way stock changes (Done)

Every stock change is a ledger entry; a nightly check confirms stock equals the sum of its ledger. Delivered 2026-11-18.

- [x] Task: Schema migrations and reference data (sizes, colors, garment types, locations)
- [x] Task: Ledger-based stock updates for deliveries, issues, counts and corrections
- [x] Task: Nightly ledger check (stock = sum of ledger)
- [x] Task: Garment units: gowns and hoods in pieces, boots in pairs

### PBI: Python backend and a web page without a build step (Done)

Company CI builds from a Python base image, so no Node.js anywhere: backend rewritten in Python (FastAPI, SQLAlchemy Core, PyMySQL); web page in plain HTML, CSS and JavaScript modules. API and screens unchanged. Delivered 2026-11-19.

- [x] Task: Rewrite the backend in Python (FastAPI)
- [x] Task: Rewrite the web page as plain HTML/CSS/JS (no React, no build step)
- [x] Task: Port the backend tests to pytest
- [x] Task: Check every screen against the previous version (laptop and phone)

### PBI: Database set-up and migrations (Done)

Migrations run by themselves at start-up under a database lock. Base schema consolidated into 001_schema.sql and 002_reference_data.sql (drop and re-create, 2026-11-23 and 2026-11-24); an older database is refused at start-up with a clear message. Later migrations 003-007 need no drop.

- [x] Task: Automatic migrations under a MariaDB lock
- [x] Task: Consolidate the schema into two base files
- [x] Task: Refuse a database set up by an older GI version
- [x] Task: Document the drop / re-create steps for the owner

## Deployment

### PBI: One Docker image on the company Kubernetes, deployed by Azure DevOps (Done)

GI ships as one image (API + web page) built from the root Dockerfile on the company Python base image, deployed by deploy/azure-pipelines.yml to the company Kubernetes with the on-premise MariaDB. Passwords only in secret pipeline variables -> Secret gi-secrets. Delivered 2026-11-19.

- [x] Task: Dockerfile on the company Python base image (PYTHON_IMAGE, PIP_INDEX_URL, proxy, company CA)
- [x] Task: Azure pipeline: build and push in two steps (Docker@2)
- [x] Task: Kubernetes manifests, ConfigMap and Secret gi-secrets from secret variables
- [x] Task: Port 8000 and user 1000, read-only filesystem (company Kubernetes / Istio)
- [x] Task: Two replicas: import and migrations under a MariaDB lock, clean shutdown
- [x] Task: Start without MariaDB: liveness OK, readiness 503 with the reason, retry in the background
- [x] Task: Docker Compose for the test environment, with backup script
- [x] Task: Deployment SOP and Kubernetes deployment guide

### PBI: CI: frontend checks before the image build (Done)

A Test stage in deploy/azure-pipelines.yml runs the frontend checks (Node.js 22 via NodeTool@0); if one fails the image is not built or deployed. Results in the run's Tests tab. Delivered 2026-11-30.

- [x] Task: Add the Test stage before Build
- [x] Task: Publish the test results to the Tests tab
- [x] Task: Document what to do when agents cannot reach nodejs.org

### PBI: Online demo on GitHub Pages (Done)

The real web page in read-only demo mode with recorded responses, at https://hltsai9.github.io/GI/. The user can be switched to see each role.

- [x] Task: Pages workflow and recorded demo data (frontend/demo-data)
- [x] Task: Demo mode: read-only, refuses every change
- [x] Task: Choose the user in the demo (Settings > This device)
- [x] Task: Fix: demo stopped updating (script check parses .mjs copies)
- [x] Task: Publish the user-flows page at /flows/

### PBI: Backend tests in the company pipeline (New)

The backend tests (about 8 s) need a throwaway MariaDB next to them, and one test needs changing to run without MariaDB's root user.

- [ ] Task: Throwaway MariaDB service in the Test stage
- [ ] Task: Change the test that needs the MariaDB root user
- [ ] Task: Publish the backend results to the Tests tab

## Receive

### PBI: Receive a delivery (floor staff) (Done)

Floor staff type what came off the truck and post it; stock goes up at once. Size x color grid with every size and color in a fixed place, pinned garment / location / color header, Enter moves to the next box. A retry never double-posts. Page title "Off truck".

- [x] Task: Post a delivery (idempotency key, never double-posted)
- [x] Task: Size x color grid entry with Enter to the next box
- [x] Task: Fixed positions for every size and color; pinned header while scrolling
- [x] Task: Draft kept when switching garment, location or mode, and across a reload
- [x] Task: Totals per unit and a button per garment / location already typed
- [x] Task: Tapping a box selects its number so typing replaces it

### PBI: Fix or void a past delivery (Receive > History) (Done)

Open a delivery, type the right quantities (changes listed as "10 -> 12, +2" with the stock effect), one Save correction (HIS-02, HIS-03). Void takes the whole delivery out of stock. Admin can delete a test delivery completely.

- [x] Task: Correct a delivery (difference only) and void it
- [x] Task: Type quantities instead of -/+; list the changes; one Save correction
- [x] Task: Confirmation in the app's own panel (browser confirm() blocked on some phones)
- [x] Task: Admin: delete a test delivery and recalculate stock (audited, migration 005)

### PBI: Site option: "One line at a time" (admin) (Done)

Settings > Options (admin only) has a switch for line-by-line entry in Receive > New delivery. Off by default: only the size x color grid. Stored in app_option (migration 007), every change audited (RCV-09).

- [x] Task: Table app_option (migration 007) and audit of changes
- [x] Task: PUT /api/options, admin only
- [x] Task: Settings > Options section with the switch
- [x] Task: Hide the Entry choice in Receive when the option is off
- [x] Task: Tests: off by default, admin only

### PBI: UX plan phase 2: faster deliveries (remaining items) (New)

Not built yet from phase 2 of docs/UX_PLAN.md.

- [ ] Task: 2.2 Usual sizes and colors first
- [ ] Task: 2.3 Review screen before posting
- [ ] Task: 2.4 "My location" per phone

## Stock

### PBI: Stock summary per location (Done)

Stock > Summary shows P1 and P2 per garment, each with today's in and out, plus the unregistered count; no total and no days of cover (STK-01). Reorder lists items below minimum, most urgent first. Numbers refresh every minute.

- [x] Task: P1 / P2 side by side with today's in (blue) and out (pink)
- [x] Task: Remove the total and the days-of-cover estimate (STK-01)
- [x] Task: Reorder table with column titles, most urgent first
- [x] Task: Unregistered count per location and the warning
- [x] Task: Refresh the numbers on screen every minute; Summary "out" matches the Daily grid

### PBI: Stock grid and minimums (Done)

Stock > Grid by size and color with below / close-to-minimum marks. Minimums are typed: one item in its sheet, or many at once in Minimums mode, saved in one request and one transaction (PUT /api/stock/minimums; GRD-03, GRD-07).

- [x] Task: Hide empty sizes and colors, with "Show all"
- [x] Task: Full column names; marks for below and close to minimum
- [x] Task: Item details in a bottom sheet on phones
- [x] Task: Type a minimum in the sheet with one Save
- [x] Task: Minimums mode: type many, changes listed, one bulk save (all or nothing, audited)

## Trends

### PBI: Trends over time and breakdown (Done)

Stock, deliveries and issues over 7 / 14 / 30 / 90 days, P1 and P2 shown separately in every chart, with an instant hover read-out. Delivered per day in Breakdown; issued bars in pink.

- [x] Task: Charts with instant hover / tap read-out
- [x] Task: P1 and P2 in every chart (byLocation in the API)
- [x] Task: Move Delivered to Breakdown; issued charts in pink
- [x] Task: Same spacing under the title on every page

### PBI: Trends daily grid (Done)

For one garment and location: delivered (+) and issued (-) per size and color on one day, with totals; day navigation and Today. Totals name the location and include hidden sizes and colors.

- [x] Task: API: /api/stock/grid with day or days adds delivered and issued
- [x] Task: Daily grid view with previous / next day, date field and Today
- [x] Task: Totals per location, including sizes and colors hidden in Settings

## Counts

### PBI: Starting count and full count (admin only) (Done)

The starting count with an as-of time sets stock at go-live; later deliveries are kept and later issues applied. A full spot check resets the Unregistered count. Only an admin can use Settings > Full count (DQ-06, ADJ-05); the server refuses everyone else.

- [x] Task: Starting count with an as-of cut-off
- [x] Task: Full spot check clears the location's Unregistered count
- [x] Task: Full count restricted to admin in the UI and on the server
- [x] Task: Admin: reset a location's starting count (audited)
- [x] Task: Fix: full count could not be saved on phones (app confirmation panel)

### PBI: Correct stock as a grid (Done)

Settings > Correct stock: choose garment and location, GI's number in grey in each box, type only what differs, changes listed, one reason for all, one confirmed save (ADJ-02). Never changes the Unregistered count.

- [x] Task: Grid with GI's number as a placeholder; changed boxes marked
- [x] Task: Changes list with remove, across garments and locations
- [x] Task: One reason (note for Other) and one confirmed save
- [x] Task: Recent corrections: latest 5 with Show more, starting counts left out

## Import

### PBI: Issue import from Oracle (Done)

Issues come from the Oracle issue table (STATE = EMPLOYEE GOWN ISSUE). INSERT_TIME is Phoenix time; RECTIME is not used. Each run reads from the newest scan minus 24 h (ORA-03); each scan counts once (ORA-02); a daily 3-day sweep alerts on late records. Mock source for testing.

- [x] Task: Oracle source and a mock generator (same data on every replica)
- [x] Task: Read from the newest scan minus ORACLE_LOOKBACK_HOURS (ORA-03)
- [x] Task: Daily 3-day sweep with an alert for late records
- [x] Task: Time check: flag scan times in the future (ORA-13)
- [x] Task: Each scan once (barcode + INSERT_TIME); trim padding spaces from barcodes
- [x] Task: Unmapped values held until mapped; GOWN / OTHER / OTHER to the unregistered bucket

### PBI: Upload an Oracle export (CSV) in Settings > Import (Done)

Until Oracle is reachable, an admin uploads the issue export. The whole file is checked first; rows already in GI are skipped; the import runs in the background with progress. ISSUE_SOURCE=csv.

- [x] Task: Upload with a check of the whole file first (problem lines listed)
- [x] Task: Background import with progress saved every 500 rows
- [x] Task: Skip rows already in GI; overlapping files are safe
- [x] Task: Accept Oracle date formats with seconds
- [x] Task: Refuse barcodes damaged by Excel (scientific notation with a sign); accept real ones like 996000027999E030
- [x] Task: Keep barcodes exact: spaces, quotes, case (migration 005)

### PBI: Barcode master (Done)

GI keeps the latest row per barcode (ORA-14) and uses it to decide repeated scans (ORA-15) and fill empty values; scans it cannot decide wait. Large files are saved in the background in batches; the daily Oracle read takes only new rows.

- [x] Task: Latest row per barcode; ties not used and listed; rows without RECTIME count as oldest
- [x] Task: Decide repeated scans and fill empty type / color / size
- [x] Task: "Waiting for the barcode master" list, re-decided after every upload
- [x] Task: Upload in the background, 2,000 rows per batch, with progress (238,000 rows tested)
- [x] Task: Daily read of only new rows (BARCODE_MASTER_LOOKBACK_HOURS); Read from Oracle now
- [x] Task: Setting renamed to ORACLE_BARCODE_MASTER_TABLE

### PBI: Oracle value mapping and reference values (Done)

Settings > Oracle values maps each Oracle value to GI's; held rows are released when all four values are mapped. Values are compared without case or surrounding spaces. New sizes and colors added.

- [x] Task: Map values; clear result message under the row
- [x] Task: Treat "White" and "WHITE" as the same (migration 004 clean-up)
- [x] Task: Locations named P1 and P2
- [x] Task: New sizes and colors: Grey, XSM, 5XLG-7XLG, UNI, ESD

### PBI: Oracle indexes (questions for the DBA) (New)

Open questions in docs/TODO.md: index on (STATE, INSERT_TIME) in the issue table (ORA-10), and on RECTIME in the barcode master (ORA-14).

- [ ] Task: Ask the DBA about an index on (STATE, INSERT_TIME)
- [ ] Task: Ask the DBA about an index on RECTIME in the barcode master

## Data quality

### PBI: Data quality: unregistered barcodes (Done)

Settings > Data quality lists garments issued with unregistered barcodes per day; a barcode can be left out (and counted again). Downloads are Excel files that keep all 16 digits.

- [x] Task: Unregistered barcodes per day, top 200 with Find a barcode
- [x] Task: Leave out / Count again per barcode (table excluded_barcode)
- [x] Task: Excel downloads with barcodes as text cells
- [x] Task: Locations shown as P1 / P2

### PBI: Data quality: conflicting values and barcode master disagreements (Done)

Reports barcodes counted with different values, same-scan rows that were not counted, and barcode master rows that disagree. History is kept; decided repeated scans are no longer listed.

- [x] Task: Record same-scan rows with other values (issue_import_conflict) and alert
- [x] Task: Conflicting values: count and download only
- [x] Task: Leave out repeated scans the barcode master decided
- [x] Task: "Barcode master: rows that disagree" list with download

### PBI: Performance with a large issue history (Done)

Measured on a test database of about six months (180,000 issues): Data quality page 260 ms -> 150 ms; earlier, one week of issues 282 ms -> 74 ms.

- [x] Task: Indexes for day and barcode lookups
- [x] Task: Data quality: only the top 200 barcodes, search on the server
- [x] Task: Fetch all script files at once (first load 1.0 s -> 0.5 s)
- [x] Task: Server-Timing header and slow-request log
- [x] Task: Data quality step 1: indexes and a stored flag (migration 006)

### PBI: Data quality step 2: per-barcode summary table (New)

The conflicting-values count still groups all issues (about 60 ms at six months, roughly double after a year). A per-barcode summary table removes that.

- [ ] Task: Design the per-barcode summary table and how it is kept up to date
- [ ] Task: Migration and back-fill
- [ ] Task: Switch the Data quality queries to it and measure

## Roles

### PBI: Roles and the admin passcode (Done)

Settings sections shown by role and checked on the server: floor staff, cleanroom lead, viewer, admin. Admin needs a passcode (secret GI_ADMIN_PASSCODE), unlocked for 12 hours per device.

- [x] Task: Settings sections by role, same rules on the server
- [x] Task: Admin passcode lock (12 h per device)
- [x] Task: Fix: the passcode could not be typed
- [x] Task: Opening tab per role (floor staff on Receive, others on Stock)

## UX

### PBI: Phone layout (UX plan phase 1) and look and feel (Done)

Restyled to the mockups (Broadsheet). Phone review and plan (docs/UX_PLAN.md); phase 1 done 2026-11-24. Bottom tab bar on phones (approved change from the mockup). One number size in every grid (15px semibold), with iPhone tap zoom stopped.

- [x] Task: Restyle to the mockups with the Broadsheet stylesheet
- [x] Task: Phone UX review and 4-phase plan
- [x] Task: Bottom tab bar on phones
- [x] Task: Readable small text; long help folded; wide tables as cards on phones
- [x] Task: One number size in every grid; no iPhone zoom on tap (maximum-scale=1 on iOS)

## Docs

### PBI: User guide and getting-started page (Done)

docs/USER_GUIDE.md for the people using GI (by role, How to start in go-live order), a shared getting-started page, README, and scan-state diagrams.

- [x] Task: User guide by role
- [x] Task: "How to start" in go-live order
- [x] Task: Shared getting-started page
- [x] Task: Scan-state diagrams (docs/SCAN_STATES.md)
- [x] Task: README brought up to date

### PBI: User flows prototype (Committed)

design/flows: 15 short flows, each one job with its purpose, played on real phone screenshots in a centred phone. Screens captured from the running app by design/flows/capture.js. Shipped in the GI image at /flows/ and on the demo site.

- [x] Task: Capture script taking real screenshots with the demo data
- [x] Task: Flow page with app map and phone viewer; every tap is a step
- [x] Task: Phone opens in the middle over the dimmed page
- [x] Task: List of 15 flows, each with its purpose
- [x] Task: Ship the page in the image at /flows/ (server serves folder pages)
- [ ] Task: Check the first company pipeline build serves /flows/
