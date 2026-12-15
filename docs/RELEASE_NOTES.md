# Release notes

What changed on each working day, newest first. Dates are **Phoenix time (UTC−7)**.
Requirement IDs (e.g. `ORA-03`) refer to the [URD](./URD.md); open questions are in [TODO.md](./TODO.md).

---

## 2026-12-14

### Receive: enter a late delivery with its real date and time
- **Asked:** can a past delivery (e.g. last Friday's) be entered with its own date and time?
- **Decided:** up to **7 days** back; **everyone who receives** can do it; if an item was counted or corrected after that time, GI **warns and lets the person choose** (RCV-08 updated; it was "same day or previous day", and the screen had no date at all).
- **Changed:** Receive › New delivery has **Received now / Earlier** above the grid. *Earlier* shows a date and time field (Phoenix time); the default is yesterday 06:00. The chosen time is kept with the draft until posted, then goes back to *Received now*. The "Posted" message says when it was received.
  - Stock goes up straight away; Trends, the Daily grid and History show the delivery on its own day.
  - **Before the location's starting count:** refused, because the count already includes everything on the shelf.
  - **Older than a later count or correction of the same item:** before posting, GI lists those items ("Gown · White · XSM · P1, found · Mon 14 Dec") and explains that the count may already include the garments. **Post anyway** or **Cancel**. The server checks the same, so it can't be skipped.
  - More than 7 days back: refused; the screen points to Settings › Correct stock.
- Tested: 84 backend tests pass (3 new: 7-day limit and the right day in the ledger; refused before the starting count; asks after a later correction, then posts when confirmed). On an iPhone-sized screen as floor staff: a delivery 3 days back posted; a too-old time blocks posting; the warning listed a corrected item and Post anyway posted it.
- User guide ("Entering a delivery late") and the URD updated.

## 2026-12-02

### Backlog for Azure Boards
- **Asked:** a list of Product Backlog Items and Tasks, based on these release notes, to add to the company's Azure backlog.
- **Made:** [docs/backlog/azure-backlog.csv](./backlog/azure-backlog.csv), ready for *Boards › Work items › Import Work Items*, and the same list to read in [docs/backlog/BACKLOG.md](./backlog/BACKLOG.md).
  - **31 PBIs with 139 Tasks**, grouped by area tags (Foundation, Deployment, Receive, Stock, Trends, Counts, Import, Data quality, Roles, UX, Docs). Each Task is a child of its PBI.
  - Work already delivered is **Done**. Work the notes name as not built yet is **New / To Do**: Data quality step 2, backend tests in the company pipeline, UX plan phase 2 (2.2–2.4), the Oracle index questions for the DBA, and checking that the first company build serves `/flows/`.
  - Earlier designs that were later replaced (Node.js backend, nginx, RECTIME bookmarks) are folded into the PBI that replaced them, not listed separately.
- **Follow-up: date and effort for each task.** Every task now has a **start and finish date** (the Phoenix dates in these notes) and an **effort in hours**. The hours are **estimates** of what a developer would need for the task by hand; the real time was not tracked. Total: 647 h done, 42 h open.
  - CSV columns for Tasks: Start Date, Finish Date, Original Estimate, Completed Work, Remaining Work. For PBIs: the date span, and Effort = the total hours of its tasks.
  - The date and effort are also written in each item's Description, so they survive if a column has to be dropped because the company's process doesn't have that field.

### Receive › History: type the right quantity
- **Asked for:** fixing a delivery should work like the other grids: type the number, not tap − / +.
- Each line of an opened delivery now has a number box. Tap it, type the right quantity (the old number is selected, so typing replaces it); Enter moves to the next line.
- Every change is listed under the lines ("10 → 12, +2") with what it does to stock. **One Save correction** sends them all; nothing is sent before (HIS-02, HIS-03).

### Settings › Options: "One line at a time" switch (admin)
- **Asked for:** an admin switch for "One line at a time" in Receive › New delivery, off by default.
- New admin-only section **Settings › Options** with the switch. Off (the default): New delivery shows only the size × color grid and the Entry choice is hidden. On: floor staff can pick the line-by-line entry again (RCV-09).
- Stored in a new `app_option` table (migration `007_app_option.sql`, runs on its own at start-up); every change is audited.

### Smaller numbers in the entry grids
- **Asked for:** the typing grids (Receive › New delivery, Stock › Grid › Minimums, Settings › Full count and Correct stock) used bigger numbers than Stock › Grid › On hand and Trends › Daily grid; the smaller look is preferred.
- All of them now use one shared style at **15px** on laptops, the same as Stock › Grid.
- **Follow-up, same day: one size in every grid, phones included.** The phones had stayed at 16px (iPhone Safari zooms the page in when you tap a box with smaller text). Asked for every grid to match Trends › Daily grid, so the typing grids are now 15px semibold on phones too. To stop the iPhone zoom another way, the page tells iPhones and iPads not to zoom in on tap (`maximum-scale=1`); people can still pinch to zoom there. Android phones never zoom on tap and are left unchanged.
  - Found on the way: an older phone rule made every text box 16px and outranked the grid style, so the grids were 16px on all phones, not only iPhones. The grid style now wins.

### User flows page: Next runs through all flows; the phone opens in the middle
- **Reported:** at the last step of the first flow (Go-live), Next did nothing. The steps were stored in a different order from the one on the page; Next now follows the page, so it runs from Go-live into Floor staff, then Cleanroom lead, then Admin. The button names the next flow ("Floor staff →").
- **Asked for:** the phone in the middle of the screen, with the rest as background. Picking a step, ▶ Play or an app-map section now opens the phone in the centre over a dimmed page. The step text and Back / Next sit beside it (under it on a phone), and the flow's name and a dot per step (dashed dots = tab or menu taps) on the other side. Close with ×, Esc or a click on the dimmed area. A link to a step (`/flows/#floor-0008`) still opens that step.
- The page itself now uses the full width for the app map and the flows.

### User flows page: a list of short flows, each with its purpose
- **Asked for:** instead of one long flow per role, a list of flows that each say what they are for.
- The page now lists **15 short flows**, grouped by who does them, each a card with a picture, what it is for, the number of steps and the screen it happens on:
  - Going live: *Go live at a location* (once per location).
  - Floor staff: *Receive a delivery*, *Fix a past delivery*, *Correct stock*.
  - Cleanroom lead: *See what to reorder*, *Change one minimum*, *Set many minimums at once*, *Look at trends*, *Find unregistered barcodes*.
  - Admin: *Sign in as admin*, *Load issue data from files*, *Map Oracle values*, *Change site options*, *Enter a full count*, *Delete a test delivery*.
- A card plays only that flow in the phone in the middle; its name and purpose stay beside the phone. At the end, Next offers the next flow in the list, and × goes back to the list. Links: `/flows/#receive` (or `#receive/3` for step 3); older step links still work.
- The screens are the same captures, cut into jobs on the page; no new screenshots were needed.

### The flow page ships with GI (`/flows/`)
- **Asked:** how to put the flow page in our own environment. It is now part of the GI image: the Dockerfile copies `design/flows/index.html` and its screens into the web page, and GI serves it at **`https://<GI address>/flows/`** (an address without the closing slash is redirected). No pipeline change is needed; the next build and deploy brings it along. The capture script and the mockups stay out of the image.
- It adds about 7 MB of screenshots to the image. The page loads its font from Google Fonts; where that is blocked, it falls back to Georgia and still works.

### Checks
- Prototype (`/flows/`) recaptured: the History steps show typing, the Admin flow shows Settings › Options, and the app map lists Options. Demo data refreshed.
- Prototype recaptured again with the 15px phone grids. 81 backend tests and 7 frontend tests pass. The image build itself could not be tried here (no Docker daemon in this sandbox).

### Minimums: typed, and saved once
- **Problem reported:** setting a minimum with − / + was slow, and every tap was saved to the database straight away.
- **Changed (Stock › Grid, lead and admin):**
  - **Tapping an item** opens its sheet with the minimum in a number field. Type the number (the old one is selected, so typing replaces it) and tap **Save**: one save.
  - **Many at once:** a new **On hand / Minimums** switch above the grid. In Minimums, every box is that size and color's minimum. Type the numbers (Enter moves to the next box), switch garment or location for more, and tap **Save N minimums**. Changed boxes are marked and listed; nothing is sent until Save. Clearing a box removes the minimum (the item leaves Reorder).
  - All of them are saved in **one request and one transaction** (new `PUT /api/stock/minimums`). If one item is unknown, nothing is saved. Each change is still written to the audit log.
- Requirements: GRD-03 updated, GRD-07 added. User guide and the shared getting-started page updated.
- Tested: 80 backend tests pass (new: several minimums in one save; floor staff refused; an unknown item saves nothing). Tried on a phone-sized screen: one request per save.

### User flows: every tap is now a step
- **Asked:** the steps should be clearer, with screenshots of which tab and which section to tap.
- **Changed:** the prototype now has a step for every tap on the way: the bottom tab (Settings, Stock…), opening the Settings **Section** menu (shown open), choosing the section, and the switches at the top of a page (Grid, History, Minimums…). These "getting there" steps are the smaller dashed boxes in each flow, so the main steps still stand out. 81 screens in all.
- Each step now says **where** you are (e.g. *Settings › Correct stock*). Go-live starts with "signed in as admin". The lead's flow shows the new way to set minimums.

### Full count is now admin only
- **Question answered: what is a "spot check"?** GI used the word for two things:
  - a **full spot check** in *Settings › Full count*: everything at a location is counted, and the location's *Unregistered* count goes back to 0;
  - the **reason "Spot check"** in *Correct stock*: a few items counted. This never changes *Unregistered*, and nobody can type a number for *Unregistered* anywhere.
- **Problem found:** floor staff could open *Full count*, and once the starting count existed, their full spot check reset *Unregistered*. The requirement (DQ-06) only gave that to the lead.
- **Decided:** only an **admin** can use *Settings › Full count*, for both the starting count and later full spot checks. Floor staff count the shelves; the admin enters the numbers. Floor staff and the cleanroom lead fix stock with *Correct stock* only.
  - The section is hidden from everyone but admins.
  - The server refuses a starting count, or a correction that clears *Unregistered*, from anyone but an admin, so it can't be done around the screen either.
  - Tested: 79 backend tests pass; the API test now checks that floor staff and the lead are refused both.
- **Docs updated:** URD (roles, DQ-06, ADJ-05, decisions), build plan, user guide (How to start step 4 is for the admin; *Count everything* moved to the admin section), and the shared getting-started page.
- **Prototype updated:** the floor staff flow ends at *Correct stock*; the full spot check is now a step in the admin flow, and go-live step 4 is marked admin. Screens recaptured.

### User flows: a clickable prototype for design review
- **Asked:** a page with a prototype and the user flows. Agreed: a flow map you can click through, covering go-live, floor staff, the cleanroom lead and the admin, kept in the repository for design review.
- **Built:** `design/flows/index.html`, also published with the demo at https://hltsai9.github.io/GI/flows/.
  - An **app map**: the four tabs and their sections, with dots for who can use each.
  - Four **flows** of real phone screens (35 in all): Go-live (7 steps), Floor staff every day (12), Cleanroom lead (7), Admin (9).
  - A **phone viewer**: the pink box marks what to tap; tapping it moves to the next step. Each step has a short explanation. Each step has its own link, e.g. `#floor-3`.
- **Screens are not drawn by hand:** a script (`design/flows/capture.js`) runs through the real app with the demo data and takes them. After changing a screen, run it again to refresh the page (steps are in the script's header).
- Nothing in the app itself changed.

## 2026-12-01

### Data quality page faster as issue history grows (step 1)
- **Asked:** could the database be laid out so the Settings › Data quality queries run faster? A plan was made from measurements on a test database the size of about six months: 180,000 issues, 20,000 garments, a 240,000-row barcode master.
  - Step 1 is indexes. Step 2, a per-barcode summary table, is not built yet.
- **Step 1, done:** three additions, in migration `006` (runs by itself at start-up; about 3 s on six months of issues; no drop):
  - "Unregistered per day" now reads only the chosen days: 39 → 19 ms.
  - Barcode master "rows that disagree" (count and list) reads only those rows: 23 → 0.7 ms and 62 → 0.6 ms. Before, it read all 240,000 rows.
  - The barcode master counts (decided, filled, waiting) read only the scans that needed the master, through a new stored flag: 27 → 1.3 ms. Before, they read every issue.
- **Result on the test data:** the whole page went from about 260 ms to about 150 ms.
- **Still growing with history:** the conflicting-values count still groups all issues (about 60 ms at six months, roughly double after a year). Step 2 would remove that.
- Tested here: 79 backend tests pass.

### Correct stock as a grid
- **Settings › Correct stock** now works like the other grids, instead of four dropdowns for a single item:
  - Choose the garment and location at the top. The grid shows every size and color in the same place, each box with **GI's number in grey**.
  - Type what is on the shelf only where it differs (**Enter** moves to the next box). A changed box turns pink.
  - The list under the grid shows each change ("7 → 5 −2"), with × to drop one. You can switch garment or location and add more before saving.
  - One reason (and a note for Other) applies to all of them. **Save corrections** asks to confirm, then saves them together.
  - The garment, location and color names stay pinned while scrolling. Recent corrections are listed below as before.
- Requirement ADJ-02, the user guide and the UX plan (phase 4.3, now done) are updated.
- Tested on an iPhone-sized screen: a gown at P1 and a hood at P2 corrected in one save; stock adds up afterwards.

## 2026-11-30

### User guide: "How to start"
- New section **How to start** in [USER_GUIDE.md](./USER_GUIDE.md) and on the shared guide page, in go-live order:
  1. sizes and colors;
  2. issue data (barcode master first, then issues);
  3. Oracle values;
  4. the full count (starting count). Count when no delivery is half put away: either shelve and enter the morning delivery before counting, or count first and enter it after. The guide's wording was made clearer after a question.
  5. minimums: how to set them, what turns pink or grey, and the default of 2 for items first created by a delivery;
  6. a final check.
- It also covers the daily routine afterwards and the two-week trial alongside the manual count.

### Data quality downloads are Excel files: 16-digit barcodes stay exact
- **Problem reported:** the unregistered-barcode CSV, opened in Excel, didn't show the real barcodes. Excel reads a 16-digit barcode as a number, shows it as `2.39960000264108E+15` and drops the last digit.
- **Fix:** the **Download** buttons on Settings › Data quality now give an **Excel file (.xlsx)**. It covers unregistered barcodes, barcodes with conflicting values, and barcode master rows that disagree.
  - Barcodes are text cells, so Excel shows every digit (and spaces, exactly as stored).
  - Counts are real numbers, so they can be summed and sorted.
  - Times are in Phoenix time, the header row stays in view, and the columns fit their contents.
- GI writes these files itself, with no new package in the image. The CSV versions still exist at the same addresses, for scripts.
- Tested here: 79 backend tests pass (1 new; it reads a downloaded file back with an Excel library and checks that `2399600002641084` keeps all 16 digits). Also downloaded from the page on an iPhone-sized screen.

### Admin tools for test entries: delete a test delivery, reset a starting count
- **Receive › History › Delete test delivery (admin):** removes a delivery completely, as if it had never been entered: its lines, any correction or void, and their entries in the stock history. Stock of its items is recalculated.
  - For a real delivery that was wrong, **Void delivery** is still the way: it keeps the record.
- **Settings › Full count › Reset P1 / P2 starting count (admin):** undoes a location's full count. It removes the location's starting count, spot checks and stock corrections, and its issues wait for a new starting count. Deliveries, Oracle issues and the other location are not touched. A new starting count can then be entered as usual.
- Both are admin-only (the server refuses everyone else) and ask to confirm in the app's own panel. Both are recorded in the change log (`audit_log`, action `delete`; migration `005`, runs by itself).
- The user guide's admin section describes both.
- Tested here: 78 backend tests pass (2 new: lead refused, stock correct afterwards, a new starting count works after a reset). Tried on an iPhone-sized screen as lead and admin.

### User guide for the people trying GI
- New **[USER_GUIDE.md](./USER_GUIDE.md)**, linked from the README. It is written for the people using GI, not for IT, and covers:
  - the first time on a phone (choosing your role, the Admin passcode);
  - what each role can do;
  - floor staff: entering a delivery in the grid, fixing or voiding a delivery, the starting count and full spot check, correcting one item;
  - the lead: Stock, Trends and Data quality;
  - admins: imports, Oracle values, and what to set up before people start;
  - a few things good to know.
- The test site address is left as `<your GI address>`; fill it in before sharing.
- Merged today: hltsai9/GI#15 (Stock summary per location, Data quality conflicts as CSV only, Daily grid totals, frontend checks in the company pipeline).

### Stock › Summary: in and out per location; no total, no days of cover
- **Decision:** the summary no longer adds P1 and P2 together. Each location's big number now has **today's in and out for that location** under it: "↑ 105 in · ↓ 127 out". In is blue (deliveries, stock goes up), out is pink (issues, stock goes down), like elsewhere.
- **Removed:** the "Total N" line and the "about N days" estimate (requirement STK-01 updated).
- A short line at the top explains what the numbers are.
- Tested here: 76 backend tests and the frontend checks pass. Checked on an iPhone-sized screen and a laptop.

### Data quality: conflicting values as a download only; history kept
- **Decision:** a barcode whose different scans came with different values keeps its history. Each scan stays counted with the values it came with; the barcode master does not rewrite past scans or past stock.
- **"Barcodes with conflicting values"** now shows only its count, the explanation and **Download CSV**; the table is gone from the page. There is nothing to act on, so the list itself lives in the CSV.
  - The page also loads faster: it now gets only the count.

### Stock › Summary "out" and Trends › Daily grid now agree
- **Asked:** why today's "out" on Stock › Summary didn't match Trends › Daily grid.
- **Checked:** with both read at the same moment, Summary's "out" equals Daily grid P1 + P2 exactly, for every garment. The difference came from how the screens show the numbers:
  1. **Old numbers on screen.** Each screen fetched its numbers once and kept them until you changed something yourself, while the import adds issues every 5 minutes. **Fix:** the numbers on screen are now fetched again every minute (only for the screen in view; others refresh when opened).
  2. **Both locations vs one.** Summary adds P1 and P2; the Daily grid shows one location. **Fix:** the grid's total now says which location ("−127 issued at P1"), and the note under the grid says that Stock › Summary adds both.
  3. **Hidden sizes or colors.** The grid's total only added up the cells it showed, so issues of a size or color hidden in Settings › Sizes & colors were missing. **Fix:** the total now includes them, with a note saying how many.
- Tested here: 76 backend tests pass (1 new) and the frontend checks pass. Checked on an iPhone-sized screen.

### Data quality: repeated scans the barcode master decided are no longer listed as conflicts
- **Asked:** "Barcodes with conflicting values" still listed many barcodes the barcode master had already fixed.
- **Answer:** the list showed every value a barcode was ever seen with, including the extra rows of repeated scans the barcode master had already decided. Those scans are settled: the matching row counted, the other did not.
- **Change (supersedes the 2026-11-24 decision to keep both lists as they were):** repeated scans the barcode master decided are no longer listed. The list now shows only:
  - repeated scans still **waiting** for the barcode master (also in "Waiting for the barcode master");
  - barcodes whose **different scans** were counted with different values, e.g. size M last week and size L this week. The barcode master did not change these, because each scan came as a single row.
- The CSV download follows the same rule. In the demo the list went from 43 barcodes to 0; all of them had been decided.
- Tested here: 75 backend tests pass (one test now also checks that a decided scan leaves the list).

### Company pipeline: frontend checks before the build
- **Asked:** are GI's tests suitable for the company CI pipeline? Answer: yes, with notes.
  - The frontend checks (7, a few seconds) need only Node.js.
  - The backend tests (75, about 8 s) need a throwaway MariaDB next to them, and one of them needs changing to run without MariaDB's root user.
- **Decision:** start with the frontend checks.
- **`deploy/azure-pipelines.yml` now has a Test stage before Build.** It installs Node.js 22 on the agent (`NodeTool@0`; variable `nodeVersion`) and runs the frontend checks. The results appear under the run's **Tests** tab.
- **If a check fails, the image is not built or deployed.**
- **For your agents:** `NodeTool@0` downloads Node.js. If the agents can't reach nodejs.org, remove that step when Node.js 22+ is already installed, or point it at the company's tool cache. The Kubernetes guide has this in its troubleshooting table.
- Copy the Test stage into your company pipeline if you use your own template.

### Fix: the GitHub Pages demo stopped updating
- **Problem reported:** the "Demo on GitHub Pages" action failed (since 2026-11-25), so the online demo was not updated.
- **Cause:** the new frontend check that every script file parses used a Node.js option (`--experimental-default-type`) that the Node.js on GitHub's machines doesn't accept. The app itself was fine; only the check could not run there.
- **Fix:** the check now parses a `.mjs` copy of each file, which every Node.js version reads as a module without any option. It still catches a typo (tested by adding one on purpose).

### Phone: full count could not be saved; tapping a number now selects it
- **Problem reported:** on a phone, saving a full count showed no confirmation, so it could never be submitted.
- **Cause:** the confirmation used the browser's own pop-up (`confirm()`). Some phone browsers, and browsers inside other apps, block it or never show it; the save then silently did nothing.
- **Fix:**
  - The confirmation is now the app's own panel. On phones it slides up from the bottom, with **Save** and **Cancel** and a line saying what will happen; on laptops it is a small centered dialog.
  - The same change applies to **Receive › History › Void delivery**, which had the same problem.
  - A new frontend check makes sure the browser's pop-ups are not used again.
- **Delivery entry:** tapping a box that already has a number selects the number, so typing replaces it. The same goes for the quantity box ("one line at a time"), Full count and Correct stock.
- Tested here: on an iPhone-sized screen with touch, the 12 is selected on tap and typing 7 replaces it; a spot check saves through the new panel. Checked on a laptop. 75 backend tests and the frontend checks pass (1 new).

## 2026-11-25

### "White" and "WHITE" are the same
- **Answered:** the 5,093 barcodes with "rows that disagree" were mostly the same color written with other capitals (`White` / `WHITE`).
- **Decision:** GI now treats type, color, size and level values as the same whatever their capitals or surrounding spaces. Values are still stored as Oracle wrote them; barcodes stay exact (`ABC` and `abc` remain different garments). This applies to:
  - the barcode master's latest rows: same values in other capitals are one version, not a tie;
  - matching a scan against the barcode master;
  - the rows of one scan: rows differing only in capitals are one version, not a conflict;
  - the Data quality list "Barcodes with conflicting values".
- **Also fixed, found while checking this:** a scan spelled `White` stayed "held, value not mapped" forever when the mapped value was `WHITE`. The database already stored both spellings as one Oracle value, so it couldn't be mapped separately either. Any spelling of a mapped value now counts.
- **Your existing data is cleaned up once, by itself, when the new version starts:**
  - ties that only differed in capitals are dropped;
  - scans waiting for the barcode master are decided again;
  - rows held because of another spelling are released.
  - The pod log shows `values re-checked without capitals: …` with the counts.
  - The rows-that-disagree list then keeps only the real differences.
- Database: migration `004` (no table changes; it triggers the clean-up). No drop.
- Tested here: 75 backend tests pass (2 new). One existing test changed: it expected `white` / `WHITE` to be a conflict.

### Barcode master: rows at the same latest RECTIME
- **Asked:** the upload reported "5,093 with two rows at the same latest RECTIME, not used". Identical rows should count as one, and different ones should be pointed out.
- **Answer:** identical rows already counted as one (checked again here, also across split files that overlap). The 5,093 barcodes really have different type, color or size in their latest rows. Letter case counts as a difference ("White" and "WHITE").
- **New: Settings › Data quality › Barcode master: rows that disagree.**
  - Lists each such barcode with its `RECTIME` and every version, the latest 100 on the page; **Download CSV** has all of them.
  - GI still uses none of these versions until a newer row for the barcode arrives.
  - Settings › Import points to the list.
- **To see the versions of the barcodes already loaded, upload the barcode master again** (the parts you split are fine). Before this change GI kept only one of the versions, so the list can't show the others until they are read again.
- Database: migration `003` (runs by itself; no drop).
- A new frontend check makes sure every script file parses. A typo in one file blanked the page during this work; it was caught before committing.
- On your question about a run left "running" after a crash: nothing runs then (the import lock is freed when the pod dies). The run can be marked failed by hand, and the file uploaded again.
- Tested here: 73 backend tests pass (1 new) and the frontend checks pass (1 new). Checked on an iPhone-sized screen. The demo data was refreshed.

## 2026-11-24

### Barcode master: large files no longer crash GI; daily read takes only new rows
- **Problem reported:** uploading the full barcode master (238,000 rows) timed out and the backend container crashed, so it could never be loaded.
- **Cause:** GI read the whole file into memory (about 270 MB) and saved it inside the upload request. With the server's own memory, that went past the pod's 512 MB limit, and the request was far too long for the browser.
- **Fix:**
  - The upload is checked first without keeping the rows.
  - It is then saved **in the background, 2,000 rows at a time**, each batch committed on its own. If something stops it, the rows saved so far are kept.
  - Measured here with 238,000 rows: the upload is answered in 3 s and saved in about 9 s; the server peaks at 190 MB.
- **Progress like the issue upload:** Settings › Import › Barcode master shows "Uploading… %", then "Saving… N of M rows" with a progress bar, then the result. **Read from Oracle now** also runs in the background with a progress line.
- **Decision: the daily read takes only new rows.**
  - With an Oracle connection, GI reads only rows with a `RECTIME` from 24 hours before the newest one it already has (setting `BARCODE_MASTER_LOOKBACK_HOURS`). It reads the whole table only the first time.
  - A row added later with an old `RECTIME` is only picked up by a full read (`POST /api/barcode-master/sync?full=1`).
  - New open question for the DBA: an index on `RECTIME` (TODO).
- **For CSV uploads:** Settings › Import shows the newest `RECTIME` in GI. Next time, export only rows from then on; the query is in both deployment guides.

### Delivery grid: fixed positions and a pinned header
- **Decision (after trying it):** the delivery grid shows **every size and color, always in the same place**, so floor staff learn where each box is. Hiding unstocked sizes and colors is dropped from this grid; Stock › Grid and the Daily grid still hide them.
- While scrolling down to the larger sizes, the **Gowns / Hoods / Boots and P1 / P2 switches and the color names stay pinned at the top**, so staff always see which column and garment they are typing into.
- Tested here: 72 backend tests pass (2 new: a 9,000-row upload saved in batches in the background, and the daily read taking only new rows). On an iPhone-sized screen: pinned header while typing in the bottom row; the 238,000-row upload with its progress bar. The demo data was refreshed.

### Phone: tab bar at the bottom; deliveries as a size × color grid (to try out)
- **Decision:** on phones the tab bar (Receive, Stock, Trends, Settings) is now **at the bottom of the screen**, within thumb reach. This is a change from the mockup, which had it at the top; `CLAUDE.md` records it as approved. Laptops keep the sidebar.
- **Receive › New delivery** has a new switch, **Size × color grid** / **One line at a time** (UX plan 2.1). The phone remembers which one you use.
  - In the grid you choose the garment and location once, then type how many came for each size and color. Enter (or Next on the keyboard) moves to the next box.
  - Only the sizes and colors stocked at that location are shown, plus any you already typed in; **Show all sizes and colors** adds the rest.
  - Switching garment, location or entry mode keeps everything typed: it is the same delivery draft, which also survives a reload.
  - Under the grid: the total for the garment and location shown, and a button per garment and location already typed, to jump back to it. The bottom bar still shows the delivery's total and **Post delivery**.
  - Clearing a box removes that line. Posting works as before.
- Not built yet from phase 2: usual sizes and colors first (2.2), a review screen before posting (2.3), "my location" per phone (2.4).
- Tested here: 70 backend tests and the frontend checks pass. On an iPhone-sized screen: typing, Enter to the next box, switching garment and mode keeps the entries.

### Phone layout: phase 1 of the UX plan
Built from [UX_PLAN.md](./UX_PLAN.md) phase 1; nothing changes on laptops except where noted.
- **No more zooming on iPhones:** every text and number field is 16 px on phones. iPhones zoom the page into smaller fields.
- **Bigger small text:** tab labels, section labels, table headers and notes are 13 px or more on phones.
- **Stock › Grid and Trends › Daily grid:**
  - Sizes and colors with nothing in them are hidden, with **Show all sizes and colors (N hidden)** to bring them back.
  - Column names are written out in full (no more "WHI…").
  - Below minimum and close to minimum also carry a mark (▼ / ▽), not only a color.
- **Stock › Grid on phones:** tapping a number opens its details and minimum in a panel that slides up from the bottom. Before, they appeared below the grid, off-screen. Laptops still show them under the grid.
- **Receive:**
  - The phone remembers the last garment, color, size, location and quantity.
  - After choosing a size or color, the quantity is selected, so typing replaces it.
  - **Decision:** the quantity is selected after choosing a size or color, not after **Add line**, so the keyboard does not cover the form after every line.
- **Opening tab:** on a phone, floor staff open on Receive; the lead, viewers and admins on Stock. Laptops still open on Stock; a link to a tab still opens that tab.
- **Correct stock:**
  - Recent corrections show the 5 latest, with **Show more**.
  - Starting-count rows are left out. There is one per item, so they filled the list; Full count already says when the starting count was done.
- **Settings › Import and Data quality:**
  - Long explanations are folded behind **How this works** or **File format**.
  - On phones the wide tables (unregistered barcodes, conflicting values, waiting scans, recent runs) become one card per row, each value with its name.
  - **Data quality shows locations as P1 / P2** instead of the Oracle codes (also in the CSV downloads); a code not mapped yet is shown as it is.
- Tested here: 70 backend tests and the frontend checks pass. Checked on an iPhone-sized screen as floor staff, lead and admin, and on a laptop. The demo data was refreshed.

### Database set-up consolidated again (drop and re-create the database)
- **Decision:** the owner will drop the database and redeploy, so today's database changes (barcode master, colors ESD / UNI, empty `RECTIME`) were merged back into the two base files `001_schema.sql` and `002_reference_data.sql`. A new database is built in one step.
- **You must start from an empty database.** A database from before this is refused at start-up with "This database was set up by an older GI version…". That includes one created yesterday, which has no barcode master table.
- **Steps:**
  1. Drop and re-create the `gi` database, empty (`DROP DATABASE gi; CREATE DATABASE gi CHARACTER SET utf8mb4;`; the `gi` user's grants stay).
  2. Run the pipeline.
  3. Enter the Oracle values, minimums and starting counts again.
  4. Upload the barcode master and the issue exports again (Settings › Import). The barcode master can go first, so repeated scans are decided while the issues import.
- Small cleanup: an unused import in a test. No leftover code from the RECTIME / watermark design was found.
- Tested here: 70 backend tests pass (the old-database test now also covers a database from 2026-11-23). The demo data was regenerated.

### Decision: Data quality lists stay as they are
- **Asked:** do "Barcodes with conflicting values" and "Waiting for the barcode master" repeat each other? Partly.
  - Waiting lists the scans not counted yet.
  - Conflicting values lists each barcode's whole history: repeated scans the barcode master already decided, and values that changed between scans.
  - A scan still waiting appears in both.
- **Decision:** keep both lists unchanged. The suggested split (waiting first, then only values that changed between scans) was not wanted.

### Barcode master: latest row per barcode, and rows without RECTIME
- **Export query** (both deployment guides) now returns only the **latest row of each barcode**, so the file is much smaller. If two rows tie at the latest `RECTIME`, both are still returned, so GI can see it can't tell them apart. With an Oracle connection, GI's daily read and its lookups use the same rule.
- **Answered:** some rows of the barcode master have no `RECTIME`.
  - **Decision:** such a row counts as the **oldest** version of its barcode. Any dated row wins over it; it is used only when the barcode has no dated row.
  - Two undated rows with different values can't be told apart, like a tie.
- Before this, a CSV with an empty `RECTIME` cell was refused as a whole. Now it uploads.
- Data quality shows "no RECTIME" for such a barcode master row.
- Database: migration `005` (runs by itself; no drop).
- Tested here: 70 backend tests pass (1 new).

### Fix: barcodes with a letter E were refused as "scientific notation"
- **Problem reported:** an upload was refused because `SUIT_BARCODE '996000027999E030'` was said to be in scientific notation (saved by Excel).
- **Cause:** GI's check took any digits–E–digits text for a spreadsheet number. But spreadsheets always write a sign after the E (`2.39960000264108E+15`), and this barcode has none: it is a real barcode.
- **Fix:** only values with a sign after the E are refused. `996000027999E030` now imports normally, in both issue uploads and barcode master uploads. Upload the same file again.
- **Unchanged:** a barcode really damaged by a spreadsheet is still refused. Its last digits are lost and can't be recovered, so importing it would merge different garments into one barcode.

### Phone UX review and plan
- Reviewed every screen on a phone-sized screen as floor staff and admin; findings and a 4-phase plan are in [UX_PLAN.md](./UX_PLAN.md), with screenshots in `docs/ux-review/`. Nothing is built yet.
- Main findings:
  - entering a 45–75-line delivery takes hundreds of taps;
  - iPhones zoom in on every number field (text under 16 px);
  - grids are cramped by empty colors and sizes;
  - Settings sections hide behind one dropdown.
- Three decisions are open: a bottom navigation bar (changes the mockup layout), a "my location" setting per phone, and grid entry for deliveries.

### README brought up to date; P1 / P2 everywhere; colors ESD and UNI
- **README** now describes the current app:
  - the two locations P1 and P2;
  - `INSERT_TIME` in Phoenix time, and `RECTIME` not used;
  - the barcode master;
  - the three issue sources (mock, Oracle, CSV upload);
  - what each role can do in Settings;
  - the link to the new scan diagrams and the current test commands.
- **Fab1 / Fab2 renamed to P1 / P2** in the requirements, build plan, to-do list and deployment guides. On the page, "this fab" now reads "this location" (Full count, Oracle values). The mock data's Oracle location codes are unchanged; they are mapped to P1 and P2.
- **New colors ESD and UNI**, listed after Grey and before Other (migration `004`, runs by itself; no database drop). If a site had already added one of them in Settings › Sizes & colors, it is kept.
  - Their Oracle `SUIT_COLOR` codes still need to be mapped in **Settings › Oracle values** when they first appear.
- `python -m gi.cli.import_once --master` reads the barcode master before importing (dev helper).
- Tested here: 69 backend tests pass. The demo data was regenerated and shows the new colors.

### Diagram: how GI processes scan data
- New page [SCAN_STATES.md](./SCAN_STATES.md) with two state diagrams: how Oracle rows become one scan (skipped, new version, barcode master), and the statuses a stored scan can have (held, ignored, before the starting count, applied) with what moves it from one to another. GitHub shows the diagrams as pictures.

### Barcode master: repeated scans and empty values are decided by it
- **Answered:** the barcode master table (formerly called the "suit master") can be updated, so one barcode can have several rows; the row with the **latest `RECTIME`** is the barcode's current type, color and size. The issue table repeats a scan once per master row, which is where the "barcodes with conflicting values" came from.
- **Decision: GI keeps only the latest version of each barcode** in its own copy (ORA-14). An older row never replaces a newer one. If two rows share the latest `RECTIME` but differ, GI can't tell which is right and doesn't use that barcode until a newer row arrives.
- **Repeated scans** (same barcode and `INSERT_TIME`, other values; ORA-15): GI keeps the row that matches the barcode master. The other rows are listed in Data quality as "same scan, not counted". If a scan already counted later comes back with a new version that the barcode master prefers, its issue moves to the right size or color.
- **Empty values:** an empty `SUIT_TYPE`, `SUIT_COLOR` or `SUIT_SIZE` is recorded (which columns were empty) and filled from the barcode master. An empty `SUIT_LEVEL` can't be filled.
- **When the barcode master can't decide** (barcode not in it, no row matches, or empty level), the scan **waits and does not count**. Data quality has a new list, **Waiting for the barcode master**, showing each such scan with its Oracle rows and what the barcode master says. Waiting scans are decided again after every barcode master upload or read.
  - Before this change, GI silently kept whichever row came first.
- **For now: upload it in Settings › Import › Barcode master** (admin). Columns `SUIT_BARCODE, SUIT_TYPE, SUIT_COLOR, SUIT_SIZE, RECTIME` (`SUIT_CATEGORY` optional; `REC_USER` and other columns ignored). The export query is in both deployment guides. Upload it again whenever the barcode master changed; a partial export with only recent rows is fine.
- **Later, with an Oracle connection:** set `ORACLE_BARCODE_MASTER_TABLE`. GI then reads the whole table every day after 02:00 (setting `BARCODE_MASTER_SYNC_HOUR`), asks it directly when a scan needs it, and offers **Read from Oracle now**.
- **Setting renamed:** `ORACLE_SUIT_TABLE` is now `ORACLE_BARCODE_MASTER_TABLE`. GI refuses to start if the old name is still set, so it can't be missed.
- **Import alerts:** a repeated scan is reported once, not again on every import that re-reads it.
- **Database:** new migration `003` (runs by itself on start-up; **no need to drop the database** this time).
- Tested here: 69 backend tests pass (8 new). Browser check of Settings › Import and Data quality. The demo now has re-labelled barcodes and empty values, all decided by the mock barcode master.

## 2026-11-23

### INSERT_TIME is Phoenix time; RECTIME is no longer used
- **Answered:** `INSERT_TIME` (the scan time = issue time) is in **Phoenix time**, not Taipei time. **Decision:** GI uses only `INSERT_TIME` and ignores `RECTIME` completely (URD ORA-03, ORA-12, ORA-13; TODO ticked).
- **How the import finds new rows now** (ORA-03): each run reads every scan from the newest one already in GI **minus 24 hours** (setting `ORACLE_LOOKBACK_HOURS`, 1–336), so a record that reaches Oracle hours after its scan is still picked up. Rows already in GI are skipped as before (same barcode + `INSERT_TIME`). The **daily sweep** still re-reads the last 3 days and alerts you if it found anything the regular import missed (records more than 24 hours late).
  - The per-location bookmarks (watermarks), the "discovery" query for new locations and the 10-minute overlap are gone; they were only needed because of `RECTIME`.
- **Time check** (ORA-13): now only flags a scan time in the future (more than 10 minutes ahead). The "record before scan" check needed `RECTIME` and was removed.
- **Days are counted by the Phoenix day of `INSERT_TIME`**, without any conversion from Taipei. Issues that were shown on the previous day before (because of the 15-hour Taipei difference) now land on the right day.
- **CSV export:** the query no longer needs `RECTIME` (updated in both deployment guides). Old exports that still have a `RECTIME` column work; the column is ignored.
- **Data quality page:** the unregistered-barcode list has one "Last scan (INSERT_TIME)" column.
- **Database set-up consolidated:** the ten step-by-step database migrations were merged into two files (`001_schema.sql`, `002_reference_data.sql`). **You must start from an empty database:** a database from an earlier version is refused at start-up with the message "This database was set up by an older GI version…".
- **What to do before deploying this version:**
  1. Drop and re-create the `gi` database, empty (`DROP DATABASE gi; CREATE DATABASE gi CHARACTER SET utf8mb4;` — the `gi` user's grants on `gi.*` stay).
  2. In the ConfigMap, set `ORACLE_INSERT_TIME_ZONE: "America/Phoenix"` (or delete the line; Phoenix is the default) and remove `ORACLE_RECTIME_ZONE` and `ORACLE_OVERLAP_MINUTES` if they are there. Optional new setting: `ORACLE_LOOKBACK_HOURS: "24"`.
  3. Run the pipeline. GI sets up the tables by itself.
  4. Enter the settings again (Oracle values, minimums, starting counts) and upload the CSV exports again.
- Tested here: 61 backend tests pass (rewritten import tests, plus a test that an old database is refused). The demo data was regenerated.

### Faster with tens of thousands of issues
- **Problem reported:** with about 40,000 issue rows (one week), the Daily grid and the data quality page loaded slowly.
- **Measured here** on a test database shaped like that week (39,000 issues, 20,000 different barcodes, 2,200 unregistered), then improved:
  - **Data quality:** 282 ms → 74 ms, and the response 247 KB → 44 KB.
    - The conflicting-barcodes check no longer re-groups every issue on each visit (219 ms → 15 ms); it reads one index and fetches details only for the barcodes it finds.
    - The page now gets the 200 most issued unregistered barcodes instead of all of them; **Find a barcode** searches the server, so any barcode can still be found. The CSV downloads still have everything.
  - **Database indexes** for the day and barcode lookups used by the Daily grid, Trends, Stock and Data quality (now part of the consolidated schema, see below). Stock summary 96 ms → 36 ms, issued per day 77 ms → 27 ms.
  - **First page load** 1.0 s → 0.5 s: the browser now fetches all script files at once.
  - In the browser, on the test database: Data quality opens in 0.3 s and the Daily grid in 0.13 s.
- **To find what is still slow on the company site:** every response now carries its server time (`Server-Timing`, visible in the browser's developer tools, Network tab). Any request over 1 second is written to the pod log as `slow request: GET /api/… took N s`; look for it with `kubectl -n gi-test logs deploy/gi -c gi | grep "slow request"`.
  - If the logged times are small but pages are still slow, the delay is outside GI (network, Ingress).
  - If they are large, the pod may be short of CPU (the example manifest asks for 0.1 CPU; a CPU limit in the company template would slow everything down) or the database server is far away.
- Tested here: 60 backend tests pass (1 new), plus a check that every script file is preloaded.

## 2026-11-20

### Trends: delivered and issued per size and color, one day at a time
- **New view in Trends: "Daily grid"** (next to Over time and Breakdown), a grid like Stock › Grid. For one garment type and location, each cell shows what was **delivered (+, blue)** and **issued (−, pink)** on a single day, with the day's totals above it (in the garment's unit).
  - The day has its own control: ‹ / › for the previous / next day, a date field to jump to any day, and **Today**. It starts on today ("so far").
  - **Decision:** this view belongs in Trends, not in Stock › Grid, which keeps showing only what is on hand now. (A Sum / Delivered-Issued switch was first planned for Stock › Grid and dropped.)
  - The 7 / 14 / 30 / 90 days switch is hidden in this view, because it always shows one day.
  - Unregistered garments are not in the grid, because their size and color are unknown.
  - The GitHub demo has the last 14 days.
- The API: `/api/stock/grid?…&day=YYYY-MM-DD` (or `&days=N`) adds `delivered` and `issued` to each cell.
- Tested here: 59 backend tests pass (1 new). Browser check on laptop and phone: today, previous days, back to Today, other garments and locations.

### Trends: Delivered moved to Breakdown; issued charts in pink
- **Decision: the "Delivered" chart was removed from Trends › Over time**, because its daily bars repeated the top half of "Deliveries vs issues"; it moved to Breakdown.
- **Trends › Breakdown now starts with "Delivered per day"**, with the range total, P1 / P2 bars, and the same hover read-out as the other charts (per location, per garment, total). "Issued per day" follows below.
  - **Decision:** it uses the same 7 / 14 / 30 / 90 days switch as "Issued per day". The Day / Week / Month switch was removed, so deliveries per week or month are no longer shown as separate bars.
- **"Issued per day" is now pink**, like issued bars everywhere else; deliveries stay blue.
- **Breakdown's By size / By location switch now lists "Delivered" first** and opens on it, like the rest of the page.

### Trends per location; same spacing on every page
- **Every Trends chart now shows P1 and P2 separately, in the same chart:**
  - **Stock on hand:** a line per garment and location, with a dot on every day (up to 31 days). The color is the garment; P1 is a solid line with filled dots, P2 a dashed line with hollow dots. The legend is a small table of today's stock per location.
  - **Deliveries vs issues, Delivered, Issued per day:** a pair of bars for each day (or week / month), P1 in the full color and P2 in a lighter shade.
  - **By size:** each bar is split into P1 and P2, with both numbers.
  - The hover read-out lists P1 and P2 separately (and per garment as P1 / P2 for issues).
  - The API also returns these per-location numbers (`byLocation`), and the old totals are unchanged.
- **The gap between the page title and the switcher is now the same on Receive, Stock, Trends and Settings.** Stock and Trends put their switcher inside the page body, while Receive and Settings had it in a band under the title; now all four use the band. Measured: 12 px on laptop, 8 px on phone, on all four pages.
- Tested here: 58 backend tests pass (1 new); screenshots on laptop and phone.

### "Leave out" seemed to do nothing; By location table removed again
- **Question answered: clicking "Leave out" seemed to do nothing.** It did work, but its message appeared at the top of the page, scrolled out of sight. On the GitHub demo that message is "read-only demo" (the demo cannot change anything); on the test site it was the confirmation.
  - **Now the result appears directly under the row you clicked**, in Settings › Data quality ("Left out · N issues no longer count…" or the error) and in Settings › Oracle values (the mapping result).
  - Choosing "Not mapped" for a value that is already mapped now explains that it cannot be undone (choose another value or Ignore). Before, the click was silently ignored.
- **Stock › Summary: the "By location" table is removed again**, because it repeated the P1 / P2 numbers shown at the top.
- Tested here: in the demo and on a test server, on rows far down the list. The message is visible next to the row each time.

### Fix: Admin passcode could not be typed; Stock summary tables
- **Bug fixed: typing the Admin passcode showed nothing**, on the GitHub demo and on the real site alike. The passcode field has an Enter-key check that answered "no" for every other key, and the browser took that as "ignore this key press". The page's view helper now never lets an event handler's answer cancel a key press or click. Tested on laptop and phone by typing the passcode key by key, the way a person does (the earlier test pasted it, which hid the bug).
- **Stock › Summary:**
  - The P1 / P2 labels above the numbers are larger.
  - **Reorder** is now a table with column titles: garment · color · size, location, on hand and minimum, most urgent first. On phones the location goes with the item, so the table fits.
  - The **By location** table is back under Reorder, with P1, P2 and a total per garment (with its unit) and the unregistered count.

### P1 and P2, boots in pairs, "Off truck", stock per location, floor staff settings
- **Fab1 and Fab2 are now called P1 and P2** everywhere in the app. Only the names changed (migration `009`, automatic): stock, history and the Oracle mapping (`SUIT_LEVEL` FAB1 → P1, FAB2 → P2) are unchanged. Oracle's own values (FAB1, FAB2) are still shown as they are in Settings › Oracle values and Data quality.
- **Boots are counted in pairs, and every quantity shows its unit.** Each garment type now has a unit: gowns and hoods in pieces, boots in pairs.
  - Receive shows "Quantity (pairs)" when Boots is chosen, the unit next to each line, and totals per unit (e.g. "60 pieces · 12 pairs"), also in the confirmation and in History.
  - Stock shows "Boots in pairs".
  - The numbers themselves don't change: one boot issue in Oracle is one pair, as before.
- **Receive: the page title is now "Off truck"** (was "Morning delivery").
- **Stock › Summary shows P1 and P2 side by side** for each garment, with the total, days of cover and today's in/out under the name, and the unregistered count per location. On phones the two numbers sit under the garment name. The separate "By location" table was removed because the columns now show the same numbers.
- **Settings › Sizes & colors, Correct stock and Full count are now open to floor staff too** (with the cleanroom lead and admin). The server allows them the same changes.
- Tested here: 57 backend tests pass (1 new). Browser check on laptop and phone: a delivery with boots and gowns (footer, confirmation, History), Stock summary, and the floor staff's Settings tabs.

### Leave out unregistered barcodes one by one; Settings by role; Admin passcode
- **Leave out, per barcode** (Settings › Data quality, lead or admin): each unregistered barcode has a **Leave out** button. This replaces the all-or-nothing switch added earlier today.
  - A left-out barcode's issues no longer count anywhere: Trends, the unregistered stock and the Stock warning. Future imports of that barcode are left out too.
  - **Count again** restores them.
  - Left-out barcodes stay in the list, struck through and tagged "left out".
  - A **Find a barcode** box reaches any barcode, not only the 50 shown.
  - Tested: leaving out one barcode removed exactly its 19 issues from the 30-day total (6,681 → 6,662); counting it again restored them, and stock stayed equal to its ledger.
- **Settings sections by role.** A section is hidden when the user can do nothing there, and the server checks the same rules:
  - Sizes & colors, Correct stock, Full count, Data quality: cleanroom lead and admin;
  - Oracle values and Import: admin only (mapping values was allowed for the lead before);
  - This device: everyone. Floor staff and viewers see only this.
- **Switching to Admin needs a passcode.** The Admin option shows a lock. Choosing it asks for the passcode; a wrong one is refused. The server also refuses admin requests without the unlock, so changing the request header does not get around it.
  - Unlocking lasts 12 hours on that device, and switching to another user locks it again.
  - **Set the passcode before deploying:** add a secret variable `GI_ADMIN_PASSCODE` to the Azure DevOps variable group `gi-test`. The pipeline puts it into the Secret `gi-secrets` as `ADMIN_PASSCODE`. Without it, Admin cannot be chosen.
  - For Docker Compose: `ADMIN_PASSCODE` in `deploy/.env`. In the GitHub demo any passcode works.
- **Database change** (migration `008`, automatic): table `excluded_barcode`; the old switch's setting is removed.
- Tested here: 56 backend tests pass (3 new). Browser check of each role's sections, the lock, wrong and right passcodes, and leaving out and restoring a barcode.

### Same scan with different values is now reported, not silently skipped
- **Problem reported:** back-to-back rows with the same barcode and `RECTIME` but different colors did not appear in "Barcodes with conflicting values".
- **Cause:** the rows also have the same `INSERT_TIME`, so GI treats them as one scan (the "each scan once" rule, ORA-02). The second row was counted as "already in GI" and dropped, so only one color was ever stored and the report could not see the conflict.
- **Now:** a row with the same barcode and `INSERT_TIME` as a stored issue but another type, color, size or level is still not counted again (only the first one counts), but it is recorded (migration `007`, table `issue_import_conflict`).
  - The report lists it, tagged "same scan, not counted".
  - The upload result says "N same scan with other values".
  - An admin alert `data conflict` is raised.
  - The same applies to the live Oracle import.
- **For files already uploaded:** upload them again. The rows already in GI are skipped as before, and the conflicting rows are now recorded. No database reset is needed.
- Tested here: 55 backend tests pass (1 new); checked in the browser with the barcode from the report.

### Barcodes looked different from the file: Excel's 15-digit limit
- **Question answered:** after an upload, barcodes such as `2399600002641084` looked different from the file, which showed `2399600002641080`.
  - **Cause:** the file was viewed in Excel. Excel keeps only 15 significant digits of a number, so the 16th digit of these barcodes is shown as 0. GI reads the file as text and stores the barcode exactly; the database value is the correct one.
  - To check a barcode in the export, open the file in a text editor, or import the column into Excel as Text.
- **Never save an export from Excel before uploading it:** the barcodes in the file would really be changed. The upload now refuses barcodes in scientific notation (e.g. `2.39960000264108E+15`), which Excel writes when it saves long numbers. The upload screen and the guides say so.
- **Also changed (safeguard, found while investigating):** trailing spaces are now removed from barcodes in both the CSV upload and the live Oracle import, so both store the same value. These spaces are padding added by fixed-width Oracle `CHAR` columns or exports that line up their columns. Leading and inner spaces are still kept. Rows already stored with such padding are trimmed automatically (migration `006`).
  - If the same scan is in the database both with and without padding, it was counted twice, and the migration leaves both rows unchanged. List them with `SELECT suit_barcode, insert_time FROM issue_import WHERE suit_barcode <> RTRIM(suit_barcode);`.
- Tested here: 54 backend tests pass (2 new). The migration was checked on padded test data, including a duplicate pair.

### Import issues from a CSV export of Oracle
- **New: Settings › Import › Upload an Oracle export** (admin). The test site cannot reach Oracle yet, so issue rows can be exported from Oracle to a CSV file and uploaded.
- **Nothing is counted twice:** rows already in GI (same `SUIT_BARCODE` and `INSERT_TIME`, the rule from ORA-02) are skipped. Uploading the same file again, or files with overlapping dates, only adds the new rows. A later switch to the live Oracle connection also skips the rows already uploaded.
- **The file is checked first:** if any row can't be read (missing column, a date without time or seconds), nothing is imported and the problem lines are listed. Only `STATE = 'EMPLOYEE GOWN ISSUE'` rows are used.
- **Times must include seconds**, because the duplicate check compares `INSERT_TIME` to the second. The recommended export query writes `YYYY-MM-DD HH24:MI:SS`; Oracle's default style (`20-NOV-26 09.15.30 AM`) also works. Don't open and save the file in Excel, which drops the seconds.
- **New setting `ISSUE_SOURCE=csv`:** no automatic import and no "import stale" warning; issues come only from uploads. Uploaded rows are classified like imported ones: map the values in Settings › Oracle values, and enter the starting counts.
- Steps and the export query: [KUBERNETES_DEPLOYMENT.md §7](./KUBERNETES_DEPLOYMENT.md) and [DEPLOYMENT_SOP.md §8.4](./DEPLOYMENT_SOP.md).
- **Database change** (migration `003`, applied automatically): the import history records uploads and their file names.
- Tested here:
  - 18 new tests (44 in total pass): date formats, a bad row rejecting the whole file, re-uploads and overlapping files;
  - in the browser, on an empty database with `ISSUE_SOURCE=csv`: two overlapping exports in different date formats, then the first one again. 2,471 distinct issues were stored, with nothing counted twice.

### Barcodes with conflicting values
- **New report in Settings › Data quality: barcodes issued with more than one type / color / size combination.** One barcode is one garment, so these point to suit master problems, e.g. a re-used or re-labelled barcode.
  - Each combination is listed with how often it was seen, its first and last `INSERT_TIME` as in Oracle, and the locations.
  - "unregistered" marks GOWN / OTHER / OTHER rows. A barcode that is unregistered first and complete later was registered in between.
  - Values are compared exactly, so `WHITE` and `white` count as different.
  - **Download CSV** lists all of them; the page shows the 50 with the most issues.
- Tested here: 52 backend tests pass (1 new); checked in the browser.

### New sizes and color, leaving out unregistered garments, exact barcodes
- **New color Grey and sizes XSM, 5XLG, 6XLG, 7XLG, UNI**, for every installation (migration `005`, automatic).
  - Size order: XSM, SM, MED, LG, XLG, 2XLG–7XLG, UNI, Other.
  - If one was already added in Settings › Sizes & colors, it is simply kept.
  - Stock grids, Receive and the full count show them straight away; map Oracle size codes to them in Settings › Oracle values.
- **Unregistered garments can be left out of the issued numbers** (Settings › Data quality › "Leave out", lead only). Many unregistered barcodes turned out to be dirty data.
  - Left out: Trends (issued per day, the weekday average, deliveries vs issues, breakdown) and the Stock warning ignore them.
  - They are still imported and listed on the data quality page, so you can switch back at any time.
- **Question answered: where "Last seen" comes from.** It is the scan time (`INSERT_TIME`) of the barcode's latest issue, converted to Phoenix time, which is 15 hours behind the Taipei time stored in Oracle. That is one reason the values could not be found in the raw file.
  - The column is now called "Last scan (Phoenix)", and a new column "INSERT_TIME (Oracle)" shows the same moment exactly as stored in Oracle, so you can search for it in your export.
- **Bugs found and fixed while checking why the barcodes could not be found in the raw file:**
  - **Runs of spaces:** the page merged several spaces in a barcode into one (normal HTML behaviour). Barcodes are now shown with their exact spaces; hovering shows the barcode in quotes.
  - **Quote characters:** the CSV upload guessed the file's quoting rules from the data and could guess wrong. A barcode with a quote character, e.g. `Q"7 7`, was stored as `Q"7 7"`. It now reads the separator from the header line only and always uses standard CSV quoting.
  - **Leading and trailing spaces:** the CSV upload removed them from barcodes. Barcodes are now kept exactly as exported, like the live Oracle import.
  - **Case and trailing spaces in the database:** the database treated barcodes that differ only in upper/lower case or trailing spaces as the same. The data quality list merged them, and a second row could be skipped as a "duplicate". Barcodes are now compared exactly (migration `005`) and may be up to 255 characters.
  - **The "Download CSV" file** now quotes every field, so barcodes with commas or spaces at the ends survive Excel. It also has the Oracle `INSERT_TIME` column.
- **If you uploaded files before this version**, the barcodes stored then had their outer spaces removed, and some quote characters may be wrong. To get exact barcodes, drop and re-create the `gi` database and upload the files again (steps from today: drop, re-create, restart the pods).
- Tested here: 51 backend tests pass (7 new). In the browser: a file with messy barcodes (`AB   1203`, `  0000  `, `X-1, BAD`, `Q"7 7`) was imported and shown exactly, and switching to "Leave out" changed the weekday average from 580 to 565 and removed the Stock warning.

### Upload progress and clearer mapping messages
- **Progress while importing a CSV file:** the page shows the upload percentage, then "Importing N of M rows (x %)" with a progress bar. The import now runs in the background on the server and saves its progress in the database after every 500 rows, so it works with several replicas and large files don't run into request time limits. Tested with a 29,754-row file: 27,051 issue rows imported in about 12 seconds, with the progress updating throughout.
  - If a pod restarts during an import, the rows done so far are kept; uploading the file again finishes it (rows already in GI are skipped).
  - Database change (migration `004`, automatic): the run records the number of rows in the file.
- **Question answered: "0 held rows applied" after mapping a value is expected at first.** A row is released only when all four of its values (`SUIT_TYPE`, `SUIT_COLOR`, `SUIT_SIZE`, `SUIT_LEVEL`) are mapped. With real data nothing is mapped yet, so the first mappings release nothing. Also, without a starting count, released rows are "before the starting count", not applied.
  - The confirmation now says what happened, e.g. "SUIT_LEVEL FAB1 mapped · 1,575 held rows released (1,575 before the starting count) · 15,155 rows with this value still wait for their other values to be mapped".
- 45 backend tests pass (1 new).

### Demo and upload screen
- **The GitHub demo now lets you choose the user** (Settings › This device), so you can see what floor staff, the lead, an admin or a viewer can do, e.g. the CSV upload as Admin. The data stays the same and nothing is saved; an upload in the demo says it is read-only.
- **The "Choose file" button** for the CSV upload now looks like the other buttons, with the chosen file's name and size next to it.
- Release notes: the port 8000 / user 1000 change and the start-up without MariaDB were moved to 2026-11-19, the day they were done.

## 2026-11-19

### Port 8000 and user 1000 (company Kubernetes)
- **First deployment problem found:** with Istio in the cluster, both health checks returned 500. The company deployment checks port **8000**, but GI listened on 3000, so nothing answered and the Istio sidecar reported 500.
- **GI now listens on port 8000 by default** (image, `PORT` setting, `deploy/k8s/deployment.yaml`, Compose, docs). `PORT` can still change it.
- **The image runs as user 1000** (was 10001), as the company setup expects; `runAsUser`/`runAsGroup` in `deployment.yaml` match.
- Explained (no change): `backend/.env` is only read when running the app locally; `deploy/.env` is only for Docker Compose; neither is in the image. Without Compose, the database settings (`MARIADB_HOST`, `MARIADB_USER`, `MARIADB_PASSWORD`, `MARIADB_DATABASE`) are passed as environment variables: `docker run --env-file`, or in Kubernetes the ConfigMap plus the Secret `gi-secrets`.
- Tested here: the image on port 8000 as user 1000 with a read-only filesystem (healthy), and the 25 backend tests.

### Starts even when MariaDB cannot be reached
- **Before:** GI set up the database before starting the web server. If MariaDB could not be reached, the app exited and the pod restarted over and over, with no clear message.
- **Now:** the web server starts at once and the database setup retries in the background (after 5 s, then up to every 60 s):
  - liveness (`/healthz`) stays OK, so the pod is not restarted;
  - readiness (`/api/health`) returns 503 with the reason, e.g. "database not reachable or not set up (… Can't connect to MySQL server …)", which is also logged;
  - once MariaDB answers, GI creates its tables, starts the issue import and becomes ready by itself.
- Users still cannot use the site while MariaDB is unreachable: GI has nothing to show without its data. What changed is that the cause is clear and recovery needs no restart.
- Tested here: a container started with MariaDB stopped stayed up and reported the reason; it became ready about 10 s after MariaDB was started. 26 backend tests pass (1 new).

### Python backend and a web page without a build step
- **Decision: no Node.js anywhere.** The company CI builds images from the company's Python base image, so:
  - the backend was rewritten in Python (FastAPI);
  - the web page is now plain HTML, CSS and JavaScript, with no React and no build step.
  The API paths and JSON did not change, and the pages look and behave the same (checked screen by screen against the previous version).
- **New `Dockerfile`**: a Python base image (build argument `PYTHON_IMAGE`; any Python 3.10+), then `pip install -r requirements.txt`, then the app.
  - The package layer is rebuilt only when `requirements.txt` changes.
  - Optional: a PyPI mirror (`PIP_INDEX_URL`), a proxy, and the company root certificate.
  - The image is about 270 MB (was 350 MB). Tested on Python 3.10 and 3.12.
- **Azure DevOps pipeline**: `Docker@2` ignores build arguments with `buildAndPush`, so the pipeline now builds and pushes in two steps and passes the company base image from the variable `pythonImage`.
- **Mock Oracle data is generated in memory** by the server (the same rows on every replica for a given day). The mock-data volume and the start-up script are gone.
- **Kubernetes**: the image runs as user 10001 (was 1000).
- **Small fixes found along the way**:
  - garment icons now show in the GitHub demo (a relative icon path was resolved against the stylesheet);
  - posting a delivery also works on plain-HTTP sites (the random key needed HTTPS);
  - health-check requests are no longer written to the access log.
- **Tested here**:
  - the 23 earlier tests ported to pytest, plus 2 new ones (25 pass);
  - the device-detection tests;
  - browser checks of every screen, laptop and phone: posting and correcting a delivery, stock grid and minimum, chart read-outs, settings, switching user and layout;
  - Docker Compose;
  - two read-only, non-root containers: migrations ran once, one imported, and the other took over after a clean stop.
- **Merged into `main`** as [hltsai9/GI#2](https://github.com/hltsai9/GI/pull/2).
- Docs updated: README, [DEPLOYMENT_SOP.md](./DEPLOYMENT_SOP.md), [KUBERNETES_DEPLOYMENT.md](./KUBERNETES_DEPLOYMENT.md) §6, [BUILD_PLAN.md](./BUILD_PLAN.md) §1. The GitHub demo data was refreshed.

### Kubernetes with Azure DevOps
- **Deployment target decided**: the company Kubernetes cluster, built and deployed by Azure DevOps, with the company's on-premise MariaDB. New guide: [KUBERNETES_DEPLOYMENT.md](./KUBERNETES_DEPLOYMENT.md); files in `deploy/k8s/` and `deploy/azure-pipelines.yml`.
- **Passwords**: stored as a secret variable in Azure DevOps (optionally Azure Key Vault). The pipeline copies them into the Kubernetes Secret `gi-secrets`, which the pod reads as `MARIADB_PASSWORD`. They are never in git or the image.
- **New database settings** `MARIADB_HOST`, `MARIADB_USER`, `MARIADB_PASSWORD`, `MARIADB_DATABASE`, so only the password is secret and it needs no URL-encoding. `MARIADB_URL` still works.
- **Several replicas for a stable site** (2 by default, rolling updates without downtime):
  - only the replica holding a MariaDB lock runs the import, and another takes over if it dies;
  - migrations run under a lock too;
  - readiness depends on the database, liveness does not;
  - pods shut down cleanly.
- **Mock data is now the same for a given day on every replica.** Mock barcodes are unique per garment (Blue and Black garments used to share them), and the GitHub demo data was refreshed.
- **Tested here**:
  - two instances starting together: migrations ran once, one imported, and the other took over after a clean stop;
  - the image running read-only and non-root with no extra privileges;
  - readiness 503 / liveness 200 while the database was down;
  - the documented demo-load command;
  - 23 backend tests.

### One image for the whole app
- **Decision: frontend and backend ship as one Docker image (`gi`)**, built from the `Dockerfile` at the repository root. The backend now also serves the web page, so there is no separate nginx container. Deployment is two containers: `app` and the official MariaDB image, which can be replaced by an existing MariaDB server.
- **First deployment without Oracle**: `ISSUE_SOURCE=mock` (the default) generates realistic issue data inside the container. Switching to Oracle later needs no rebuild, only settings (SOP §8.3).
- **Tested here**:
  - a fresh install;
  - the web page, its files and the API served from the one container, with correct caching;
  - loading the demo history and posting a delivery;
  - running the image alone without Compose;
  - all 21 backend tests.
- **[DEPLOYMENT_SOP.md](./DEPLOYMENT_SOP.md) rewritten for the one-image setup.** The separate frontend/backend Dockerfiles, nginx and the frontend-only demo image from earlier today were removed.

### Web page on its own (demo mode)
- **The frontend image can be built as a self-contained demo** (`--build-arg VITE_DEMO=true`). It includes the recorded mock data, so the site can be checked on the company network before the backend and database are set up. Steps: [DEPLOYMENT_SOP.md §5A](./DEPLOYMENT_SOP.md).
- **nginx now starts even when there is no backend**: it looks up the backend's address per request instead of at startup. Normal images do not include the demo data.

### Ready for Docker (company test environment)
- **Three containers**, started together with `deploy/docker-compose.yml`:
  - `frontend` (nginx serving the web page and forwarding `/api`);
  - `backend` (API plus the import scheduler);
  - `mariadb` (optional, if an existing MariaDB server is used instead).
- **Settings** go in `deploy/.env` (template: `deploy/.env.example`). The database is set up automatically on start.
- **Company networks**: proxy, `127.0.0.1` proxies (`BUILD_NETWORK=host`), a company root certificate, an internal npm mirror and mirrored base images are all supported. Building and running were tested end to end here, including the backup and restore.
- **Test installs work out of the box**:
  - the four test users are created when `DEV_AUTH=true`;
  - with mock data, its codes are mapped automatically;
  - the demo history can be loaded inside the containers.
- **The Source Serif font is now part of the app**, so pages look right on networks without Google Fonts.
- **New SOP**: [DEPLOYMENT_SOP.md](./DEPLOYMENT_SOP.md) covers prerequisites, configuration, building (including company proxies and offline hosts), first-time setup with mock or real Oracle data, updates and rollback, backups (`deploy/backup.sh`), security and troubleshooting.

### Trends charts
- **Instant hover read-out**: hovering (or tapping on a phone) shows the date and that day's numbers right away. The hovered bar stays solid while the others dim, and the stock lines get a guide line with dots. This replaces the browser's slow, tiny tooltip.

### Look and feel
- **Restyled to match the mockups** (`design/mockups`):
  - the app now uses the Broadsheet design system stylesheet unchanged, with the mockup's layout;
  - small blue kicker above a large page title;
  - full-width segmented controls with the selected option in blue;
  - dropdowns with the label inside the box;
  - blue garment icons and 44 px −/+ steppers;
  - the "Post delivery" bar pinned at the bottom;
  - the mockup's stock grid colors and chart styles (cyan / magenta / ink lines, in-and-out bars).
- **Settings**: on phones the section is chosen from a dropdown (seven sections do not fit in one row). The layout switch and the dev user picker moved to **Settings › This device**, so the sidebar footer matches the mockup.

### Navigation and demo
- **Navigation icons**: Receive, Stock, Trends and Settings now use Phosphor Icons (Regular): truck, stack, chart-line-up, gear-six.
- **Phone tabs**: icon above the label, the four tabs share the width, so all fit even on a 320 px phone.
- **Demo on GitHub Pages is live**: https://hltsai9.github.io/GI/. It is the real frontend reading recorded mock data, and it is read-only (saving shows a "demo" message).

### Notes
- Release notes now use Phoenix time, and `CLAUDE.md` asks every session to add what was done that day.

## 2026-11-18

### First build (backend + frontend)
- **Backend** (`backend/`, Node.js + TypeScript, Fastify, MariaDB):
  - SQL migrations for the reviewed schema, reference data and a dev seed.
  - Stock ledger as the only way stock changes, with a nightly check that stock equals the sum of its ledger.
  - Deliveries: post (a retry never double-posts), correct (difference only), void.
  - Starting count with an as-of cut-off: keeps later deliveries, applies issues scanned after it.
  - Stock corrections; a full spot check also clears the unregistered count.
  - Oracle import:
    - per-location `RECTIME` bookmarks, paging on `RECTIME` + barcode, daily 3-day catch-up sweep;
    - Taipei/Phoenix time conversion;
    - an alert whenever `RECTIME` is before the scan;
    - rows with unmapped values held until mapped;
    - the unregistered bucket for GOWN / OTHER / OTHER rows.
  - Mock Oracle data generator that behaves like the real table. A real Oracle source is ready (`ISSUE_SOURCE=oracle`).
  - 21 automated tests.
- **Frontend** (`frontend/`, React + Vite):
  - phone or laptop layout by device type;
  - Receive, Stock, Trends and Settings screens;
  - Broadsheet design tokens.
- **Bug found and fixed while testing**: the regular import skipped rows when a page of results ended in the middle of rows sharing the same `RECTIME` second. The daily sweep caught it on the first run.
- **GitHub**: `main` branch created from the first commit; pull request [hltsai9/GI#1](https://github.com/hltsai9/GI/pull/1) opened; Pages workflow added.

### Decisions recorded (URD v0.6 → v0.10)
- **Unregistered garments**: a barcode missing from the suit master is reported as GOWN / OTHER / OTHER whatever it really is. Its type, color and size are all unknown, so it goes to a per-fab "unregistered" bucket (not to Gowns). The data quality report lists these barcodes for the vendor.
- **Oracle times**: `INSERT_TIME` = scan time = issue time, in Taipei time. `RECTIME` = when the record was entered, in Phoenix time, usually within ~15 h.
  - Issues are counted on the Phoenix day of the scan.
  - The import follows `RECTIME`, with a separate bookmark per location, because `RECTIME` is only in order within a location.
- **Both fabs are in Phoenix**: days and times are shown in Phoenix time.
- **Columns are Oracle `DATE`.**
- **Simplifications**:
  - no cancellations, so reversal handling was removed;
  - tablets use the laptop layout;
  - gowns, hoods and boots only for v1.
- **Status rules** for imported issues defined: one `classifyIssue` function, plus re-checks when a value is mapped or a starting count is saved.

### Data model review applied
-
  - `app_user` / `is_ignored` names;
  - `DATETIME(6)`;
  - real foreign keys instead of "type + id" pairs;
  - `delivery_correction` table;
  - `issue_import.issued_at` / `location_id` plus indexes;
  - `audit_log`;
  - stock correction reasons as an `ENUM`;
  - snapshot stock empty before go-live.
- **Import interval** can be set from 5 minutes to 12 hours. Issues always count on the day they happened; a longer interval only delays them.

## 2026-10-21

- **No handheld scanners; MariaDB** instead of PostgreSQL (URD v0.2).
- **Background corrected** (URD v0.3):
  - floor staff stop counting and only enter deliveries;
  - issues come from the issuing system's Oracle database;
  - stock = starting count + deliveries − issues;
  - the lead wants deliveries per period, issues per day and stock now.
- **Oracle issue table**: rows with `STATE = 'EMPLOYEE GOWN ISSUE'`, one row per garment, `SUIT_LEVEL` = location; GOWN / OTHER / OTHER rows are known to be wrong (URD v0.4).
- **Layout by device type** (phone / laptop) instead of by window width.
- **Open questions** moved to the `docs/TODO.md` checklist (URD v0.5).
- **Data model walkthrough** (evening, review only, no file changes): how the current balance (`stock_item`) and the history (`ledger_entry`) work together, how trends are calculated, and a list of 10 schema fixes, applied on 2026-11-18.

## 2026-10-19

- **Project started** from the UI mockups: User Requirements Document (URD v0.1), build plan and the mockups added to the repository.
