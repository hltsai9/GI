// Captures the phone screens for design/flows/index.html (the user-flow prototype) from the running app.
// Run it against a local GI with the demo data (it posts a delivery, corrects stock and resets P2's starting count,
// so reload the demo data afterwards):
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
fs.mkdirSync(`${OUT}/screens`, { recursive: true });
const steps = [];

const seg = (p, group, text) => p.locator(`.seg[aria-label="${group}"] .seg-opt`, { hasText: text }).first();
const btn = (p, text) => p.locator('button', { hasText: text }).first();
const wait = (p, ms = 700) => p.waitForTimeout(ms);

async function section(p, name) {
  await p.locator('.dd-btn', { hasText: 'Section' }).first().click();
  await p.locator('.dd-menu [role=option]', { hasText: name }).first().click();
  await wait(p, 900);
}

async function shot(p, flow, id, title, text, tap, tapLabel, opts = {}) {
  let box = null;
  if (tap) {
    const el = typeof tap === 'function' ? tap() : tap;
    if (!opts.noScroll) await el.evaluate((e) => e.scrollIntoView({ block: 'center' })).catch(() => {});
    await wait(p, 300);
    box = await el.boundingBox();
    if (!box) throw new Error(`no box for ${id}`);
  } else if (opts.keep) {
    await wait(p, 300);
  } else if (opts.scrollTop !== undefined) {
    await p.evaluate((y) => window.scrollTo(0, y), opts.scrollTop);
    await wait(p, 300);
  }
  await p.screenshot({ path: `${OUT}/screens/${id}.jpg`, type: 'jpeg', quality: 78 });
  steps.push({ flow, id, title, text, tapLabel: tapLabel ?? null,
    box: box && { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) } });
  console.log('ok', id);
}

async function open(b, user, hash, extra = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(({ user, extra }) => {
    if (sessionStorage.getItem('init')) return;
    sessionStorage.setItem('init', '1');
    localStorage.clear();
    localStorage.setItem('gi.view', 'phone');
    localStorage.setItem('gi.devUser', user);
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  }, { user, extra });
  const p = await ctx.newPage();
  await p.goto(`http://localhost:8000/${hash}`);
  await wait(p, 1500);
  return p;
}

async function becomeAdmin(p, flow, id, record) {
  await p.locator('nav.ph-tabs button', { hasText: 'Settings' }).click();
  await wait(p);
  await section(p, 'This device');
  const dd = p.locator('.dd-btn', { hasText: 'Signed in as' });
  if (record) await shot(p, flow, `${id}-a`, 'Sign in as admin', 'Settings › This device. Until company sign-in (SSO) is connected, each person picks their role here. Admin is locked.', dd, 'Open "Signed in as"');
  await dd.click();
  await p.locator('.dd-menu [role=option]', { hasText: 'admin' }).click();
  await wait(p, 400);
  await p.locator('input[aria-label="Admin passcode"]').fill(PASSCODE);
  if (record) await shot(p, flow, `${id}-b`, 'Type the admin passcode', 'Choosing Admin asks for the passcode (kept in a secret pipeline variable). The phone remembers it until someone switches user.', btn(p, 'Unlock'), 'Unlock');
  await btn(p, 'Unlock').click();
  await wait(p, 1200);
}

const tab = (p, name) => p.locator('nav.ph-tabs button', { hasText: name });

(async () => {
  const b = await chromium.launch();

  // ───────── Floor staff, every day ─────────
  {
    const F = 'floor';
    const p = await open(b, 'dev-floor', '');
    await shot(p, F, 'floor-1', 'Opens on Receive', 'Floor staff land on Receive › New delivery. Choose the garment and location once at the top.', seg(p, 'Delivery garment', 'Gowns'), 'Garment: Gowns');
    const cell = (size, color) => p.locator(`input[aria-label="${size} ${color}"]`);
    await shot(p, F, 'floor-2', 'Type what came in', 'Each box is one size and color, always in the same place. Tap a box and type how many came.', cell('MED', 'White'), 'Tap MED · White');
    await cell('MED', 'White').fill('20'); await cell('MED', 'White').press('Enter');
    await p.keyboard.type('15'); await p.keyboard.press('Enter');
    await cell('LG', 'White').fill('25'); await cell('XLG', 'Blue').fill('10'); await cell('XLG', 'Blue').press('Tab');
    await wait(p);
    await shot(p, F, 'floor-3', 'Enter moves to the next box', 'Enter (or Next) jumps to the next box. Switch garment or location at the top: what was typed is kept, and stays on the phone until posted.', seg(p, 'Delivery location', 'P2'), 'Switch to P2');
    await seg(p, 'Delivery location', 'P2').click(); await wait(p);
    await cell('SM', 'White').fill('12'); await cell('SM', 'White').press('Tab'); await wait(p);
    await shot(p, F, 'floor-4', 'Check the total, then post', 'Buttons under the grid ("Gowns P1 · 70") jump back to what was entered. The total sits at the bottom, by the thumb.', btn(p, 'Post delivery'), 'Post delivery', { noScroll: true });
    await btn(p, 'Post delivery').click(); await wait(p, 1500);
    await shot(p, F, 'floor-5', 'Posted', 'Stock goes up straight away. The grid is empty again for the next delivery.', seg(p, 'Receive view', 'History'), 'History');
    await seg(p, 'Receive view', 'History').click(); await wait(p, 1200);
    const first = p.locator('.p-body button[aria-expanded]').first();
    await shot(p, F, 'floor-6', 'History', 'Recent deliveries, newest first. Tap one to fix it.', first, 'Open the latest delivery');
    await first.click(); await wait(p, 900);
    const plus = p.locator('button[aria-label="increase quantity"]').first();
    await shot(p, F, 'floor-7', 'Fix a delivery', 'Change a line with − / +, then Save correction: stock changes by the difference and a note is kept. Void delivery takes it all out of stock again (asks first).', plus, 'Tap + on a line');
    await plus.click(); await wait(p, 400);
    await shot(p, F, 'floor-8', 'Save the correction', 'The changed line is marked; Save correction is now active.', btn(p, 'Save correction'), 'Save correction');
    await btn(p, 'Save correction').click(); await wait(p, 1200);

    await tab(p, 'Settings').click(); await wait(p);
    await section(p, 'Correct stock'); await wait(p, 800);
    const cc = (size, color) => p.locator(`input.correct-cell[aria-label^="${size} ${color}:"]`);
    await shot(p, F, 'floor-9', 'Correct stock', 'Settings › Correct stock: every size and color with GI\'s number in grey. Type what is on the shelf only where it differs.', cc('MED', 'White'), 'Tap MED · White');
    const ph0 = Number(await cc('MED', 'White').getAttribute('placeholder')) || 0; await cc('MED', 'White').fill(String(Math.max(0, ph0 - 2))); await cc('MED', 'White').press('Tab'); await wait(p, 500);
    const reason = p.locator('.dd-btn', { hasText: 'Reason' });
    await shot(p, F, 'floor-10', 'Each change is listed', 'The list under the grid shows each change ("12 → 3, −9"). Switch garment or location to add more. Pick one reason for all of them.', reason, 'Pick a reason');
    await reason.click(); await p.locator('.dd-menu [role=option]', { hasText: 'Spot check' }).click(); await wait(p, 400);
    const save = btn(p, 'Save 1 correction');
    await save.click(); await wait(p, 500);
    await shot(p, F, 'floor-11', 'Confirm', 'Saving always asks first, in a sheet that works in every phone browser.', p.locator('.sheet .btn-primary'), 'Confirm', { noScroll: true });
    await p.locator('.sheet .btn-primary').click(); await wait(p, 1200);

    await p.close();
  }

  // ───────── Cleanroom lead ─────────
  {
    const L = 'lead';
    const p = await open(b, 'dev-lead', '');
    await shot(p, L, 'lead-1', 'Opens on Stock › Summary', 'On hand per garment at P1 and P2, with today\'s ↑ in and ↓ out under each number.', null, null, { scrollTop: 0 });
    const reorder = p.locator('.p-body', { hasText: 'Reorder' }).getByText('Reorder', { exact: false }).last();
    await reorder.evaluate((e) => e.scrollIntoView({ block: 'start' }));
    await shot(p, L, 'lead-2', 'Reorder', 'Further down: items below their minimum, most urgent first. This is what to order today. Next: the Grid view at the top.', null, null, { keep: true });
    await p.evaluate(() => window.scrollTo(0, 0));
    await seg(p, 'Stock view', 'Grid').click(); await wait(p, 1000);
    const pink = p.locator('button.cell[aria-label*="below"]:not([disabled])').first();
    const anyCell = (await pink.count()) ? pink : p.locator('button.cell:not([disabled])').first();
    await shot(p, L, 'lead-3', 'Stock grid', 'One garment and location as sizes × colors. Pink ▼ = below minimum, grey ▽ = close to it. Empty sizes and colors are trimmed (Show all brings them back).', anyCell, 'Tap a pink ▼ cell');
    await anyCell.click(); await wait(p, 800);
    await shot(p, L, 'lead-4', 'Item details and minimum', 'A sheet opens over the grid: on hand, recent moves, and Alert below with − / +. Changing it moves the item on or off Reorder.', p.locator('.sheet button[aria-label*="minimum"]').last(), 'Raise the minimum', { noScroll: true });
    await p.locator('.sheet button[aria-label="Close"]').click(); await wait(p, 400);
    await tab(p, 'Trends').click(); await wait(p, 1500);
    await shot(p, L, 'lead-5', 'Trends › Over time', 'Stock, deliveries and issues over 7, 14, 30 or 90 days. Touch and drag on a chart to read a day.', seg(p, 'Trends view', 'Daily grid'), 'Daily grid', { noScroll: true });
    await seg(p, 'Trends view', 'Daily grid').click(); await wait(p, 1200);
    await shot(p, L, 'lead-6', 'Trends › Daily grid', 'For one day: what was delivered (+) and issued (−) per size and color, with totals. ‹ › changes the day.', p.locator('button[aria-label="Previous day"]'), 'Previous day', { noScroll: true });
    await tab(p, 'Settings').click(); await wait(p);
    await section(p, 'Data quality'); await wait(p, 1000);
    const dl = btn(p, 'Download Excel');
    await shot(p, L, 'lead-7', 'Data quality', 'Garments issued with a barcode that isn\'t registered, per day. Download the list for the vendor as Excel (all 16 digits kept).', dl, 'Download Excel');
    await p.close();
  }

  // ───────── Admin ─────────
  {
    const A = 'admin';
    const p = await open(b, 'dev-floor', '#settings');
    await becomeAdmin(p, A, 'admin-1', true);
    await p.evaluate(() => window.scrollTo(0, 0));
    await section(p, 'Import'); await wait(p, 1000);
    await shot(p, A, 'admin-2', 'Import: issue table', 'Settings › Import. Without an Oracle connection, upload the issue-table export (CSV). A progress bar shows the upload and the import.', p.locator('label[for="csvfile"], #csvfile').first(), 'Choose the issue file');
    await shot(p, A, 'admin-3', 'Import: barcode master', 'The barcode master export goes here too: checked first, then saved in the background. With Oracle, both are read automatically.', p.locator('label[for="masterfile"], #masterfile').first(), 'Choose the barcode master file');
    const alertsHead = p.locator('h2, h3, h4, .kicker', { hasText: /Alerts/ }).first();
    await shot(p, A, 'admin-4', 'Alerts and recent runs', 'Each import run with new / applied / held rows. Alerts (a held issue, a new Oracle value) are marked checked once handled.', null, null, { scrollTop: 99999 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await section(p, 'Oracle values'); await wait(p, 1000);
    const map = p.locator('.p-body .dd-btn', { hasText: 'GI value' }).first();
    await shot(p, A, 'admin-5', 'Oracle values', 'Map each value Oracle uses (garment type, color, size, location) to GI\'s. New values are at the top; issues using an unmapped value wait.', map, 'Pick the GI value');
    await p.evaluate(() => window.scrollTo(0, 0));
    await section(p, 'Data quality'); await wait(p, 1000);
    const ties = p.locator('h2, h3, h4, .kicker, summary', { hasText: /disagree|same latest|tie/i }).first();
    await shot(p, A, 'admin-6', 'Data quality (admin view)', 'Admins also see barcodes whose master rows disagree and scans waiting for the barcode master, each with a download.', (await ties.count()) ? ties : btn(p, 'Download Excel'), 'Check the lists');
    await p.evaluate(() => window.scrollTo(0, 0));
    await section(p, 'Full count'); await wait(p, 900);
    await shot(p, A, 'admin-6-b', 'Full spot check (admin only)', 'Settings › Full count is only for admins. After floor staff count every garment at a location, the admin enters it here. Boxes left empty keep their number. Saving sets the location\'s Unregistered count back to 0, which is why floor staff and the lead cannot.', btn(p, 'Save spot check'), 'Save spot check');
    await tab(p, 'Receive').click(); await wait(p);
    await seg(p, 'Receive view', 'History').click(); await wait(p, 1200);
    await p.locator('.p-body button[aria-expanded]').first().click(); await wait(p, 800);
    const del = btn(p, 'Delete test delivery');
    await shot(p, A, 'admin-7', 'Clear test entries', 'On the test site an admin can delete a test delivery completely (stock is recalculated). Real mistakes use Void instead.', del, 'Delete test delivery (admin)');
    await del.click(); await wait(p, 500);
    await shot(p, A, 'admin-8', 'Confirm delete', 'Asks before deleting. The same goes for Reset starting count in Settings › Full count.', p.locator('.sheet .btn-secondary'), 'Cancel (keep it)', { noScroll: true });
    await p.close();
  }

  // ───────── Go-live (last: it resets P2's starting count) ─────────
  {
    const G = 'golive';
    const p = await open(b, 'dev-floor', '#settings');
    await becomeAdmin(p, G, 'go-0', false);
    await p.evaluate(() => window.scrollTo(0, 0));
    await section(p, 'Sizes & colors'); await wait(p, 800);
    await shot(p, G, 'go-1', '1 · Sizes and colors (admin)', 'Check the list matches the shelves. Add a missing size or color; removing one only hides it.', p.locator('.p-body input').first(), 'Add a size');
    await p.evaluate(() => window.scrollTo(0, 0));
    await section(p, 'Import'); await wait(p, 1000);
    await shot(p, G, 'go-2', '2 · Load the issue data (admin)', 'Upload the barcode master first, then the issue table. With Oracle connected this happens every few minutes by itself.', p.locator('label[for="masterfile"], #masterfile').first(), 'Barcode master first');
    await p.evaluate(() => window.scrollTo(0, 0));
    await section(p, 'Oracle values'); await wait(p, 1000);
    await shot(p, G, 'go-3', '3 · Map Oracle values (admin)', 'Map every value marked New. Test areas → Ignore. Until mapped, issues using it wait and don\'t count.', p.locator('.p-body .dd-btn', { hasText: 'GI value' }).first(), 'Map each New value');
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.evaluate(() => window.scrollTo(0, 0));
    await tab(p, 'Stock').click(); await wait(p, 1000);
    await seg(p, 'Stock view', 'Grid').click(); await wait(p, 1000);
    await shot(p, G, 'go-6', '5 · Minimums (cleanroom lead)', 'Stock › Grid: for each garment and location, tap an item and set Alert below. Items without a minimum never appear under Reorder.', p.locator('button.cell:not([disabled])').first(), 'Tap an item, set Alert below');
    await p.evaluate(() => window.scrollTo(0, 0));
    await seg(p, 'Stock view', 'Summary').click(); await wait(p, 1000);
    await shot(p, G, 'go-7', '6 · Check it', 'Stock › Summary should match the shelves; Import has no unchecked alerts; Data quality has no scans waiting. Keep the manual count for two weeks and compare.', null, null, { scrollTop: 0 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await tab(p, 'Settings').click(); await wait(p);
    await section(p, 'Full count'); await wait(p, 900);
    await seg(p, 'Location', 'P2').click(); await wait(p, 800);
    const reset = btn(p, 'Reset P2 starting count');
    await reset.click(); await wait(p, 400);
    await p.locator('.sheet .btn-primary').click(); await wait(p, 1500);
    await p.reload(); await wait(p, 1500); await section(p, 'Full count'); await seg(p, 'Location', 'P2').click(); await wait(p, 900);
    await p.evaluate(() => window.scrollTo(0, 0));
    await shot(p, G, 'go-4', '4 · Starting count (admin)', 'Floor staff count the shelves; an admin enters it (Full count is admin only). At a quiet moment, with no delivery half put away. Choose the location, count everything, switch Gowns / Hoods / Boots at the top. Empty boxes count as 0.', seg(p, 'Garment', 'Hoods'), 'Next garment: Hoods');
    const fin = p.locator('input[type="datetime-local"], input[type="time"]').first();
    await shot(p, G, 'go-5', '4 · Counting finished at', 'Set the time counting finished, then Save starting count. From that moment, issues after that time reduce stock and deliveries add to it. Once per location.', btn(p, 'Save starting count'), 'Save starting count');
    await p.close();
  }

  const go = steps.filter((x) => x.flow === 'golive').sort((x, y) => x.id.localeCompare(y.id));
  steps.splice(0, steps.length, ...steps.filter((x) => x.flow !== 'golive'), ...go);
  const page = `${OUT}/index.html`;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Phoenix' });
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8')
    .replace(/\/\*steps\*\/[\s\S]*?\/\*end\*\//, `/*steps*/${JSON.stringify(steps)}/*end*/`)
    .replace(/<span id="captured">[^<]*<\/span>/, `<span id="captured">${today}</span>`));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
