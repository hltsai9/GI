import { h, state, load, reload } from '../dom.js';
import { api, fmtClock, fmtNum, fmtWhen } from '../api.js';
import { attempt, cellColors, ErrorNote, errorOf, GIcon, GridHead, isPhone, Msg, PageHead, Seg, selectAll, Sheet, ShowAll, stateMark, statusText, trimGrid, Warn } from '../ui.js';

export function Stock({ meta, me }) {
  const [view, setView] = state('stock.view', 'summary');
  const [typeId] = state('stock.type', meta.types[0].id);
  const [locId] = state('stock.loc', meta.locations[0].id);
  const summary = load('/stock/summary');
  const t = meta.types.find((x) => x.id === typeId) ?? meta.types[0];
  const head = view === 'summary'
    ? { kicker: `Stock · ${meta.locations.map((l) => l.code).join(' + ')} · as of ${summary.data ? fmtClock(summary.data.asOf) : ''}`, title: 'On hand' }
    : { kicker: 'Stock · grid', title: `${t.plural} · ${meta.locations.find((l) => l.id === locId)?.code}` };
  return [
    PageHead(head),
    // The switcher sits in the same band under the title on every page (Receive, Stock, Trends, Settings).
    h('div', { class: 'p-seg' },
      Seg({ label: 'Stock view', value: view, onChange: setView, options: [{ value: 'summary', label: 'Summary' }, { value: 'grid', label: 'Grid' }] })),
    h('div', { class: 'p-body' },
      ErrorNote(summary.error),
      view === 'summary' ? summary.data && SummaryView(summary.data, meta) : GridView({ meta, me })),
  ];
}

function SummaryView(s, meta) {
  const unreg = s.unregistered.reduce((a, u) => a + u.sinceLastCheck, 0);
  const locs = meta.locations.map((l) => l.code);
  // One row per garment type: name and totals on the left, each location's stock side by side on the right.
  const cols = `minmax(0, 1fr) repeat(${locs.length}, minmax(64px, 170px))`;
  const big = { fontSize: 'clamp(30px, 8vw, 50px)', lineHeight: 1, fontWeight: 600, letterSpacing: '-.02em', textAlign: 'right' };
  const muted = { fontSize: 13, color: 'var(--color-neutral-700)' };
  const locLabel = { textAlign: 'right', fontSize: 18, fontWeight: 600, letterSpacing: '.06em' };
  const right = { textAlign: 'right' };
  const phone = document.documentElement.dataset.device === 'phone';
  const nameBlock = (t) => h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 } },
    GIcon({ name: t.icon, size: 34, color: 'var(--color-accent-700)' }),
    h('div', { style: { minWidth: 0 } },
      h('div', { style: { fontSize: 20, fontWeight: 600 } }, t.plural, h('span', { style: { ...muted, fontWeight: 400, marginLeft: 6 } }, `in ${t.unit}`))));
  // Today at one location, under its number: ↑ delivered in (stock goes up), ↓ issued out (stock goes down).
  const today = (t, l, align) => {
    const f = t.todayByLocation?.[l] ?? { in: 0, out: 0 };
    return h('div', { class: 'num', style: { fontSize: 13.5, marginTop: 4, textAlign: align, whiteSpace: 'nowrap' }, 'aria-label': `today at ${l}: ${f.in} in, ${f.out} out` },
      h('span', { style: { color: 'var(--color-accent-700)', fontWeight: 600 } }, `↑ ${fmtNum(f.in)}`), h('span', { style: muted }, ' in · '),
      h('span', { style: { color: 'var(--color-accent-2-700)', fontWeight: 600 } }, `↓ ${fmtNum(f.out)}`), h('span', { style: muted }, ' out'));
  };
  // Phone: the name on its own line, the locations side by side under it.
  const phoneView = h('div', { style: { display: 'flex', flexDirection: 'column', gap: 22 } },
    s.totals.map((t) => h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      nameBlock(t),
      h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${locs.length}, minmax(0, 1fr))`, gap: 12, paddingLeft: 46 } },
        locs.map((l) => h('div', null,
          h('div', { class: 'kicker', style: { ...locLabel, textAlign: 'left' } }, l),
          h('div', { class: 'num', style: { fontSize: 40, lineHeight: 1.05, fontWeight: 600, letterSpacing: '-.02em' }, 'aria-label': `${t.plural} at ${l}` }, fmtNum(t.byLocation[l] ?? 0)),
          today(t, l, 'left')))))),
    h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${locs.length}, minmax(0, 1fr))`, gap: 12, paddingLeft: 46, ...muted } },
      locs.map((l) => h('div', { class: 'num' }, `Unregistered ${l}: ${fmtNum(s.unregistered.find((u) => u.location === l)?.onHand ?? 0)}`))));
  return [
    h('div', { class: 'note' }, 'On hand now; under each number, what came in and went out today so far.'),
    s.sync.stale && Warn('The issue import has not run for a while, so stock may be too high.'),
    phone ? phoneView : h('div', { style: { display: 'grid', gridTemplateColumns: cols, columnGap: 12, rowGap: 20, alignItems: 'center' } },
      h('span'), locs.map((l) => h('span', { class: 'kicker', style: locLabel }, l)),
      s.totals.map((t) => [
        nameBlock(t),
        locs.map((l) => h('div', null, h('div', { class: 'num', style: big, 'aria-label': `${t.plural} at ${l}` }, fmtNum(t.byLocation[l] ?? 0)), today(t, l, 'right'))),
      ]),
      h('div', { style: { ...muted, paddingLeft: 46 } }, 'Unregistered'),
      locs.map((l) => h('div', { class: 'num', style: { ...muted, textAlign: 'right', fontSize: 15 } }, fmtNum(s.unregistered.find((u) => u.location === l)?.onHand ?? 0)))),
    unreg > 0 && Warn(`${fmtNum(unreg)} garments issued since the last full check were not registered (${s.unregistered.map((u) => `${u.location} ${u.sinceLastCheck}`).join(', ')}). Stock per type, size and color may be too high by up to ${fmtNum(unreg)} in total.`),
    h('div', null,
      h('h4', { class: 'sec' }, 'Reorder ', h('span', { style: { fontSize: 13, fontWeight: 400, color: 'var(--color-neutral-700)' } },
        `· ${s.belowMinCount} below minimum${s.negativeCount ? `, ${s.negativeCount} negative` : ''} · most urgent first`)),
      s.reorder.length
        ? h('table', { class: 'table num' },
          // Phones: the location goes with the item, so only two number columns remain.
          h('thead', null, h('tr', null, h('th', null, phone ? 'Item · location' : 'Garment · color · size'), !phone && h('th', null, 'Location'),
            h('th', { style: right, title: 'Stock on hand now' }, 'On hand'), h('th', { style: right, title: 'Alert when stock goes below this (Stock › Grid)' }, phone ? 'Min' : 'Minimum'))),
          h('tbody', null, s.reorder.map((r) => h('tr', null,
            h('td', null, h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 8 } }, GIcon({ name: r.icon, size: 18, color: 'var(--color-neutral-700)' }),
              phone ? `${r.garment} · ${r.color} · ${r.size} · ${r.location}` : `${r.garment} · ${r.color} · ${r.size}`)),
            !phone && h('td', null, r.location),
            h('td', { style: { ...right, fontWeight: 600, color: 'var(--color-accent-2-700)' } }, r.on_hand),
            h('td', { style: right }, r.min_qty)))))
        : h('div', { class: 'note' }, 'Nothing below its minimum.')),
  ];
}

function GridView({ meta, me }) {
  const [typeId, setTypeId] = state('stock.type', meta.types[0].id);
  const [locId, setLocId] = state('stock.loc', meta.locations[0].id);
  const [sel, setSel] = state('stock.sel', null);
  const [showAll, setShowAll] = state('stock.showAll', false);
  const grid = load(`/stock/grid?garmentTypeId=${typeId}&locationId=${locId}`, 'stock.grid');
  const phone = isPhone();
  // Laptop: the first item's details show below the grid until another is chosen. Phone: a sheet opens on tap.
  const firstId = phone ? null : grid.data?.rows.flatMap((r) => r.cells).find((c) => c.stockItemId)?.stockItemId ?? null;
  const selected = sel ?? firstId;
  const detail = selected ? load(`/stock/items/${selected}`, 'stock.detail') : { data: undefined };
  const canEdit = me.role === 'lead' || me.role === 'admin';
  // Minimums are typed, not stepped, and saved only when asked: in the item sheet (one item) or in the
  // Minimums grid (many items, also of other garments and locations, in one save). Nothing is sent while typing.
  const [mode, setMode] = state('stock.mode', 'onhand'); // 'onhand' | 'min'
  const [minDraft, setMinDraft] = state('stock.minDraft', {}); // stockItemId → { text, was, label }
  const [oneMin, setOneMin] = state('stock.oneMin', null); // the sheet's field while typing
  const [saved, setSaved] = state('stock.minSaved', null);
  const minMode = canEdit && mode === 'min';
  const toMin = (text) => (text === '' ? null : Number(text));
  const minChanges = Object.entries(minDraft).map(([id, x]) => ({ id: Number(id), ...x, to: toMin(x.text) }))
    .filter((x) => x.to !== x.was && !(x.to === 0));
  const saveMins = (items, done) => attempt('stock.min', async () => {
    const r = await api('/stock/minimums', { method: 'PUT', json: { items } });
    setSaved(`${r.changed} ${r.changed === 1 ? 'minimum' : 'minimums'} saved`);
    done();
    reload('/stock/items', '/stock/grid', '/stock/summary');
  });
  const saveGrid = () => saveMins(minChanges.map((x) => ({ stockItemId: x.id, min: x.to })), () => setMinDraft({}));
  const nextMin = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cells = [...document.querySelectorAll('.min-cell')];
    cells[cells.indexOf(e.target) + 1]?.focus();
  };
  // Colors and sizes never stocked at this location are hidden (Show all brings them back).
  const g = grid.data && trimGrid(grid.data, (c) => !!c.stockItemId, showAll);
  const cols = `44px repeat(${g?.colors.length || 1}, minmax(0, 1fr))`;
  const d = detail.data;
  const low = d && (d.status === 'below_min' || d.status === 'negative');
  const swatch = (bg, mark, text) => h('span', { style: { display: 'flex', alignItems: 'center', gap: 5 } },
    h('span', { style: { width: 14, height: 14, background: bg, fontSize: 9, display: 'grid', placeItems: 'center' } }, mark), text);
  const details = d && [
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
      !phone && h('h4', { style: { margin: 0 } }, `${d.garment} · ${d.color} · ${d.size}`),
      h('span', { style: { fontSize: 14, fontWeight: 600, color: low ? 'var(--color-accent-2-700)' : 'var(--color-neutral-700)' } }, statusText(d.status))),
    h('div', { style: { display: 'flex', alignItems: 'center', gap: 12 } },
      h('div', { style: { flex: 1 } }, h('div', { class: 'num', style: { fontSize: 34, lineHeight: 1, fontWeight: 600 } }, d.on_hand), h('div', { class: 'small' }, 'on hand')),
      h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
          canEdit
            ? [h('input', { class: 'input num', inputmode: 'numeric', enterkeyhint: 'done', 'aria-label': 'Alert below (minimum)',
              value: oneMin ?? String(d.min_qty ?? ''), placeholder: 'none', onFocus: selectAll,
              onInput: (e) => setOneMin(e.target.value.replace(/\D/g, '')),
              onKeyDown: (e) => e.key === 'Enter' && oneMin !== null && e.target.nextSibling?.click(),
              style: { width: 72, minHeight: 48, textAlign: 'center', fontSize: 20, fontWeight: 600 } }),
            h('button', { type: 'button', class: 'btn btn-primary', style: { minHeight: 48 },
              disabled: oneMin === null || toMin(oneMin) === (d.min_qty ?? null) || oneMin === '0',
              onClick: () => saveMins([{ stockItemId: d.id, min: toMin(oneMin) }], () => setOneMin(null)) }, 'Save')]
            : h('span', { class: 'num', style: { fontSize: 20, fontWeight: 600 } }, d.min_qty ?? '—')),
        h('div', { class: 'small' }, 'Alert below'))),
    h('div', { class: 'note' }, `${d.location} · Issued today ${d.issuedToday}`, d.lastDelivery && ` · Last delivery +${d.lastDelivery.qty} on ${fmtWhen(d.lastDelivery.at)}`),
  ];
  return [
    canEdit && Seg({ label: 'Grid shows', value: mode, onChange: (m) => { setMode(m); setSel(null); setSaved(null); },
      optStyle: { minHeight: 36, fontSize: 13.5 }, options: [{ value: 'onhand', label: 'On hand' }, { value: 'min', label: 'Minimums' }] }),
    saved && Msg({ tag: 'Saved', text: saved }),
    h('div', { style: { display: 'flex', gap: 8 } },
      Seg({ label: 'Garment', style: { flex: 1 }, optStyle: { padding: '7px 2px', gap: 4, fontSize: 13.5 }, value: typeId, onChange: (v) => { setTypeId(v); setSel(null); },
        options: meta.types.map((t) => ({ value: t.id, label: t.plural, icon: t.icon })) }),
      Seg({ label: 'Location', optStyle: { flex: 'none', padding: '7px 8px' }, value: locId, onChange: (v) => { setLocId(v); setSel(null); },
        options: meta.locations.map((l) => ({ value: l.id, label: l.code })) })),
    ErrorNote(grid.error ?? errorOf('stock.min')),
    g && h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 }, role: 'grid', 'aria-label': 'Stock by size and color' },
      g.colors.length ? GridHead(g.colors, cols) : h('div', { class: 'note' }, 'Nothing stocked here yet.'),
      g.rows.map((r) => h('div', { style: { display: 'grid', gridTemplateColumns: cols, gap: 4, alignItems: 'stretch' } },
        h('span', { class: 'grid-size' }, r.size),
        r.cells.map((c) => {
          if (minMode) {
            if (!c.stockItemId) return h('span', { class: 'cell', style: { display: 'grid', placeItems: 'center', color: 'var(--color-neutral-500)' } }, '—');
            const x = minDraft[c.stockItemId];
            const text = x ? x.text : String(c.min ?? '');
            const differs = x && toMin(x.text) !== x.was;
            const color = meta.colors.find((k) => k.id === c.colorId)?.name ?? '';
            return h('input', {
              class: 'input num min-cell', inputmode: 'numeric', enterkeyhint: 'next', value: text, placeholder: '·',
              'aria-label': `${r.size} ${color}: minimum (${c.onHand} on hand)`, onFocus: selectAll, onKeyDown: nextMin,
              onInput: (e) => setMinDraft({ ...minDraft, [c.stockItemId]: { text: e.target.value.replace(/\D/g, ''), was: c.min ?? null,
                label: `${meta.types.find((t) => t.id === typeId)?.plural ?? ''} · ${color} · ${r.size} · ${meta.locations.find((l) => l.id === locId)?.code ?? ''}` } }),
              style: { minHeight: 48, textAlign: 'center', fontWeight: 600, fontSize: 18, padding: '6px 2px',
                background: differs ? 'var(--color-accent-2-100)' : null, borderColor: differs ? 'var(--color-accent-2-700)' : null },
            });
          }
          const { bg, fg } = cellColors(c.status);
          const mark = c.stockItemId ? stateMark(c.status) : '';
          return h('button', {
            class: 'cell', disabled: !c.stockItemId, onClick: () => { setSel(c.stockItemId); setOneMin(null); setSaved(null); },
            'aria-label': `${r.size}: ${c.stockItemId ? `${c.onHand} on hand, ${statusText(c.status)}` : 'not stocked'}`,
            style: { background: bg, color: fg, outline: c.stockItemId && c.stockItemId === selected ? '2px solid var(--color-text)' : 'none' },
          }, c.stockItemId ? [c.onHand, mark && h('span', { class: 'cell-mark', 'aria-hidden': 'true' }, mark)] : '—');
        }))),
      !minMode && h('div', { style: { display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13, color: 'var(--color-neutral-700)', marginTop: 4 } },
        swatch('var(--color-accent-2-200)', '▼', 'Below min'), swatch('var(--color-neutral-200)', '▽', 'Close to min'), swatch('var(--color-accent-100)', '', 'Plenty')),
      ShowAll(g.hidden, showAll, setShowAll),
      minMode
        ? h('div', { class: 'note' }, 'Each box is the minimum ("alert below") for that size and color. Type the new number; Enter moves to the next box. Clear a box to remove its minimum. You can switch garment or location before saving. Nothing is saved until you tap Save.')
        : phone && h('div', { class: 'note' }, canEdit ? 'Tap a number for its details and minimum. To set many minimums at once, switch to Minimums.' : 'Tap a number for its details.')),
    minMode && minChanges.length > 0 && h('div', { style: { display: 'flex', flexDirection: 'column' } },
      h('h6', { style: { margin: '0 0 4px', color: 'var(--color-neutral-700)' } }, `To change · ${minChanges.length}`),
      minChanges.map((x) => h('div', { style: { display: 'grid', gridTemplateColumns: '1fr auto 44px', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 14 } },
        h('div', { style: { fontWeight: 600 } }, x.label),
        h('div', { class: 'num' }, `${x.was ?? 'none'} → `, h('b', null, x.to ?? 'none')),
        h('button', { type: 'button', class: 'btn btn-ghost btn-icon', 'aria-label': 'Remove', style: { minWidth: 44, minHeight: 44 },
          onClick: () => { const m = { ...minDraft }; delete m[x.id]; setMinDraft(m); } }, '×')))),
    minMode && h('div', { class: 'save-bar' },
      h('div', { class: 'small' }, minChanges.length ? `${minChanges.length} to save` : 'No changes yet'),
      h('button', { type: 'button', class: 'btn btn-primary', disabled: !minChanges.length, onClick: saveGrid, style: { minHeight: 48, fontSize: 15, padding: '0 20px' } },
        minChanges.length ? `Save ${minChanges.length} ${minChanges.length === 1 ? 'minimum' : 'minimums'}` : 'Save minimums')),
    !minMode && d && (phone
      ? Sheet({ title: `${d.garment} · ${d.color} · ${d.size}`, onClose: () => { setSel(null); setOneMin(null); }, children: details })
      : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } }, details)),
  ];
}
