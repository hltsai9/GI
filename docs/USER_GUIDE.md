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
| **Floor staff** | Enter and fix deliveries, correct stock, add sizes and colors |
| **Cleanroom lead** | Everything floor staff can, plus minimum stock levels and the data quality page |
| **Admin** | Everything, plus importing files, mapping Oracle values, checking alerts and entering the **full count** |
| **Viewer** | Look only |

## How to start (go-live, once per location)

Do these in order. Steps 1–4 are for the admin (floor staff help count in step 4), step 5 for the cleanroom lead. P1 and P2
can go live on different days.

1. **Sizes and colors** — *Settings › Sizes & colors.* Check that the list matches what is on the shelves (add any
   missing size or color; remove the ones you never use, they are only hidden).
2. **Issue data** — *Settings › Import* (admin). Upload the **barcode master** export first, then the **issue
   table** export. (With an Oracle connection this happens by itself every few minutes.)
3. **Oracle values** — *Settings › Oracle values* (admin). Map every value at the top marked **New**: each garment
   type, color, size and location Oracle uses to GI's. Set test areas to **Ignore**. Until a value is mapped, the
   issues that use it wait and don't count.
4. **Full count (starting count)** — *Settings › Full count* (admin only; floor staff count the shelves), at a quiet moment:
   - Count when no delivery is half put away: either shelve the morning delivery **and** enter it in *Receive*
     before you count, or count first and shelve and enter it afterwards. (Counting a delivery that is also entered
     after the count would add it twice; entering one before the count that isn't on the shelves would lose it.)
   - Choose the location (P1 or P2). Count **everything** on the shelves and enter the numbers for **Gowns, Hoods
     and Boots** (switch at the top). Empty boxes count as 0.
   - Set **Counting finished at** to the time you finished counting, then **Save starting count** and confirm.
   - From that moment GI's stock for the location starts from your count: garments issued after that time reduce
     it, deliveries add to it. This is done once per location; mistakes later are fixed with *Correct stock*.
5. **Minimums** — *Stock › Grid* (cleanroom lead). Switch the grid to **Minimums**: every box is the minimum
   ("alert below") of that size and color. Type the numbers (**Enter** moves to the next box), switch garment and
   location for the others, then tap **Save N minimums** once. An item below its minimum turns pink (▼) and appears under **Reorder** on
   *Stock › Summary*; below 1.5 × the minimum it shows grey (▽, close to minimum). Items first created by a delivery
   start with a minimum of 2; items without a minimum never appear under Reorder.
6. **Check it** — *Stock › Summary*: the numbers should match the shelves. *Settings › Import*: no alerts left
   unchecked. *Settings › Data quality*: no scans waiting.

### Every day after that
- **Floor staff:** enter each delivery when it arrives (*Receive*). Fix a wrong one in *Receive › History*.
- **Admin (test site without Oracle):** upload the latest issue export, and the barcode master when it changed.
- **Cleanroom lead:** check **Reorder** on *Stock › Summary*; glance at *Trends*.
- **From time to time:** a full spot check (*Settings › Full count*, entered by an admin) brings the shelves and GI
  back in line and clears the location's *Unregistered* count.
- **Trial period:** keep the manual count for the first two weeks and compare it with GI daily; tell the project
  owner about any difference.

## Floor staff

### Enter this morning's delivery — Receive
1. Open **Receive › New delivery**.
2. **Grid:** pick the garment (Gowns / Hoods / Boots) and the location (P1 / P2) at the top. Type how many came in
   each box. **Enter** (or **Next** on the keyboard) moves to the next box.
   - Every size and color is always in the same place. The garment, location and color names stay at the top
     while you scroll.
   - Tap a box that already has a number to replace it.
   - Switch to another garment or location at the top; what you typed is kept. The buttons under the grid
     (e.g. "Gowns P1 · 120") jump back to what you entered.
   - Clear a box to remove that line.
3. **One line at a time** (only if an admin turned it on in *Settings › Options*; off by default): choose garment,
   color, size and location, type the quantity, tap **Add line**. The phone remembers your last choices.
4. Check the total at the bottom and tap **Post delivery**. Stock goes up straight away.

What you type is kept on the phone until you post, even if the page reloads or the connection drops.

**Entering a delivery late** (e.g. Friday's delivery on Monday): above the grid, choose **Earlier** instead of
*Received now* and set the day and time it really came (Phoenix time, up to 7 days back). Then enter it as usual.
Stock goes up straight away, and Trends and History show it on the right day.
- If any of its items were counted or corrected after that time, GI lists them and asks first. If those garments
  were already on the shelf when they were counted, the count includes them: take them out of the delivery, or
  tap **Cancel**. Tap **Post anyway** only if they were put away after the count.
- A time before the location's starting count is refused: that count already includes everything on the shelf.
- For a delivery more than 7 days old, fix the numbers in *Settings › Correct stock* instead.

### Fix a delivery — Receive › History
Open the delivery, tap a wrong quantity and type the right number (**Enter** moves to the next line). Every change is
listed under the lines ("10 → 12, +2") with what it does to stock; tap **Save correction** once to save them all.
Stock changes by the difference and a note of the change is kept. **Void delivery** takes all of it out of stock again (you are asked to confirm).

### Fix one or more items — Settings › Correct stock
For when GI's number is wrong for some items (floor staff, lead and admin). It never changes the *Unregistered* count. Choose the garment and location at the top: the grid shows every
size and color, each box with **GI's number in grey**. Type what is **on the shelf** only in the boxes that differ
(**Enter** moves to the next box). The list under the grid shows each change ("12 → 10, −2"); you can switch garment
or location and add more. Pick a reason (Spot check, Damaged, Found, Miscount at delivery, Other with a note) and tap
**Save corrections**, then confirm. To fix a delivery, use Receive › History instead.

## Cleanroom lead

### Stock
- **Summary:** what is on hand per garment at P1 and P2. Under each number: what came in (**↑**) and went out (**↓**)
  today. **Unregistered** shows garments issued with a barcode that isn't registered (their size and color are
  unknown). **Reorder** lists the items below their minimum, most urgent first.
- **Grid:** one garment and location as sizes × colors. Pink **▼** = below minimum, grey **▽** = close to it.
  Tap a number to see the item; type its **minimum** ("alert below", the level that triggers "reorder") and tap
  **Save**. To set many at once, switch the grid to **Minimums**, type them, and tap **Save N minimums**. Nothing is
  saved while you type; clearing a box removes that minimum.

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
- **Settings › Options:** switches for everyone. **"One line at a time" in Receive** is off by default (New delivery
  shows only the size × color grid); turn it on to also offer line-by-line entry.
- **Settings › Oracle values:** map each value Oracle uses (garment type, color, size, location) to GI's. New values
  appear at the top; issues with an unmapped value wait until it is mapped.
- **Clearing test entries (test site):** in **Receive › History**, open a delivery and tap **Delete test delivery
  (admin)** to remove it completely; stock is recalculated. In **Settings › Full count**, **Reset P1 (or P2) starting
  count (admin)** undoes that location's full count, so a new starting count can be entered. Both ask to confirm.
  For a real delivery that was wrong, use **Void delivery** instead.
- **Settings › Full count (admin only):** count everything at one location and enter it.
  - **First time (starting count):** count everything on the shelves, enter the numbers for each garment (empty
    boxes count as 0), set **Counting finished at** to when counting finished, and tap **Save starting count**. GI's
    stock for that location starts from this count. Done **once per location**.
  - **Later (full spot check):** enter what is on the shelves and tap **Save spot check**. Items left empty keep their
    number. This also sets the location's *Unregistered* count back to 0, which is why only an admin can do it.
- Before people start: see **How to start** above.

## Good to know
- Numbers on screen refresh every minute; the issues come in every few minutes.
- Days are counted in **Phoenix time**.
- Stock can go **negative** when a delivery wasn't entered: enter or fix the delivery rather than correcting stock.

## Found a problem?
Send the project owner: what you were doing, the screen (a screenshot helps), the time, and your role.
