# GI — Getting started

GI (Garment Inventory) keeps the cleanroom garment stock for **P1** and **P2**. Floor staff enter the deliveries; the
garments people take are read from the gowning system automatically; GI works out what is on the shelves.

- **Test site:** `<your GI address>` (on the company network)
- **Demo with sample data:** https://hltsai9.github.io/GI/ (read-only, nothing is saved)

Works on a phone (the main way to use it) and on a laptop. On a phone the tabs are at the bottom:
**Receive · Stock · Trends · Settings**.

## First time on a phone or laptop

1. Open the address in the phone's browser. Optional: **Add to Home Screen**, so it opens like an app.
2. Go to **Settings › This device** and choose who you are under **Signed in as**: Floor staff, Cleanroom lead,
   Viewer or Admin. (Company sign-in comes later; for now, pick your role.)
   - **Admin** asks for a passcode. Ask the project owner for it.
3. If the layout looks wrong for your device (a phone showing the laptop layout), switch it under **This device**.

| Role | Can do |
|---|---|
| **Floor staff** | Enter and fix deliveries, full count, correct stock, add sizes and colors |
| **Cleanroom lead** | Everything floor staff can, plus minimum stock levels and the data quality page |
| **Admin** | Everything, plus importing files, mapping Oracle values and checking alerts |
| **Viewer** | Look only |

## Floor staff

### Enter this morning's delivery — Receive
1. Open **Receive › New delivery**.
2. Choose **Size × color grid** (recommended) or **One line at a time**.
3. **Grid:** pick the garment (Gowns / Hoods / Boots) and the location (P1 / P2) at the top. Type how many came in
   each box. **Enter** (or **Next** on the keyboard) moves to the next box.
   - Every size and color is always in the same place. The garment, location and color names stay at the top
     while you scroll.
   - Tap a box that already has a number to replace it.
   - Switch to another garment or location at the top; what you typed is kept. The buttons under the grid
     (e.g. "Gowns P1 · 120") jump back to what you entered.
   - Clear a box to remove that line.
4. **One line at a time:** choose garment, color, size and location, type the quantity, tap **Add line**. The phone
   remembers your last choices.
5. Check the total at the bottom and tap **Post delivery**. Stock goes up straight away.

What you type is kept on the phone until you post, even if the page reloads or the connection drops.

### Fix a delivery — Receive › History
Open the delivery, change a line with **− / +** and tap **Save correction**. Stock changes by the difference and a
note of the change is kept. **Void delivery** takes all of it out of stock again (you are asked to confirm).

### Count everything — Settings › Full count
- **First time for a location (starting count):** count everything on the shelves, enter the numbers for each
  garment (empty boxes count as 0), set **Counting finished at** to when you finished, and tap **Save starting
  count**. GI's stock for that location starts from this count. It is done **once per location**.
- **Later (full spot check):** enter what is on the shelves and tap **Save spot check**. Items you leave empty keep
  their number. This also sets the location's *Unregistered* count back to 0.

### Fix one item — Settings › Correct stock
For when one item's number is wrong: choose garment, color, size and location, type what is **on the shelf**, pick
a reason (Spot check, Damaged, Found, Miscount at delivery, Other) and tap **Save correction**. To fix a delivery,
use Receive › History instead.

## Cleanroom lead

### Stock
- **Summary:** what is on hand per garment at P1 and P2. Under each number: what came in (**↑**) and went out (**↓**)
  today. **Unregistered** shows garments issued with a barcode that isn't registered (their size and color are
  unknown). **Reorder** lists the items below their minimum, most urgent first.
- **Grid:** one garment and location as sizes × colors. Pink **▼** = below minimum, grey **▽** = close to it.
  Tap a number to see the item and to set its **minimum** (the level that triggers "reorder").

### Trends
- **Over time:** stock, deliveries and issues over 7, 14, 30 or 90 days.
- **Breakdown:** deliveries and issues per day, by size and by location.
- **Daily grid:** for one day, what was delivered (+) and issued (−) per size and color. Use ‹ › to change the day.

### Data quality — Settings › Data quality
Garments issued with an unregistered barcode, per day, and the list of those barcodes for the vendor to register
(**Download Excel**: barcodes keep all their digits). A barcode that is only bad data can be **left out** of the issued numbers.

## Admin

- **Settings › Import:** upload exports of the Oracle **issue table** and of the **barcode master** (CSV files),
  see the last imports, and check the **alerts** (mark them checked once handled).
- **Settings › Oracle values:** map each value Oracle uses (garment type, color, size, location) to GI's. New values
  appear at the top; issues with an unmapped value wait until it is mapped.
- **Clearing test entries (test site):** in **Receive › History**, open a delivery and tap **Delete test delivery
  (admin)** to remove it completely; stock is recalculated. In **Settings › Full count**, **Reset P1 (or P2) starting
  count (admin)** undoes that location's full count, so a new starting count can be entered. Both ask to confirm.
  For a real delivery that was wrong, use **Void delivery** instead.
- Before people start: map the Oracle values, upload the barcode master and the issues, and make sure each location
  has its **starting count**. Until then, issues show in Trends but don't change stock.

## Good to know
- Numbers on screen refresh every minute; the issues come in every few minutes.
- Days are counted in **Phoenix time**.
- Stock can go **negative** when a delivery wasn't entered: enter or fix the delivery rather than correcting stock.

## Found a problem?
Send the project owner: what you were doing, the screen (a screenshot helps), the time, and your role.
