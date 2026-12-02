// Captures the phone screens for design/flows/index.html (the user-flow prototype) from the running app.
// Every tap is its own step, tab and Section menu included, so a reader sees exactly where to go.
// Run it against a local GI with the demo data (it posts a delivery, corrects stock, sets minimums and resets P2's
// starting count, so reload the demo data afterwards):
//   cd backend && DEV_AUTH=true python -m gi.cli.demo
//   DEV_AUTH=true ADMIN_PASSCODE=proto python -m gi.server        # in another terminal
//   node design/flows/capture.js                                  # Playwright, from the repository root
//   cd backend && DEV_AUTH=true python -m gi.cli.demo             # put the demo data back
// It rewrites design/flows/screens/*.jpg and the step list inside design/flows/index.html.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname);
const PASSCODE = process.env.ADMIN_PASSCODE || 'proto';
const steps = [];

const wait = (p, ms = 700) => p.waitForTimeout(ms);
const segOpt = (p, group, text) => p.locator(`.seg[aria-label="${group}"] .seg-opt`, { hasText: text }).first();
const btn = (p, text) => p.locator('button', { hasText: text }).first();
const tabBtn = (p, name) => p.locator('nav.ph-tabs button', { hasText: name });

/** One flow on one phone. Steps are numbered in the order they are shown (`order` groups let the go-live flow be
 *  captured out of order, because resetting P2's starting count would change the screens that follow it). */
class Flow {
  constructor(p, id, role) { Object.assign(this, { p, id, role, where: '', group: 0, n: 0 }); }

  async step(title, text, tap, tapLabel, opts = {}) {
    const p = this.p;
    let box = null;
    if (tap) {
      if (!opts.noScroll) await tap.evaluate((e) => e.scrollIntoView({ block: 'center' })).catch(() => {});
      await wait(p, 300);
      box = await tap.boundingBox();
      if (!box) throw new Error(`no box for ${this.id}: ${title}`);
    } else await wait(p, 300);
    const id = `${this.id}-${String(this.group).padStart(2, '0')}${String(++this.n).padStart(2, '0')}`;
    await p.screenshot({ path: `${OUT}/screens/${id}.jpg`, type: 'jpeg', quality: 78 });
    steps.push({ flow: this.id, id, title, text, tapLabel: tapLabel ?? null, screen: opts.screen ?? this.where, role: opts.role ?? this.role,
      nav: !!opts.nav, box: box && { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) } });
    console.log('ok', id, title);
  }

  /** "Tap Settings in the bottom bar", then go there. */
  async tab(name, where, opts = {}) {
    await this.step(`Go to ${name}`, `Tap ${name} in the bar at the bottom of the screen.`, tabBtn(this.p, name), `${name} (bottom bar)`, { noScroll: true, nav: true, ...opts });
    await tabBtn(this.p, name).click(); await wait(this.p, 1000);
    await this.p.evaluate(() => document.querySelector('.p-body')?.scrollTo(0, 0));
    this.where = where;
  }

  /** Settings: open the Section menu, then choose a section (two steps, the menu shown open). */
  async section(name, opts = {}) {
    const p = this.p;
    await p.evaluate(() => document.querySelector('.p-body')?.scrollTo(0, 0));
    const dd = p.locator('.dd-btn', { hasText: 'Section' }).first();
    await this.step('Open the Section menu', 'Settings has several sections. The menu at the top shows the one you are in; tap it to see the others (each person sees only the sections they can use).', dd, 'Section menu', { nav: true, noScroll: true, ...opts });
    await dd.click(); await wait(p, 400);
    const opt = p.locator('.dd-menu [role=option]', { hasText: name }).first();
    await this.step(`Choose ${name}`, `Tap ${name} in the menu.`, opt, name, { nav: true, noScroll: true, ...opts });
    await opt.click(); await wait(p, 1000);
    this.where = `Settings › ${name}`;
  }

  /** A switch at the top of a page (Summary / Grid, New delivery / History, …). */
  async seg(group, text, title, why, where, opts = {}) {
    await this.step(title, why, segOpt(this.p, group, text), text, { nav: true, ...opts });
    await segOpt(this.p, group, text).click(); await wait(this.p, 1000);
    if (where) this.where = where;
  }
}

async function open(b, user, hash = '') {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(({ user }) => {
    if (sessionStorage.getItem('init')) return;
    sessionStorage.setItem('init', '1');
    localStorage.clear();
    localStorage.setItem('gi.view', 'phone');
    localStorage.setItem('gi.devUser', user);
  }, { user });
  const p = await ctx.newPage();
  await p.goto(`http://localhost:8000/${hash}`);
  await wait(p, 1500);
  return p;
}

/** Floor staff → admin through Settings › This device (recorded as steps when `f` records). */
async function signInAsAdmin(f, record) {
  const p = f.p;
  if (record) {
    await f.tab('Settings', 'Settings');
    await f.section('This device');
  } else {
    await tabBtn(p, 'Settings').click(); await wait(p);
    await p.locator('.dd-btn', { hasText: 'Section' }).first().click();
    await p.locator('.dd-menu [role=option]', { hasText: 'This device' }).click(); await wait(p);
  }
  const dd = p.locator('.dd-btn', { hasText: 'Signed in as' });
  if (record) await f.step('Open "Signed in as"', 'Until company sign-in (SSO) is connected, each person picks their role here.', dd, 'Signed in as');
  await dd.click(); await wait(p, 400);
  const opt = p.locator('.dd-menu [role=option]', { hasText: 'admin' });
  if (record) await f.step('Choose the admin', 'Admin has a lock: it needs the passcode.', opt, 'Avery (admin)', { noScroll: true });
  await opt.click(); await wait(p, 400);
  await p.locator('input[aria-label="Admin passcode"]').fill(PASSCODE);
  if (record) await f.step('Type the passcode, then Unlock', 'The passcode is kept in a secret pipeline variable; ask the project owner. The phone stays signed in as admin until someone switches user.', btn(p, 'Unlock'), 'Unlock');
  await btn(p, 'Unlock').click(); await wait(p, 1200);
  f.where = 'Settings › This device';
}

(async () => {
  fs.rmSync(`${OUT}/screens`, { recursive: true, force: true });
  fs.mkdirSync(`${OUT}/screens`, { recursive: true });
  const b = await chromium.launch();

  // ───────── Floor staff ─────────
  {
    const p = await open(b, 'dev-floor');
    const f = new Flow(p, 'floor', 'floor');
    f.where = 'Receive › New delivery';
    const cell = (size, color) => p.locator(`input[aria-label="${size} ${color}"]`);
    await f.step('GI opens on Receive', 'On a phone, floor staff start on Receive › New delivery, ready for the morning delivery. Choose the garment at the top…', segOpt(p, 'Delivery garment', 'Gowns'), 'Gowns');
    await f.step('…and the location', 'P1 or P2. Both stay chosen while you type.', segOpt(p, 'Delivery location', 'P1'), 'P1');
    await f.step('Type what came in', 'Each box is one size and color, always in the same place. Tap a box and type how many came.', cell('MED', 'White'), 'MED · White');
    await cell('MED', 'White').fill('20'); await cell('MED', 'White').press('Enter');
    await wait(p, 100); await p.keyboard.type('15'); await p.keyboard.press('Enter');
    await cell('LG', 'White').fill('25'); await cell('XLG', 'Blue').fill('10'); await cell('XLG', 'Blue').press('Tab'); await wait(p);
    await f.step('Enter moves to the next box', 'Enter (or Next on the keyboard) jumps to the next box. To add another location, switch at the top: what was typed is kept, and stays on the phone until posted.', segOpt(p, 'Delivery location', 'P2'), 'P2');
    await segOpt(p, 'Delivery location', 'P2').click(); await wait(p);
    await cell('SM', 'White').fill('12'); await cell('SM', 'White').press('Tab'); await wait(p);
    await f.step('Check the total, then post', 'The buttons under the grid ("Gowns P1 · 70") jump back to what was entered. The total is at the bottom, by the thumb.', btn(p, 'Post delivery'), 'Post delivery', { noScroll: true });
    await btn(p, 'Post delivery').click(); await wait(p, 1500);
    await f.step('Posted', 'Stock goes up straight away. To fix a delivery later, open History at the top.', segOpt(p, 'Receive view', 'History'), 'History', { nav: true });
    await segOpt(p, 'Receive view', 'History').click(); await wait(p, 1200);
    f.where = 'Receive › History';
    const first = p.locator('.p-body button[aria-expanded]').first();
    await f.step('Open a delivery', 'Recent deliveries, newest first. Tap one to open it.', first, 'The latest delivery');
    await first.click(); await wait(p, 900);
    const q = p.locator('input.fix-qty');
    await f.step('Type the right quantity', 'Tap the wrong quantity and type what really came (the old number is selected, so typing replaces it). Enter moves to the next line. Void delivery takes the whole delivery out of stock again (it asks first).', q.first(), 'A quantity');
    await q.first().fill(String(Number(await q.first().inputValue()) + 2)); await q.first().press('Tab'); await wait(p, 400);
    await f.step('Check the changes, then save', 'Every change is listed under the lines ("10 → 12, +2"), with what it does to stock. One Save correction saves them all; nothing is sent before.', btn(p, 'Save correction'), 'Save correction');
    await btn(p, 'Save correction').click(); await wait(p, 1200);

    await f.tab('Settings', 'Settings');
    await f.section('Correct stock');
    const cc = (size, color) => p.locator(`input.correct-cell[aria-label^="${size} ${color}:"]`);
    await f.step('Correct stock', 'For when GI\'s number is wrong. Choose garment and location at the top; each box shows GI\'s number in grey. Type what is on the shelf only where it differs.', cc('MED', 'White'), 'MED · White');
    const ph0 = Number(await cc('MED', 'White').getAttribute('placeholder')) || 0;
    await cc('MED', 'White').fill(String(Math.max(0, ph0 - 2))); await cc('MED', 'White').press('Tab'); await wait(p, 500);
    const reason = p.locator('.dd-btn', { hasText: 'Reason' });
    await f.step('Each change is listed', 'The list under the grid shows each change ("12 → 10, −2"). Switch garment or location to add more, then pick one reason for all of them.', reason, 'Reason');
    await reason.click(); await wait(p, 300);
    const spot = p.locator('.dd-menu [role=option]', { hasText: 'Spot check' });
    await f.step('Choose the reason', 'Spot check, Damaged, Found, Miscount at delivery, or Other (with a note).', spot, 'Spot check', { noScroll: true });
    await spot.click(); await wait(p, 400);
    await f.step('Save', 'One save for every change in the list.', btn(p, 'Save 1 correction'), 'Save 1 correction');
    await btn(p, 'Save 1 correction').click(); await wait(p, 500);
    await f.step('Confirm', 'Saving always asks first. Every correction is logged. Correct stock never changes the Unregistered count.', p.locator('.sheet .btn-primary'), 'Save', { noScroll: true });
    await p.locator('.sheet .btn-primary').click(); await wait(p, 1200);
    await f.step('Saved', 'The change shows under Recent corrections.', null, null);
    await p.close();
  }

  // ───────── Cleanroom lead ─────────
  {
    const p = await open(b, 'dev-lead');
    const f = new Flow(p, 'lead', 'lead');
    f.where = 'Stock › Summary';
    await f.step('GI opens on Stock', 'The lead starts on Stock › Summary: on hand per garment at P1 and P2, with today\'s ↑ in and ↓ out under each number.', null, null);
    await p.locator('.p-body').evaluate((e) => { const r = [...e.querySelectorAll('h4')].find((x) => x.textContent.startsWith('Reorder')); r?.scrollIntoView({ block: 'start' }); });
    await f.step('Reorder', 'Further down: the items below their minimum, most urgent first. This is what to order.', null, null);
    await p.evaluate(() => document.querySelector('.p-body')?.scrollTo(0, 0));
    await f.seg('Stock view', 'Grid', 'Open the grid', 'Tap Grid at the top to see one garment and location by size and color.', 'Stock › Grid');
    const pink = p.locator('button.cell[aria-label*="below"]:not([disabled])').first();
    const anyCell = (await pink.count()) ? pink : p.locator('button.cell:not([disabled])').first();
    await f.step('Tap an item', 'Pink ▼ = below minimum, grey ▽ = close to it. Sizes and colors never stocked here are hidden (Show all brings them back).', anyCell, 'A pink ▼ box');
    await anyCell.click(); await wait(p, 800);
    const minField = p.locator('.sheet input[aria-label^="Alert below"]');
    await f.step('Type the minimum', 'The sheet shows the item. Type the new minimum ("Alert below"); nothing is saved yet.', minField, 'Alert below', { noScroll: true });
    await minField.fill(String(Number(await minField.inputValue() || 0) + 5)); await wait(p, 300);
    await f.step('Save it', 'One save. The item moves on or off Reorder.', p.locator('.sheet button', { hasText: 'Save' }), 'Save', { noScroll: true });
    await p.locator('.sheet button', { hasText: 'Save' }).click(); await wait(p, 1000);
    await p.locator('.sheet button[aria-label="Close"]').click(); await wait(p, 400);
    await f.seg('Grid shows', 'Minimums', 'Many minimums at once', 'To set many items, switch the grid to Minimums.', 'Stock › Grid › Minimums');
    const mc = p.locator('input.min-cell');
    await f.step('Type the minimums', 'Every box is now the minimum of that size and color. Type the new numbers; Enter moves to the next box. Clear a box to remove its minimum. You can switch garment or location too.', mc.nth(0), 'The first box');
    await mc.nth(0).fill(String(Number(await mc.nth(0).inputValue() || 0) + 10)); await mc.nth(0).press('Enter');
    await wait(p, 200); await p.keyboard.type('6'); await mc.nth(1).press('Tab'); await wait(p, 400);
    await f.step('Save them together', 'Changed boxes are marked and listed under the grid. Nothing is sent until Save, which saves them all at once.', p.locator('.save-bar button'), 'Save 2 minimums', { noScroll: true });
    await p.locator('.save-bar button').click(); await wait(p, 1200);
    await f.step('Saved', 'Switch back to On hand to see the colors and the ▼ marks with the new minimums.', null, null);
    await f.tab('Trends', 'Trends › Over time');
    await f.step('Trends', 'Stock, deliveries and issues over 7, 14, 30 or 90 days. Touch and drag on a chart to read a day.', null, null);
    await f.seg('Trends view', 'Daily grid', 'Open the daily grid', 'For one day by size and color.', 'Trends › Daily grid');
    await f.step('Daily grid', 'What was delivered (+) and issued (−) per size and color, with totals. ‹ › changes the day.', p.locator('button[aria-label="Previous day"]'), 'Previous day', { noScroll: true });
    await f.tab('Settings', 'Settings');
    await f.section('Data quality');
    await f.step('Data quality', 'Garments issued with a barcode that isn\'t registered, per day, and the list of those barcodes. Download it for the vendor as Excel (all 16 digits kept).', btn(p, 'Download Excel'), 'Download Excel');
    await p.close();
  }

  // ───────── Admin ─────────
  {
    const p = await open(b, 'dev-floor');
    const f = new Flow(p, 'admin', 'admin');
    f.where = 'Receive › New delivery';
    await signInAsAdmin(f, true);
    await f.section('Import');
    await f.step('Upload the issue table', 'Without an Oracle connection, upload the issue-table export (CSV) here. A progress bar shows the upload and the import.', p.locator('label[for="csvfile"], #csvfile').first(), 'Choose file');
    await f.step('Upload the barcode master', 'The barcode master export goes here: checked first, then saved in the background. With Oracle, both are read by themselves.', p.locator('label[for="masterfile"], #masterfile').first(), 'Choose file');
    await p.locator('.p-body').evaluate((e) => e.scrollTo(0, e.scrollHeight));
    await f.step('Alerts and recent runs', 'At the bottom: each import run (new / applied / held rows) and the alerts. Mark an alert checked once handled.', null, null);
    await f.section('Oracle values');
    await f.step('Map Oracle values', 'Map each value Oracle uses (garment type, color, size, location) to GI\'s. New ones are at the top; issues using an unmapped value wait.', p.locator('.p-body .dd-btn', { hasText: 'GI value' }).first(), 'GI value');
    await f.section('Options');
    await f.step('Site options', 'Switches that apply to everyone. "One line at a time" in Receive is off by default, so New delivery shows only the size × color grid; turn it on to also offer line-by-line entry.', p.locator('.seg[aria-label="One line at a time"] .seg-opt', { hasText: 'On' }), 'On / Off');
    await f.section('Full count');
    await f.step('Full count (admin only)', 'After floor staff count every garment at a location, the admin enters it here. Boxes left empty keep their number. Saving sets the location\'s Unregistered count back to 0, which is why only an admin can.', btn(p, 'Save spot check'), 'Save spot check');
    await f.tab('Receive', 'Receive › New delivery');
    await f.seg('Receive view', 'History', 'Open History', 'To clear a test delivery.', 'Receive › History');
    const first = p.locator('.p-body button[aria-expanded]').first();
    await f.step('Open the test delivery', 'Tap the delivery to open it.', first, 'A delivery');
    await first.click(); await wait(p, 800);
    const del = btn(p, 'Delete test delivery');
    await f.step('Delete test delivery', 'Test site only: removes the delivery completely and recalculates stock. A real wrong delivery is voided instead.', del, 'Delete test delivery (admin)');
    await del.click(); await wait(p, 500);
    await f.step('Confirm', 'Asks first. (Here: Cancel, to keep the demo delivery.)', p.locator('.sheet .btn-secondary'), 'Cancel', { noScroll: true });
    await p.close();
  }

  // ───────── Go-live ─────────
  // Shown in order 1–4, but captured as 1–3, then 5–6 (minimums, check), then 4 (starting count): resetting P2's
  // count to show an empty starting count would otherwise change the Stock screens that follow it.
  {
    const p = await open(b, 'dev-floor');
    const f = new Flow(p, 'golive', 'admin');
    await signInAsAdmin(f, false);
    f.group = 1; f.n = 0;
    await f.step('Start signed in as admin', 'Steps 1–4 are for the admin (floor staff count the shelves for step 4). Sign in as admin in Settings › This device first; the Admin flow shows it tap by tap.', p.locator('.dd-btn', { hasText: 'Signed in as' }), 'Signed in as: Admin');
    await f.section('Sizes & colors');
    await f.step('1 · Check sizes and colors', 'The lists should match what is on the shelves. Add a missing size or color; removing one only hides it.', p.locator('.p-body input').first(), 'New size');
    await f.section('Import');
    await f.step('2 · Load the issue data', 'Upload the barcode master first, then the issue table. With Oracle connected this happens every few minutes by itself.', p.locator('label[for="masterfile"], #masterfile').first(), 'Choose file');
    await f.section('Oracle values');
    await f.step('3 · Map the Oracle values', 'Map every value marked New. Test areas → Ignore. Until mapped, issues using it wait and don\'t count.', p.locator('.p-body .dd-btn', { hasText: 'GI value' }).first(), 'GI value');
    await f.section('Full count');   // the menu steps (3 → 4); the Full count page itself is captured later

    // 5–6, before the reset.
    f.group = 3; f.n = 0;
    await f.tab('Stock', 'Stock › Summary', { role: 'lead' });
    await f.seg('Stock view', 'Grid', 'Open the grid', 'Minimums are set in Stock › Grid.', 'Stock › Grid', { role: 'lead' });
    await f.seg('Grid shows', 'Minimums', '5 · Set the minimums', 'Switch the grid to Minimums: every box is the minimum of that size and color.', 'Stock › Grid › Minimums', { role: 'lead' });
    const mc = p.locator('input.min-cell');
    await f.step('5 · Type them, then save', 'Type a minimum in each box (Enter moves on), for each garment and location, then save them all at once. Items without a minimum never appear under Reorder.', mc.nth(0), 'The first box', { role: 'lead' });
    await f.seg('Grid shows', 'On hand', 'Back to on hand', 'When the minimums are saved, switch back.', 'Stock › Grid', { role: 'lead' });
    await f.seg('Stock view', 'Summary', 'Open the summary', '', 'Stock › Summary', { role: 'lead' });
    await f.step('6 · Check it', 'Stock › Summary should match the shelves. Also: no unchecked alerts in Settings › Import, no scans waiting in Settings › Data quality. Keep the manual count for two weeks and compare.', null, null, { role: 'lead' });

    // 4, after resetting P2 (not recorded).
    await tabBtn(p, 'Settings').click(); await wait(p);
    await p.locator('.dd-btn', { hasText: 'Section' }).first().click();
    await p.locator('.dd-menu [role=option]', { hasText: 'Full count' }).click(); await wait(p, 900);
    await segOpt(p, 'Location', 'P2').click(); await wait(p, 800);
    await btn(p, 'Reset P2 starting count').click(); await wait(p, 400);
    await p.locator('.sheet .btn-primary').click(); await wait(p, 1500);
    await p.reload(); await wait(p, 1500);
    await p.locator('.dd-btn', { hasText: 'Section' }).first().click();
    await p.locator('.dd-menu [role=option]', { hasText: 'Full count' }).click(); await wait(p, 900);
    f.group = 2; f.n = 0; f.where = 'Settings › Full count';
    await f.seg('Location', 'P2', '4 · Starting count: choose the location', 'Floor staff count everything on the shelves at a quiet moment, with no delivery half put away; the admin enters it. Choose the location first.', null, { noScroll: true });
    await f.step('4 · Enter each garment', 'Type the counts for Gowns, then switch to Hoods and Boots at the top. Empty boxes count as 0.', segOpt(p, 'Garment', 'Hoods'), 'Hoods', { noScroll: true });
    await f.step('4 · When counting finished', 'Set the time counting finished (Phoenix time). Issues scanned after it reduce stock; deliveries add to it.', p.locator('input[type="datetime-local"]').first(), 'Counting finished at');
    await f.step('4 · Save the starting count', 'Saves and asks to confirm. Done once per location; later mistakes are fixed with Correct stock.', btn(p, 'Save starting count'), 'Save starting count');
    await f.tab('Stock', 'Stock › Summary', { role: 'lead' });
    await p.close();

    // Show order: groups 1, 2, 3; the last recorded tab step (4 → 5) belongs between groups 2 and 3, and the Stock
    // tab step recorded first in group 3 is dropped in its favour.
    const go = steps.filter((x) => x.flow === 'golive');
    const g3first = go.find((x) => x.id.startsWith('golive-03'));
    const tabTo5 = go[go.length - 1];
    const ordered = [...go.filter((x) => x.id.startsWith('golive-01')), ...go.filter((x) => x.id.startsWith('golive-02')),
      ...go.filter((x) => x.id.startsWith('golive-03') && x !== g3first)];
    fs.rmSync(`${OUT}/screens/${g3first.id}.jpg`);
    ordered.splice(ordered.indexOf(tabTo5), 1);
    ordered.splice(ordered.findIndex((x) => x.id.startsWith('golive-03')), 0, tabTo5);
    steps.splice(0, steps.length, ...steps.filter((x) => x.flow !== 'golive'), ...ordered);
  }

  const page = `${OUT}/index.html`;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Phoenix' });
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8')
    .replace(/\/\*steps\*\/[\s\S]*?\/\*end\*\//, `/*steps*/${JSON.stringify(steps)}/*end*/`)
    .replace(/<span id="captured">[^<]*<\/span>/, `<span id="captured">${today}</span>`));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
