import { h, state, flash, load, reload } from '../dom.js';
import { api, apiUpload, authHeaders, DEMO, DEV_USERS, demoFetch, fmtNum, fmtWhen, unlockAdmin } from '../api.js';
import { ph } from '../icons.js';
import { attempt, ConfirmButton, Dropdown, ErrorNote, errorOf, GIcon, GridHead, Help, HelpAs, Msg, PageHead, selectAll, Seg, Warn } from '../ui.js';

// Who can use each section; a section is hidden from everyone else (the server checks the same rules).
const VIEWS = [
  { value: 'values', label: 'Sizes & colors', kicker: 'Settings', title: 'Sizes and colors', roles: ['floor', 'lead', 'admin'] },
  { value: 'correct', label: 'Correct stock', kicker: 'Settings · stock correction', title: 'Correct a count', roles: ['floor', 'lead', 'admin'] },
  { value: 'count', label: 'Full count', kicker: 'Settings · full count', title: 'Count everything', roles: ['admin'] }, // only admins (2026-12-02): it resets Unregistered
  { value: 'oracle', label: 'Oracle values', kicker: 'Settings · issue import', title: 'Oracle values', roles: ['admin'] },
  { value: 'quality', label: 'Data quality', kicker: 'Settings · data quality', title: 'Unregistered garments', roles: ['lead', 'admin'] },
  { value: 'import', label: 'Import', kicker: 'Settings · issue import', title: 'Import status', roles: ['admin'] },
  { value: 'options', label: 'Options', kicker: 'Settings · options', title: 'Site options', roles: ['admin'] },
  { value: 'device', label: 'This device', kicker: 'Settings · this device', title: 'View and user', roles: null },
];
const right = { textAlign: 'right' };

/** p: { meta, me, device, onSwitchView, user, onChooseUser } */
export function Settings(p) {
  const allowed = VIEWS.filter((x) => !x.roles || x.roles.includes(p.me.role));
  const [chosen, setView] = state('settings.view', 'values');
  const v = allowed.find((x) => x.value === chosen) ?? allowed[0];
  const view = v.value;
  const lead = p.me.role === 'lead' || p.me.role === 'admin';
  const opts = allowed.map((x) => ({ value: x.value, label: x.label }));
  return [
    PageHead({ kicker: v.kicker, title: v.title }),
    h('div', { class: 'p-seg' },
      allowed.length === 1 ? null : p.device === 'laptop'
        ? Seg({ label: 'Settings section', value: view, onChange: setView, optStyle: { padding: '7px 4px' }, options: opts })
        : Dropdown({ label: 'Section', value: view, onChange: setView, options: opts })),
    h('div', { class: 'p-body', style: view === 'values' ? { gap: 'var(--space-6)' } : undefined },
      view === 'values' && Values(p.meta, true), // only shown to roles that may change it
      view === 'correct' && CorrectStock(p.meta, true),
      view === 'count' && FullCount(p.meta, true, p.me.role === 'admin'),
      view === 'oracle' && OracleValues(p.meta, p.me.role === 'admin'),
      view === 'quality' && DataQuality(p.meta, lead),
      view === 'import' && ImportStatus(p.me.role === 'admin'),
      view === 'options' && Options(p.meta),
      view === 'device' && ThisDevice(p)),
  ];
}

function Values(meta, canEdit) {
  const [text, setText] = state('values.text', { size: '', color: '' });
  const act = (fn) => attempt('values', async () => {
    await fn();
    reload('/meta', '/stock', '/trends');
  });
  const block = (kind, title, items, placeholder) => h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    h('h4', { style: { margin: 0 } }, title),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
      items.map((it) => h('span', { class: it.active ? 'chip' : 'chip off' },
        it.label,
        h('button', {
          class: 'btn btn-ghost', disabled: !canEdit, 'aria-label': it.active ? `Hide ${it.label}` : `Restore ${it.label}`, title: it.active ? 'Hide' : 'Restore',
          onClick: () => act(() => api(`/${kind}s/${it.id}/${it.active ? 'hide' : 'restore'}`, { method: 'POST' })),
          style: { minWidth: 36, minHeight: 40, padding: 0, color: 'var(--color-neutral-700)', fontSize: 16 },
        }, it.active ? '×' : '↺')))),
    h('div', { style: { display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 } },
      h('input', { class: 'input', placeholder, value: text[kind], onInput: (e) => setText({ ...text, [kind]: e.target.value }), style: { minHeight: 44 } }),
      h('button', {
        class: 'btn btn-secondary', disabled: !canEdit || !text[kind].trim(), style: { minHeight: 44 },
        onClick: () => act(async () => { await api(`/${kind}s`, { method: 'POST', json: { value: text[kind] } }); setText({ ...text, [kind]: '' }); }),
      }, `Add ${kind}`)));
  return [
    ErrorNote(errorOf('values')),
    block('size', 'Sizes', meta.sizes.map((s) => ({ id: s.id, label: s.code, active: s.active })), 'New size, e.g. 5XLG'),
    block('color', 'Colors', meta.colors.map((c) => ({ id: c.id, label: c.name, active: c.active })), 'New color, e.g. Grey'),
    h('div', { class: 'note' }, 'New sizes and colors show up straight away in Receive, Stock and stock correction. Removing one only hides it from those screens — its stock records are kept.'),
  ];
}

const REASONS = [
  { value: 'spot_check', label: 'Spot check' }, { value: 'damaged', label: 'Damaged' }, { value: 'found', label: 'Found' },
  { value: 'miscount_at_delivery', label: 'Miscount at delivery' }, { value: 'other', label: 'Other' },
];
const ICON_BY_GARMENT = { Gown: 'gown', Hood: 'hood', Boots: 'boot' };

/** Stock correction as a size × color grid (ADJ-02..04): each box shows GI's number in grey; type what is on the
 *  shelf where it differs. Several items, also of other garments or locations, are saved together with one reason. */
function CorrectStock(meta, canEdit) {
  const [typeId, setTypeId] = state('correct.type', meta.types[0].id);
  const [locId, setLocId] = state('correct.loc', meta.locations[0].id);
  const [counts, setCounts] = state('correct.counts', {}); // "loc|type|color|size" → counted (text)
  const [reason, setReason] = state('correct.reason', 'spot_check');
  const [note, setNote] = state('correct.note', '');
  const log = load('/corrections');
  const [more, setMore] = state('correct.more', false);
  const [saved, setSaved] = flash('correct.saved');
  const gridPath = (t, l) => `/stock/grid?garmentTypeId=${t}&locationId=${l}`;
  const grid = load(gridPath(typeId, locId), 'correct.grid');
  const keyOf = (l, t, c, z) => `${l}|${t}|${c}|${z}`;
  const typeName = (t) => meta.types.find((x) => x.id === t)?.name ?? '';
  const locName = (l) => meta.locations.find((x) => x.id === l)?.code ?? '';
  // What GI has for a key (from that garment and location's grid, loaded when it was shown).
  const systemOf = (l, t, c, z) => load(gridPath(t, l)).data?.rows.find((r) => r.sizeId === z)?.cells.find((x) => x.colorId === c)?.onHand ?? 0;
  const changes = Object.entries(counts).filter(([, v]) => v !== '').map(([k, v]) => {
    const [l, t, c, z] = k.split('|').map(Number);
    return { k, l, t, c, z, counted: Number(v), system: systemOf(l, t, c, z) };
  }).filter((x) => x.counted !== x.system);
  const next = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cells = [...document.querySelectorAll('.correct-cell')];
    cells[cells.indexOf(e.target) + 1]?.focus();
  };
  const save = () => attempt('correct', async () => {
    const byLoc = new Map();
    for (const x of changes) byLoc.set(x.l, [...(byLoc.get(x.l) ?? []), { garmentTypeId: x.t, colorId: x.c, sizeId: x.z, qty: x.counted }]);
    let n = 0;
    for (const [l, items] of byLoc) {
      const r = await api('/corrections', { method: 'POST', json: { reason, note: note || undefined, locationId: l, items } });
      n += r.changed.length;
    }
    setSaved(`${n} ${n === 1 ? 'item' : 'items'} corrected`);
    setCounts({});
    setNote('');
    reload('/stock', '/corrections', '/trends');
  });
  const g = grid.data;
  const cols = `52px repeat(${g?.colors.length || 1}, minmax(0, 1fr))`;
  const sizeCode = (z) => meta.sizes.find((x) => x.id === z)?.code ?? '';
  const colorName = (c) => meta.colors.find((x) => x.id === c)?.name ?? '';
  return [
    Warn('Only for when the system count is wrong. To fix a delivery, use Receive › History instead. Every correction is logged.'),
    saved && Msg({ tag: 'Saved', text: saved }),
    ErrorNote(grid.error ?? errorOf('correct')),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 }, role: 'grid', 'aria-label': 'Counted on the shelf' },
      // Pinned while the grid scrolls under it.
      h('div', { class: 'sticky-head' },
        h('div', { style: { display: 'flex', gap: 8 } },
          Seg({ label: 'Correct garment', style: { flex: 1 }, optStyle: { padding: '7px 2px', gap: 4, fontSize: 13.5 }, value: typeId, onChange: setTypeId,
            options: meta.types.map((t) => ({ value: t.id, label: t.plural, icon: t.icon })) }),
          Seg({ label: 'Correct location', optStyle: { flex: 'none', padding: '7px 8px' }, value: locId, onChange: setLocId,
            options: meta.locations.map((l) => ({ value: l.id, label: l.code })) })),
        g && GridHead(g.colors, cols)),
      g && g.rows.map((r) => h('div', { style: { display: 'grid', gridTemplateColumns: cols, gap: 4 } },
        h('span', { class: 'grid-size' }, r.size),
        r.cells.map((c) => {
          const k = keyOf(locId, typeId, c.colorId, r.sizeId);
          const v = counts[k] ?? '';
          const differs = v !== '' && Number(v) !== c.onHand;
          return h('input', {
            class: 'input num grid-input correct-cell', inputmode: 'numeric', enterkeyhint: 'next', value: v, placeholder: c.stockItemId ? String(c.onHand) : '·',
            'aria-label': `${r.size} ${colorName(c.colorId)}: GI has ${c.onHand}; counted on the shelf`,
            onFocus: selectAll, onKeyDown: next, onInput: (e) => setCounts({ ...counts, [k]: e.target.value.replace(/\D/g, '') }),
            style: {
              background: differs ? 'var(--color-accent-2-100)' : null, borderColor: differs ? 'var(--color-accent-2-700)' : null },
          });
        })))),
    h('div', { class: 'note' }, 'Grey numbers are what GI has. Type what is on the shelf only where it differs; Enter moves to the next box. You can switch garment or location and correct those too before saving.'),
    changes.length > 0 && h('div', { style: { display: 'flex', flexDirection: 'column' } },
      h('h6', { style: { margin: '0 0 4px', color: 'var(--color-neutral-700)' } }, `To correct · ${changes.length}`),
      changes.map((x) => h('div', { style: { display: 'grid', gridTemplateColumns: '1fr auto 44px', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 14 } },
        h('div', { style: { fontWeight: 600 } }, `${typeName(x.t)} · ${colorName(x.c)} · ${sizeCode(x.z)} · ${locName(x.l)}`),
        h('div', { class: 'num', style: right }, `${x.system} → `, h('b', null, x.counted),
          h('span', { style: { color: 'var(--color-accent-2-700)', marginLeft: 6 } }, `${x.counted > x.system ? '+' : '−'}${Math.abs(x.counted - x.system)}`)),
        h('button', { type: 'button', class: 'btn btn-ghost btn-icon', 'aria-label': 'Remove', style: { minWidth: 44, minHeight: 44 },
          onClick: () => { const c2 = { ...counts }; delete c2[x.k]; setCounts(c2); } }, '×')))),
    Dropdown({ label: 'Reason', value: reason, onChange: setReason, options: REASONS }),
    reason === 'other' && h('input', { class: 'input', 'aria-label': 'Note', placeholder: 'Why the count was wrong', value: note, onInput: (e) => setNote(e.target.value), style: { minHeight: 44 } }),
    ConfirmButton({
      id: 'correct.save', style: { minHeight: 48, fontSize: 15 }, disabled: !canEdit || !changes.length || (reason === 'other' && !note),
      label: changes.length ? `Save ${changes.length} ${changes.length === 1 ? 'correction' : 'corrections'}` : 'Save corrections',
      question: `Save ${changes.length} ${changes.length === 1 ? 'correction' : 'corrections'}?`,
      detail: `Stock is set to what you counted (reason: ${REASONS.find((x) => x.value === reason)?.label}). Every correction is logged.`,
      confirmLabel: 'Save', onConfirm: save,
    }),
    h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 8 } },
      h('h6', { style: { margin: '0 0 4px', color: 'var(--color-neutral-700)' } }, 'Recent corrections'),
      log.data && !log.data.length && h('div', { class: 'note' }, 'No corrections yet.'),
      (log.data ?? []).slice(0, more ? 20 : 5).map((l) => h('div', { style: { display: 'grid', gridTemplateColumns: '28px 1fr auto', gap: 8, alignItems: 'center', padding: '6px 0', fontSize: 14 } },
        GIcon({ name: l.is_system ? null : ICON_BY_GARMENT[l.garment], size: 22, color: 'var(--color-accent-700)' }),
        h('div', null,
          h('div', { style: { fontWeight: 600 } }, l.is_system ? `Unregistered · ${l.location}` : `${l.garment} · ${l.color} · ${l.size} · ${l.location}`),
          h('div', { style: { fontSize: 13, color: 'var(--color-neutral-700)' } }, `${REASONS.find((r) => r.value === l.reason)?.label ?? 'Starting count'} · ${fmtWhen(l.at)} · ${l.user_name}`)),
        h('div', { class: 'num', style: right }, `${l.system_qty} → `, h('b', null, l.counted)))),
      (log.data?.length ?? 0) > 5 && h('button', { type: 'button', class: 'btn btn-ghost', onClick: () => setMore(!more), style: { minHeight: 44, alignSelf: 'flex-start', padding: '0 4px' } },
        more ? 'Show fewer' : 'Show more')),
  ];
}

// Site time is Phoenix (UTC−7 all year, no daylight saving), so a local time converts with a fixed offset.
const phoenixToIso = (local) => new Date(`${local}:00-07:00`).toISOString();
const nowPhoenixLocal = () => new Date(Date.now() - 7 * 3600_000).toISOString().slice(0, 16);

/** Starting count (ADJ-05) or a full spot check that also clears the unregistered count (DQ-06). */
function FullCount(meta, canEdit, isAdmin) {
  const starts = load('/starting-counts');
  const [locId, setLocId] = state('count.loc', meta.locations[0].id);
  const [typeId, setTypeId] = state('count.type', meta.types[0].id);
  const [asOf, setAsOf] = state('count.asOf', nowPhoenixLocal);
  const [counts, setCounts] = state('count.counts', {});
  const [saved, setSaved] = flash('count.saved');
  const colors = meta.colors.filter((c) => c.active);
  const sizes = meta.sizes.filter((s) => s.active);
  const started = starts.data?.find((s) => s.locationId === locId)?.asOf;
  const entries = Object.entries(counts).filter(([, v]) => v !== '');
  const cols = `44px repeat(${colors.length}, minmax(0, 1fr))`;
  const save = () => attempt('count', async () => {
    const items = entries.map(([k, v]) => {
      const [t, c, s] = k.split('|').map(Number);
      return { garmentTypeId: t, colorId: c, sizeId: s, qty: Number(v) };
    });
    if (!started) {
      const r = await api('/starting-counts', { method: 'POST', json: { locationId: locId, asOf: phoenixToIso(asOf), counts: items } });
      setSaved(`Starting count · ${r.issuesApplied} issues since then applied`);
    } else {
      await api('/corrections', { method: 'POST', json: { reason: 'spot_check', locationId: locId, items, clearUnregistered: true } });
      setSaved('Full spot check · unregistered count reset to 0');
    }
    setCounts({});
    reload('/starting-counts', '/stock', '/corrections', '/trends');
  });
  // Admin, for test sites: undo this location's full count, so a new starting count can be entered.
  const locCode = meta.locations.find((l) => l.id === locId)?.code;
  const reset = () => attempt('count', async () => {
    const r = await api(`/starting-counts/${locId}`, { method: 'DELETE' });
    setSaved(`${locCode}: starting count reset · ${r.issuesWaiting} issues wait for a new starting count`);
    setCounts({});
    reload('/starting-counts', '/stock', '/corrections', '/trends');
  });
  return [
    h('div', { style: { display: 'flex', gap: 8 } },
      Seg({ label: 'Garment', style: { flex: 1 }, optStyle: { padding: '7px 2px', gap: 4, fontSize: 13.5 }, value: typeId, onChange: setTypeId, options: meta.types.map((t) => ({ value: t.id, label: t.plural, icon: t.icon })) }),
      Seg({ label: 'Location', optStyle: { flex: 'none', padding: '7px 8px' }, value: locId, onChange: setLocId, options: meta.locations.map((l) => ({ value: l.id, label: l.code })) })),
    started
      ? h('div', { class: 'note' }, `Starting count done ${fmtWhen(started)}. Use this for a `, h('b', null, 'full spot check'),
        ': enter what is on the shelf for every garment type, then save — the unregistered count for this location goes back to 0. Empty cells keep their current number.')
      : [
        Warn('No starting count yet for this location. Count everything, then enter the counts with the time counting ', h('b', null, 'finished'), '. Issues scanned after that time reduce stock; empty cells count as 0.'),
        h('div', { class: 'field', style: { maxWidth: 280 } },
          h('label', { for: 'asof' }, 'Counting finished at (Phoenix time)'),
          h('input', { id: 'asof', class: 'input', type: 'datetime-local', value: asOf, onInput: (e) => setAsOf(e.target.value), style: { minHeight: 44 } })),
      ],
    saved && Msg({ tag: 'Saved', text: saved }),
    ErrorNote(errorOf('count')),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
      GridHead(colors, cols),
      sizes.map((s) => h('div', { style: { display: 'grid', gridTemplateColumns: cols, gap: 4 } },
        h('span', { class: 'grid-size' }, s.code),
        colors.map((c) => {
          const k = `${typeId}|${c.id}|${s.id}`;
          return h('input', { class: 'input num grid-input', inputmode: 'numeric', 'aria-label': `${s.code} ${c.name}`, value: counts[k] ?? '',
            onFocus: selectAll, onInput: (e) => setCounts({ ...counts, [k]: e.target.value.replace(/\D/g, '') }) });
        })))),
    h('div', { style: { display: 'flex', alignItems: 'center', gap: 12 } },
      h('div', { style: { flex: 1, fontSize: 13, color: 'var(--color-neutral-700)' } }, `${entries.length} items entered`),
      ConfirmButton({
        id: 'count.save', style: { minHeight: 48, fontSize: 15, padding: '0 22px' }, disabled: !canEdit || (!!started && !entries.length),
        label: started ? 'Save spot check' : 'Save starting count',
        question: started ? 'Save the full spot check?' : 'Save the starting count?',
        detail: started ? `The ${entries.length} ${entries.length === 1 ? 'item' : 'items'} entered set stock to what you counted; the unregistered count for this location goes back to 0.`
          : `Stock for this location starts from these counts (empty boxes count as 0). This can only be done once per location.`,
        confirmLabel: started ? 'Save spot check' : 'Save starting count', onConfirm: save,
      })),
    isAdmin && started && h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
      ConfirmButton({ id: `count.reset.${locId}`, cls: 'btn btn-ghost', style: { minHeight: 44, color: 'var(--color-accent-2-700)', fontSize: 13.5 },
        label: `Reset ${locCode} starting count (admin)`, question: `Reset the starting count for ${locCode}?`,
        detail: `For test sites. ${locCode}'s starting count, spot checks and stock corrections are removed, and its issues wait for a new starting count. Deliveries and the other location are not touched. Then enter a new starting count here.`,
        confirmLabel: 'Reset starting count', onConfirm: reset })),
  ];
}

function OracleValues(meta, canEdit) {
  const { data, error } = load('/oracle-values');
  const [rowMsg, setRowMsg] = flash('oracle.row'); // shown under the value that was changed
  const options = (col) => {
    const list = col === 'SUIT_TYPE' ? meta.types.map((t) => ({ value: String(t.id), label: t.name }))
      : col === 'SUIT_COLOR' ? meta.colors.map((c) => ({ value: String(c.id), label: c.name }))
        : col === 'SUIT_SIZE' ? meta.sizes.map((s) => ({ value: String(s.id), label: s.code }))
          : meta.locations.map((l) => ({ value: String(l.id), label: l.code }));
    return [{ value: '', label: 'Not mapped' }, ...list, { value: 'ignore', label: 'Ignore' }];
  };
  const change = async (v, choice) => {
    if (!choice) {
      // Mappings are never removed (issues already counted keep their mapping); say so instead of doing nothing.
      if (v.mapped) setRowMsg({ id: v.id, error: 'A mapped value cannot be set back to "Not mapped". Choose another GI value, or Ignore.' });
      return;
    }
    try {
      const r = await api(`/oracle-values/${v.id}`, { method: 'PUT', json: choice === 'ignore' ? { ignore: true } : { targetId: Number(choice) } });
      const st = r.byStatus ?? {};
      const parts = [`${v.oracle_column} ${v.oracle_value} mapped`];
      if (r.reclassified) {
        const how = [st.applied && `${fmtNum(st.applied)} applied to stock`, st.before_start && `${fmtNum(st.before_start)} before the starting count`,
          st.ignored && `${fmtNum(st.ignored)} ignored`].filter(Boolean).join(', ');
        parts.push(`${fmtNum(r.reclassified)} held rows released${how ? ` (${how})` : ''}`);
      }
      if (r.stillHeld) parts.push(`${fmtNum(r.stillHeld)} rows with this value still wait for their other values to be mapped`);
      else if (!r.reclassified) parts.push('no rows were waiting for it');
      setRowMsg({ id: v.id, text: parts.join(' · ') });
      reload('/oracle-values', '/stock', '/trends', '/data-quality');
    } catch (e) {
      setRowMsg({ id: v.id, error: e.message });
    }
  };
  return [
    Help('How each value in the Oracle issue table translates to GI. New values appear first. An issue row is held until all four of its values (type, color, size, level) are mapped; it then counts against stock from the location\'s starting count on.'),
    ErrorNote(error),
    h('div', { style: { display: 'flex', flexDirection: 'column' } },
      (data ?? []).flatMap((v) => [h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 10, alignItems: 'center', padding: '6px 0' } },
        h('div', null,
          h('div', { style: { fontWeight: 600, fontSize: 15 } }, `${v.oracle_value} `, !v.mapped && h('span', { class: 'tag tag-accent-2' }, 'New')),
          h('div', { style: { fontSize: 13, color: 'var(--color-neutral-700)' } }, `${v.oracle_column} · ${fmtNum(v.row_count)} rows${v.heldRows ? ` · ${v.heldRows} held` : ''}`)),
        canEdit
          ? Dropdown({ id: v.id, label: 'GI value', value: v.is_ignored ? 'ignore' : v.gi_id === null ? '' : String(v.gi_id), onChange: (c) => change(v, c), options: options(v.oracle_column) })
          : h('span', null, v.is_ignored ? 'Ignore' : options(v.oracle_column).find((o) => o.value === String(v.gi_id))?.label ?? 'Not mapped')),
        rowMsg && rowMsg.id === v.id && h('div', { role: 'status', style: { padding: '0 0 8px' } }, rowMsg.error ? Warn(rowMsg.error) : Msg({ tag: 'Saved', text: rowMsg.text }))])),
  ];
}

function DataQuality(meta, canEdit) {
  const { data, error } = load('/data-quality?days=30');
  const [find, setFind] = state('quality.find', '');
  // The result is shown right under the row that was clicked (the top of the page may be scrolled away).
  const [rowMsg, setRowMsg] = flash('quality.row');
  const toggle = async (b) => {
    try {
      const r = await api('/data-quality/excluded', { method: 'PUT', json: { barcode: b.barcode, excluded: !b.excluded } });
      setRowMsg({ barcode: b.barcode, text: `${r.excluded ? 'Left out' : 'Counted again'} · ${fmtNum(r.changed)} issues ${r.excluded ? 'no longer count' : 'count again'} in Trends and Stock` });
      reload('/data-quality', '/stock', '/trends');
    } catch (e) {
      setRowMsg({ barcode: b.barcode, error: e.message });
    }
  };
  // The page gets the most issued barcodes; any other one is found on the server (the demo searches the ones it has).
  const top = data?.unregisteredBarcodes ?? [];
  const total = data?.unregisteredTotal ?? top.length;
  const leftOut = data?.unregisteredExcluded ?? top.filter((b) => b.excluded).length;
  const term = find.trim();
  const found = term && !DEMO ? load(`/data-quality/unregistered?find=${encodeURIComponent(term)}&limit=50`, 'quality.found') : null;
  const shown = term
    ? (DEMO ? top.filter((b) => b.barcode.toLowerCase().includes(term.toLowerCase())) : found?.data ?? []).slice(0, 50)
    : top.slice(0, 50);
  const m = new Map();
  for (const r of data?.perDay ?? []) {
    const x = m.get(r.day) ?? { incomplete: 0, total: 0 };
    m.set(r.day, { incomplete: x.incomplete + Number(r.incomplete), total: x.total + Number(r.total) });
  }
  const days = [...m].slice(-14).reverse();
  const download = async (path, name) => {
    const res = DEMO ? await demoFetch(path) : await fetch(`api${path}`, { headers: authHeaders() });
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
  };
  const conflictTotal = data?.conflictingTotal ?? 0;
  return [
    Help('Garments whose barcode is not in the barcode master come through as GOWN / OTHER / OTHER. They never count per garment type, size or color, but they count as issued. A barcode that is only dirty data can be left out of the issued numbers below (Leave out); its issues then no longer count anywhere, now and in future imports, until you count it again.'),
    ErrorNote(error),
    h('table', { class: 'table num' },
      h('thead', null, h('tr', null, h('th', null, 'Day'), h('th', { style: right }, 'Unregistered'), h('th', { style: right }, 'All issues'), h('th', { style: right }, '%'))),
      h('tbody', null, days.map(([d, v]) => h('tr', null, h('td', null, d), h('td', { style: right }, v.incomplete), h('td', { style: right }, fmtNum(v.total)),
        h('td', { style: right }, v.total ? ((v.incomplete / v.total) * 100).toFixed(1) : '0'))))),
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 } },
      h('h4', { style: { margin: 0 } }, 'Unregistered barcodes ', h('span', { style: { fontSize: 13, fontWeight: 400, color: 'var(--color-neutral-700)' } }, `· ${fmtNum(total)} for the vendor to register${leftOut ? ` · ${fmtNum(leftOut)} left out` : ''}`)),
      h('button', { class: 'btn btn-secondary', onClick: () => download('/data-quality/unregistered.xlsx', 'unregistered-barcodes.xlsx'), style: { minHeight: 44 } }, 'Download Excel')),
    h('input', { class: 'input', placeholder: 'Find a barcode', 'aria-label': 'Find a barcode', value: find, onInput: (e) => setFind(e.target.value), style: { minHeight: 44, maxWidth: 360 } }),
    h('table', { class: 'table num stack' },
      h('thead', null, h('tr', null, h('th', null, 'Barcode'), h('th', { style: right }, 'Times'),
        h('th', { title: 'INSERT_TIME of the latest scan, exactly as in Oracle (Phoenix time): search for this in an Oracle export' }, 'Last scan (INSERT_TIME)'),
        h('th', null, 'Where'), h('th', { style: right }, 'Issued count'))),
      // white-space: pre keeps runs of spaces in barcodes visible exactly as stored (HTML would merge them).
      h('tbody', null, shown.flatMap((b) => [h('tr', { style: b.excluded ? { color: 'var(--color-neutral-600)' } : null },
        h('td', { 'data-label': '', style: { whiteSpace: 'pre', textDecoration: b.excluded ? 'line-through' : null }, title: JSON.stringify(b.barcode) }, b.barcode), h('td', { 'data-label': 'Times', style: right }, b.times),
        h('td', { 'data-label': 'Last scan' }, b.last_insert_time ?? ''), h('td', { 'data-label': 'Where' }, b.locations),
        h('td', { 'data-label': '', style: { ...right, whiteSpace: 'nowrap' } },
          b.excluded && h('span', { class: 'tag tag-neutral', style: { marginRight: 6 } }, 'left out'),
          canEdit && h('button', { class: 'btn btn-ghost', onClick: () => toggle(b), style: { minHeight: 36, padding: '0 6px' } }, b.excluded ? 'Count again' : 'Leave out'))),
        rowMsg && rowMsg.barcode === b.barcode && h('tr', null, h('td', { 'data-label': '', colspan: 5, role: 'status' },
          rowMsg.error ? Warn(rowMsg.error) : Msg({ tag: 'Saved', text: rowMsg.text })))]))),
    term && !shown.length && (DEMO || found?.data) && h('div', { class: 'note' }, 'No unregistered barcode contains that text.'),
    total > 50 && !term && h('div', { class: 'note' }, `Showing the 50 barcodes issued most often; find a barcode to see any of the ${fmtNum(total)}.`),
    h('div', { class: 'note' }, 'Last scan is INSERT_TIME exactly as in Oracle (Phoenix time), to search for in your export. Hover a barcode to see it with its exact spaces.'),
    // One barcode is one garment, so its type, color and size should never change.
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginTop: 8 } },
      h('h4', { style: { margin: 0 } }, 'Barcodes with conflicting values ',
        h('span', { style: { fontSize: 13, fontWeight: 400, color: 'var(--color-neutral-700)' } }, `· ${fmtNum(conflictTotal)} ${conflictTotal === 1 ? 'barcode' : 'barcodes'}`)),
      h('button', { class: 'btn btn-secondary', disabled: !conflictTotal, onClick: () => download('/data-quality/conflicts.xlsx', 'barcodes-with-conflicting-values.xlsx'), style: { minHeight: 44 } }, 'Download Excel')),
    Help('The same barcode was issued with different type, color or size. The history is kept: each scan stays counted with the values it came with (decided 2026-11-30). In the Excel file, each combination is listed with how often and when it was seen. "unregistered" marks GOWN / OTHER / OTHER rows; a barcode that is unregistered first and complete later was registered in between. "same scan, not counted" marks rows with the same barcode and INSERT_TIME as another row that the barcode master has not decided yet (see Waiting for the barcode master). Repeated scans the barcode master already decided are settled and not listed here.'),
    // The list itself is only in the download (decided 2026-11-30): the history stays as it is, so there is nothing to act on here.
    h('div', { class: 'note' }, conflictTotal
      ? 'Download the Excel file to see each barcode with its values, how often and when each was seen.'
      : data ? 'None: every barcode always came with the same type, color and size.' : ''),
    WaitingForMaster(data),
    MasterTies(data, download),
  ];
}

/** Barcodes whose barcode master rows at the latest RECTIME disagree: GI uses none of them until a newer row comes. */
function MasterTies(data, download) {
  const list = data?.masterTies ?? [];
  const total = data?.masterTiesTotal ?? list.length;
  return [
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginTop: 8 } },
      h('h4', { style: { margin: 0 } }, 'Barcode master: rows that disagree ',
        h('span', { style: { fontSize: 13, fontWeight: 400, color: 'var(--color-neutral-700)' } }, `· ${fmtNum(total)} barcodes`)),
      h('button', { class: 'btn btn-secondary', disabled: !total, onClick: () => download('/data-quality/master-ties.xlsx', 'barcode-master-rows-that-disagree.xlsx'), style: { minHeight: 44 } }, 'Download Excel')),
    Help('The barcode master has two or more rows for these barcodes at the same, latest RECTIME, with a different type, color or size, so GI cannot tell which is right and does not use them: their repeated scans wait, and their empty values are not filled. Rows that are exactly the same count once. Letter case counts as a difference (White and WHITE). A newer row for the barcode settles it.'),
    list.length
      ? h('table', { class: 'table num stack' },
        h('thead', null, h('tr', null, h('th', null, 'Barcode'), h('th', null, 'RECTIME'), h('th', null, 'Type / color / size'))),
        h('tbody', null, list.map((t) => h('tr', null,
          h('td', { 'data-label': '', style: { whiteSpace: 'pre', fontWeight: 600 }, title: JSON.stringify(t.barcode) }, t.barcode),
          h('td', { 'data-label': 'RECTIME' }, t.rectime ?? 'none'),
          h('td', { 'data-label': 'Versions' }, h('div', { style: { display: 'flex', flexDirection: 'column' } }, t.versions.map((v) => h('div', { style: { whiteSpace: 'pre' } },
            [v.type, v.color, v.size].map((x) => x || '(empty)').join(' / ')))))))))
      : h('div', { class: 'note' }, data ? 'None: every barcode has one latest version.' : ''),
    total > list.length && h('div', { class: 'note' }, `Showing the ${fmtNum(list.length)} latest; Download Excel has all ${fmtNum(total)}.`),
  ];
}

const vtext = (v) => [v.type, v.color, v.size, v.level].map((x) => x || '(empty)').join(' / ');

/** Scans that do not count yet because the barcode master cannot decide them. */
function WaitingForMaster(data) {
  const list = data?.waiting ?? [];
  const total = data?.waitingTotal ?? list.length;
  return [
    h('h4', { style: { margin: '8px 0 0' } }, 'Waiting for the barcode master ',
      h('span', { style: { fontSize: 13, fontWeight: 400, color: 'var(--color-neutral-700)' } }, `· ${fmtNum(total)} scans`)),
    Help('Scans that do not count yet: the issue table had several rows for the scan with other values and none matches the barcode master, or a value was empty and the barcode master does not have it. They count as soon as the barcode master can decide (Settings › Import).'),
    h('div', { class: 'note' }, `So far the barcode master decided ${fmtNum(data?.decidedByMaster ?? 0)} repeated scans and filled ${fmtNum(data?.filledFromMaster ?? 0)} of ${fmtNum(data?.emptyValueScans ?? 0)} scans with an empty value.`),
    list.length
      ? h('table', { class: 'table num stack' },
        h('thead', null, h('tr', null, h('th', null, 'Barcode'), h('th', { title: 'Exactly as in Oracle (Phoenix time)' }, 'INSERT_TIME'), h('th', null, 'Rows in Oracle (type / color / size / level)'), h('th', null, 'Barcode master'))),
        h('tbody', null, list.map((w) => h('tr', null,
          h('td', { 'data-label': '', style: { whiteSpace: 'pre', fontWeight: 600 }, title: JSON.stringify(w.barcode) }, w.barcode),
          h('td', { 'data-label': 'INSERT_TIME' }, w.insert_time),
          h('td', { 'data-label': 'Rows in Oracle' }, w.versions.map((v) => h('div', { style: { whiteSpace: 'pre' } }, vtext(v))),
            w.problem === 'missing' && h('span', { class: 'tag tag-accent-2' }, `empty ${w.missing.join(', ')}`)),
          h('td', { 'data-label': 'Barcode master' }, w.master
            ? [`${w.master.type} / ${w.master.color} / ${w.master.size}`, h('div', { style: { fontSize: 13, color: 'var(--color-neutral-700)' } }, `${w.master.rectime ? `RECTIME ${w.master.rectime}` : 'no RECTIME'}${w.master.tied ? ' · two rows at this time, not used' : ''}`)]
            : h('span', { style: { color: 'var(--color-neutral-700)' } }, 'not in it'))))))
      : h('div', { class: 'note' }, data ? 'None: every scan could be decided.' : ''),
    total > list.length && h('div', { class: 'note' }, `Showing the ${fmtNum(list.length)} latest of ${fmtNum(total)}.`),
  ];
}

/** CSV export of the Oracle issue table, for test sites that cannot reach Oracle. Rows already in GI are skipped. */
/** A progress bar with a line of text under it; `fraction` null shows an empty bar (amount not known). */
const ProgressBar = (fraction, text) => h('div', { role: 'status', 'aria-live': 'polite', style: { display: 'flex', flexDirection: 'column', gap: 6 } },
  h('div', { style: { height: 8, borderRadius: 4, background: 'var(--color-neutral-200)', overflow: 'hidden' } },
    h('div', { style: { height: '100%', width: `${Math.round((fraction ?? 0) * 100)}%`, background: 'var(--color-accent)', transition: 'width .3s' } })),
  h('div', { class: 'num', style: { fontSize: 14, color: 'var(--color-neutral-700)' } }, text));

function CsvUpload(isAdmin) {
  const [file, setFile] = state('upload.file', null);
  const [busy, setBusy] = state('upload.busy', false);
  const [result, setResult] = state('upload.result', null);
  const [failure, setFailure] = state('upload.failure', null);
  const [progress, setProgress] = state('upload.progress', null); // { phase: 'upload' | 'import', ... }
  const send = async () => {
    setBusy(true);
    setResult(null);
    setFailure(null);
    setProgress({ phase: 'upload', fraction: 0 });
    try {
      // 1. Upload; the server checks the file and starts the import in the background.
      const started = await apiUpload('/sync/upload', file, { 'content-type': 'text/csv', 'X-File-Name': encodeURIComponent(file.name) },
        (fraction) => setProgress({ phase: 'upload', fraction }));
      // 2. Follow the import until it is done (progress is kept in the database, so any server can answer).
      let run = { status: 'running', done: 0, total: started.total };
      setProgress({ phase: 'import', done: 0, total: started.total });
      while (run.status === 'running') {
        await new Promise((r) => setTimeout(r, 700));
        run = await api(`/sync/runs/${started.runId}`);
        setProgress({ phase: 'import', done: run.done, total: run.total });
      }
      if (run.status !== 'ok') throw new Error(`The import stopped after ${fmtNum(run.done)} of ${fmtNum(run.total)} rows: ${run.error ?? 'unknown error'}. Rows imported so far are kept; upload the file again to finish.`);
      setResult(run);
      setFile(null);
      const input = document.getElementById('csvfile');
      if (input) input.value = '';
      reload('/sync', '/alerts', '/stock', '/trends', '/oracle-values', '/data-quality');
    } catch (e) {
      setFailure({ message: e.message, problems: e.data?.problems ?? [] });
    }
    setProgress(null);
    setBusy(false);
  };
  const pct = progress && (progress.phase === 'upload' ? progress.fraction : progress.total ? progress.done / progress.total : 0);
  const st = result?.byStatus ?? {};
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    h('h4', { class: 'sec', style: { margin: 0 } }, 'Upload an Oracle export'),
    HelpAs('File format', 'A CSV file of the Oracle issue table, with the column names in the first line (',
      h('code', null, 'SUIT_BARCODE, SUIT_TYPE, SUIT_COLOR, SUIT_SIZE, SUIT_LEVEL, STATE, INSERT_TIME'),
      '). INSERT_TIME is the scan time in Phoenix time; other columns (RECTIME and so on) are ignored. Empty type, color, size or level cells are allowed: they are filled from the barcode master below, and rows repeating a scan with other values are decided by it. Only rows with STATE = EMPLOYEE GOWN ISSUE are used. Rows already in GI (same barcode and INSERT_TIME) are skipped, so uploading the same or an overlapping file again is safe. Do not open and save the file in Excel: it drops the seconds from times and changes barcodes longer than 15 digits (2399600002641084 becomes 2399600002641080). To look at an export, use a text editor.'),
    isAdmin
      ? h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
        h('label', { class: 'btn btn-secondary', style: { position: 'relative', minHeight: 44, cursor: 'pointer' } },
          'Choose file',
          h('input', { id: 'csvfile', type: 'file', accept: '.csv,text/csv,text/plain', onChange: (e) => { setFile(e.target.files[0] ?? null); setResult(null); setFailure(null); },
            style: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' } })),
        h('span', { class: 'num', style: { flex: '1 1 160px', minWidth: 0, fontSize: 14, color: file ? 'var(--color-text)' : 'var(--color-neutral-700)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
          file ? `${file.name} · ${fmtNum(Math.ceil(file.size / 1024))} KB` : 'No file chosen'),
        h('button', { class: 'btn btn-primary', disabled: !file || busy, onClick: send, style: { minHeight: 44 } }, busy ? 'Importing…' : 'Upload and import'))
      : h('div', { class: 'note' }, 'Only an admin can upload files (Settings › This device to switch user while there is no SSO).'),
    progress && h('div', { role: 'status', 'aria-live': 'polite', style: { display: 'flex', flexDirection: 'column', gap: 6 } },
      h('div', { style: { height: 8, borderRadius: 4, background: 'var(--color-neutral-200)', overflow: 'hidden' } },
        h('div', { style: { height: '100%', width: `${Math.round(pct * 100)}%`, background: 'var(--color-accent)', transition: 'width .3s' } })),
      h('div', { class: 'num', style: { fontSize: 14, color: 'var(--color-neutral-700)' } },
        progress.phase === 'upload'
          ? `Uploading… ${Math.round(pct * 100)} %`
          : `Importing… ${fmtNum(progress.done)} of ${fmtNum(progress.total)} rows (${Math.round(pct * 100)} %)`)),
    result && Msg({ tag: 'Imported', text: `${result.fileRows !== undefined ? fmtNum(result.fileRows) + ' rows in the file · ' : ''}${fmtNum(result.new)} new issues (${fmtNum(st.applied ?? 0)} applied, ${fmtNum(st.held_unmapped ?? 0)} held, ${fmtNum(st.before_start ?? 0)} before the starting count, ${fmtNum(st.ignored ?? 0)} ignored) · ${fmtNum(result.alreadyImported)} already in GI${result.conflicts ? ` · ${fmtNum(result.conflicts)} rows repeated a scan with other values` : ''}${result.missing ? ` · ${fmtNum(result.missing)} scans with an empty value` : ''}${result.waiting ? ` · ${fmtNum(result.waiting)} wait for the barcode master (see Data quality)` : ''}${result.otherState ? ` · ${fmtNum(result.otherState)} other STATE` : ''}` }),
    failure && h('div', { role: 'alert' }, Warn(failure.message, failure.problems.length ? h('ul', { style: { margin: '6px 0 0', paddingLeft: 18 } }, failure.problems.map((p) => h('li', null, p))) : null)));
}

/** Barcode master: the latest type, color and size of each barcode (latest RECTIME). Decides repeated scans and fills empty values. */
function BarcodeMaster(isAdmin) {
  const { data: m } = load('/barcode-master');
  const [file, setFile] = state('master.file', null);
  const [busy, setBusy] = state('master.busy', false);
  const [progress, setProgress] = state('master.progress', null); // { phase: 'upload' | 'save' | 'read', ... }
  const [result, setResult] = state('master.result', null);
  const [failure, setFailure] = state('master.failure', null);
  // The server saves in the background; follow its run until it is done (any replica can answer).
  const follow = async (runId, phase, total) => {
    let run = { status: 'running', done: 0, total };
    setProgress({ phase, done: 0, total });
    while (run.status === 'running') {
      await new Promise((res) => setTimeout(res, 700));
      run = await api(`/sync/runs/${runId}`);
      setProgress({ phase, done: run.done, total: run.total || total });
    }
    if (run.status !== 'ok') throw new Error(`Stopped after ${fmtNum(run.done)} rows: ${run.error ?? 'unknown error'}. Rows saved so far are kept; run it again to finish.`);
    setResult(run);
    reload('/barcode-master', '/sync', '/alerts', '/stock', '/trends', '/data-quality');
  };
  const send = async () => {
    setBusy(true); setResult(null); setFailure(null); setProgress({ phase: 'upload', fraction: 0 });
    try {
      const started = await apiUpload('/barcode-master/upload', file, { 'content-type': 'text/csv', 'X-File-Name': encodeURIComponent(file.name) },
        (fraction) => setProgress({ phase: 'upload', fraction }));
      setFile(null);
      const input = document.getElementById('masterfile');
      if (input) input.value = '';
      await follow(started.runId, 'save', started.total);
    } catch (e) {
      setFailure({ message: e.message, problems: e.data?.problems ?? [] });
    }
    setProgress(null); setBusy(false);
  };
  const syncNow = async () => {
    setBusy(true); setResult(null); setFailure(null);
    try { await follow((await api('/barcode-master/sync', { method: 'POST' })).runId, 'read', 0); } catch (e) { setFailure({ message: e.message, problems: [] }); }
    setProgress(null); setBusy(false);
  };
  const w = m?.waiting ?? { conflict: 0, missing: 0 };
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    h('h4', { class: 'sec', style: { margin: 0 } }, 'Barcode master'),
    Help('The type, color and size of each barcode. A barcode can have several rows; GI keeps the one with the latest RECTIME. ',
      'When the issue table has several rows for one scan (same barcode and INSERT_TIME) with other values, the row matching the barcode master counts; an empty type, color or size is filled from it. ',
      'Until the barcode master can decide, the scan waits and does not count. ',
      m?.live ? `It is read from Oracle${m.table ? ` (${m.table})` : ''} every day after ${String(m.syncHour).padStart(2, '0')}:00, and asked directly when a scan needs it.` : 'Upload an export of the barcode master table whenever it changed.'),
    m && Msg({ tag: m.barcodes ? 'OK' : 'Empty', text: `${fmtNum(m.barcodes)} barcodes${m.tied ? ` (${fmtNum(m.tied)} whose latest rows disagree, not used: see Data quality)` : ''}`
      + `${m.last ? ` · last ${m.last.kind === 'master' ? 'read from Oracle' : 'upload'} ${fmtWhen(m.last.finished_at ?? m.last.started_at)}${m.last.status === 'failed' ? ' (failed)' : ''}` : ''}`
      + ` · ${fmtNum(w.conflict + w.missing)} scans waiting${w.conflict + w.missing ? ` (${fmtNum(w.conflict)} repeated with other values, ${fmtNum(w.missing)} with an empty value)` : ''}` }),
    m?.newestRectime && h('div', { class: 'note' }, `Newest RECTIME in GI: ${m.newestRectime}. `,
      m.live ? 'The daily read takes only rows from 24 hours before it on.' : 'Next time, export only the rows with RECTIME on or after it (query in the deployment guide).'),
    isAdmin
      ? h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
        h('label', { class: 'btn btn-secondary', style: { position: 'relative', minHeight: 44, cursor: 'pointer' } },
          'Choose file',
          h('input', { id: 'masterfile', type: 'file', accept: '.csv,text/csv,text/plain', onChange: (e) => { setFile(e.target.files[0] ?? null); setResult(null); setFailure(null); },
            style: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' } })),
        h('span', { class: 'num', style: { flex: '1 1 160px', minWidth: 0, fontSize: 14, color: file ? 'var(--color-text)' : 'var(--color-neutral-700)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
          file ? `${file.name} · ${fmtNum(Math.ceil(file.size / 1024))} KB` : 'No file chosen'),
        h('button', { class: 'btn btn-primary', disabled: !file || busy, onClick: send, style: { minHeight: 44 } }, busy && progress?.phase !== 'read' ? 'Saving…' : 'Upload barcode master'),
        m?.live && h('button', { class: 'btn btn-secondary', disabled: busy, onClick: syncNow, style: { minHeight: 44 } }, progress?.phase === 'read' ? 'Reading…' : 'Read from Oracle now'))
      : h('div', { class: 'note' }, 'Only an admin can upload the barcode master.'),
    HelpAs('File format', 'CSV columns: ', h('code', null, 'SUIT_BARCODE, SUIT_TYPE, SUIT_COLOR, SUIT_SIZE, RECTIME'),
      ' (SUIT_CATEGORY optional; REC_USER and other columns are ignored). The latest row of each barcode is enough (the query in the deployment guide gets only those). A row with an empty RECTIME counts as the oldest. An older export never replaces a newer row. Times must include seconds.'),
    progress && ProgressBar(progress.phase === 'upload' ? progress.fraction : progress.total ? progress.done / progress.total : null,
      progress.phase === 'upload' ? `Uploading… ${Math.round(progress.fraction * 100)} %`
        : progress.phase === 'read' ? `Reading from Oracle… ${fmtNum(progress.done)} rows`
          : `Saving… ${fmtNum(progress.done)} of ${fmtNum(progress.total)} rows (${Math.round((progress.done / (progress.total || 1)) * 100)} %)`),
    result && Msg({ tag: 'Saved', text: `${fmtNum(result.done)} rows · ${fmtNum(result.changed)} barcodes new or changed · ${fmtNum(result.resolved ?? 0)} waiting scans decided, ${fmtNum(result.applied ?? 0)} now count` }),
    failure && h('div', { role: 'alert' }, Warn(failure.message, failure.problems.length ? h('ul', { style: { margin: '6px 0 0', paddingLeft: 18 } }, failure.problems.map((p) => h('li', null, p))) : null)));
}

function ImportStatus(isAdmin) {
  const status = load('/sync/status');
  const runs = load('/sync/runs');
  const alerts = load('/alerts');
  const [busy, setBusy] = state('import.busy', false);
  const run = async (path) => {
    setBusy(true);
    await attempt('import', async () => {
      await api(path, { method: 'POST' });
      reload('/sync', '/alerts', '/stock', '/trends');
    });
    setBusy(false);
  };
  const s = status.data;
  const csvOnly = s?.source === 'csv';
  return [
    s && (s.stale
      ? Warn(`No successful import for a while — last ${s.lastSuccessfulImport ? fmtWhen(s.lastSuccessfulImport) : 'never'}.`)
      : Msg({ tag: 'OK', text: `Last import ${s.lastSuccessfulImport ? fmtWhen(s.lastSuccessfulImport) : '—'} · issues up to ${s.issuesUpTo ? fmtWhen(s.issuesUpTo) : '—'} · ${csvOnly ? 'issues come from CSV uploads' : `every ${Math.round(s.pollSeconds / 60)} min`}` })),
    isAdmin && !csvOnly && h('div', { style: { display: 'flex', gap: 8 } },
      h('button', { class: 'btn btn-secondary', disabled: busy, onClick: () => run('/sync/run'), style: { minHeight: 44 } }, 'Run import now'),
      h('button', { class: 'btn btn-secondary', disabled: busy, onClick: () => run('/sync/sweep'), style: { minHeight: 44 } }, 'Run catch-up sweep')),
    ErrorNote(errorOf('import')),
    CsvUpload(isAdmin),
    BarcodeMaster(isAdmin),
    h('div', null,
      h('h4', { class: 'sec' }, 'Alerts'),
      (alerts.data ?? []).map((a) => h('div', { style: { display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', fontSize: 14 } },
        h('div', { style: { flex: 1 } },
          h('div', null, h('span', { class: a.acknowledged_at ? 'tag tag-neutral' : 'tag tag-accent-2' }, a.kind.replace(/_/g, ' ')), ` ${a.message}`),
          h('div', { style: { fontSize: 13, color: 'var(--color-neutral-700)' } }, fmtWhen(a.at))),
        isAdmin && !a.acknowledged_at && h('button', { class: 'btn btn-ghost', onClick: () => attempt('import', async () => { await api(`/alerts/${a.id}/ack`, { method: 'POST' }); reload('/alerts'); }) }, 'Mark checked'))),
      !alerts.data?.length && h('div', { class: 'note' }, 'No alerts.')),
    h('table', { class: 'table num stack' },
      h('thead', null, h('tr', null, h('th', null, 'Recent runs'), h('th', null, 'Kind'), h('th', { style: right }, 'New'), h('th', { style: right }, 'Applied'), h('th', { style: right }, 'Held'), h('th', null, 'Status'))),
      h('tbody', null, (runs.data ?? []).map((r) => h('tr', null, h('td', { 'data-label': '' }, fmtWhen(r.started_at)), h('td', { 'data-label': 'Kind' }, r.note ? `${r.kind} · ${r.note}` : r.kind), h('td', { 'data-label': 'New', style: right }, fmtNum(r.rows_new)),
        h('td', { 'data-label': 'Applied', style: right }, fmtNum(r.rows_applied)), h('td', { 'data-label': 'Held', style: right }, fmtNum(r.rows_held + (r.rows_waiting ?? 0))), h('td', { 'data-label': 'Status' }, r.status))))),
  ];
}

/** Site-wide options (admin): they apply to every phone and laptop. */
function Options(meta) {
  const on = meta.options?.lineEntry === true;
  const set = (v) => attempt('options', async () => {
    await api('/options', { method: 'PUT', json: { lineEntry: v === 'on' } });
    reload('/meta');
  });
  return [
    h('div', { class: 'note' }, 'These apply to everyone, on every phone and laptop.'),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      h('h4', { class: 'sec', style: { margin: 0 } }, '"One line at a time" in Receive'),
      h('div', { class: 'note' }, 'Off: Receive › New delivery shows only the size × color grid. On: staff can also enter a delivery one line at a time (garment, color, size, location and quantity each time).'),
      Seg({ label: 'One line at a time', value: on ? 'on' : 'off', onChange: set, options: [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }] }),
      ErrorNote(errorOf('options'))),
  ];
}

function ThisDevice({ device, onSwitchView, user, onChooseUser, me }) {
  const [asking, setAsking] = state('admin.asking', false);
  const [code, setCode] = state('admin.code', '');
  const [busy, setBusy] = state('admin.busy', false);
  const choose = (u) => {
    if (u === 'dev-admin' && user !== 'dev-admin') {
      setAsking(true); // the admin needs the passcode first
      setCode('');
      return;
    }
    setAsking(false);
    onChooseUser(u);
  };
  const unlock = async () => {
    setBusy(true);
    const ok = await attempt('admin', async () => {
      await unlockAdmin(code);
      return true;
    });
    setBusy(false);
    if (ok) {
      setAsking(false);
      setCode('');
      onChooseUser('dev-admin');
    }
  };
  const options = DEV_USERS.map((u) => ({ ...u, trailing: u.locked ? ph('lock', 16, 'var(--color-neutral-700)') : null }));
  return [
    h('div', { class: 'note' }, 'The layout is chosen from the type of device. Change it here if this device got the wrong one; the choice is remembered on this device.'),
    Seg({ label: 'Layout', value: device, onChange: onSwitchView, options: [{ value: 'phone', label: 'Phone layout' }, { value: 'laptop', label: 'Laptop layout' }] }),
    h('div', { class: 'note' }, DEMO
      ? `Demo: signed in as ${me.name}. Choose another user to see what each role can do; the data stays the same and nothing is saved.`
      : 'Company sign-in (SSO) is not connected yet. For development, choose who you are:'),
    Dropdown({ label: DEMO ? 'Signed in as (demo)' : 'Signed in as (dev)', value: user, onChange: choose, options }),
    asking && h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      h('div', { class: 'note', style: { display: 'flex', alignItems: 'center', gap: 6 } }, ph('lock', 16), DEMO ? 'Admin is locked. Demo: any passcode works.' : 'Admin is locked. Type the admin passcode:'),
      h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
        h('input', { class: 'input', type: 'password', autocomplete: 'off', 'aria-label': 'Admin passcode', value: code, onInput: (e) => setCode(e.target.value),
          onKeyDown: (e) => e.key === 'Enter' && code && !busy && unlock(), style: { minHeight: 44, flex: '1 1 200px' } }),
        h('button', { class: 'btn btn-primary', disabled: !code || busy, onClick: unlock, style: { minHeight: 44 } }, busy ? 'Checking…' : 'Unlock'),
        h('button', { class: 'btn btn-ghost', onClick: () => setAsking(false), style: { minHeight: 44 } }, 'Cancel')),
      ErrorNote(errorOf('admin'))),
  ];
}
