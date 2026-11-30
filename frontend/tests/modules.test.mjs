// index.html preloads every JavaScript module (faster first load); a new module must be added there too.
//   node --test frontend/tests/modules.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modules = [...readdirSync(join(root, 'js')).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`),
  ...readdirSync(join(root, 'js/pages')).filter((f) => f.endsWith('.js')).map((f) => `js/pages/${f}`)];

test('index.html preloads every module', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  for (const m of modules) assert.ok(html.includes(`<link rel="modulepreload" href="${m}" />`), `missing modulepreload for ${m}`);
});

test('every module parses as an ES module (a syntax error blanks the whole page)', async () => {
  // Checked as a .mjs copy, which every Node version reads as a module (no command-line option needed).
  const { spawnSync } = await import('node:child_process');
  const { mkdtempSync, copyFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'gi-parse-'));
  try {
    for (const m of modules) {
      const copy = join(dir, m.replace(/\//g, '_').replace(/\.js$/, '.mjs'));
      copyFileSync(join(root, m), copy);
      const r = spawnSync(process.execPath, ['--check', copy], { encoding: 'utf8' });
      assert.equal(r.status, 0, `${m}: ${r.stderr.split('\n').slice(0, 4).join('\n')}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("no browser confirm()/alert()/prompt(): some phone and in-app browsers never show them", () => {
  for (const m of modules) {
    const code = readFileSync(join(root, m), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/(^|[^.\w])(confirm|alert|prompt)\(/.test(code), `${m} uses the browser's confirm/alert/prompt; use ConfirmButton (ui.js)`);
  }
});
