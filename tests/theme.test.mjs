import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const theme = await read('modern-fin.css');

test('braces are balanced', () => {
  const stripped = theme.replace(/\/\*[\s\S]*?\*\//g, '');
  const open = (stripped.match(/{/g) || []).length;
  const close = (stripped.match(/}/g) || []).length;
  assert.equal(open, close);
});

test('@import rules come before any other rule', () => {
  const stripped = theme.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  const firstRule = stripped.search(/[^;]\s*{/);
  const lastImport = stripped.lastIndexOf('@import');
  assert.ok(lastImport < firstRule);
});

test('core variables are defined', () => {
  for (const v of ['accent', 'accent-channel', 'on-accent', 'bg', 'surface', 'border', 'text', 'text-muted', 'radius', 'font-body', 'font-display', 'blur']) {
    assert.match(theme, new RegExp(`--mf-${v}:`), `--mf-${v} missing`);
  }
});

test('every variable used is defined', () => {
  const defined = new Set([...theme.matchAll(/(--mf-[\w-]+)\s*:/g)].map((m) => m[1]));
  const used = new Set([...theme.matchAll(/var\((--mf-[\w-]+)/g)].map((m) => m[1]));
  for (const v of used) assert.ok(defined.has(v), `${v} is used but never defined`);
});

test('Jellyfin 12 modern UI hooks are styled', () => {
  assert.match(theme, /html\[data-theme="dark"\]/);
  assert.match(theme, /--jf-palette-primary-main:/);
  assert.match(theme, /--jf-palette-primary-mainChannel:/);
  for (const c of ['MuiAppBar-root', 'MuiDrawer-paper', 'MuiButton-root', 'MuiIconButton-root', 'MuiMenu-paper', 'MuiDialog-paper']) {
    assert.match(theme, new RegExp(`\\.${c}`), `.${c} missing`);
  }
});

test('legacy web client hooks are styled', () => {
  for (const c of ['skinHeader', 'mainDrawer', 'navMenuOption-selected', 'emby-tab-button-active', 'cardScalable', 'itemProgressBarForeground', 'button-submit', 'videoOsdBottom', 'nowPlayingBar']) {
    assert.match(theme, new RegExp(`\\.${c}`), `.${c} missing`);
  }
});

test('respects reduced motion', () => {
  assert.match(theme, /prefers-reduced-motion:\s*reduce/);
});

test('accent presets set both accent variables', async () => {
  const files = (await readdir(new URL('../styles/', import.meta.url))).filter((f) => /modern-fin-(blue|coral|green)\.css$/.test(f));
  assert.equal(files.length, 3);
  for (const f of files) {
    const css = await read(`styles/${f}`);
    assert.match(css, /--mf-accent:\s*\d+,\s*\d+,\s*\d+;/, f);
    assert.match(css, /--mf-accent-channel:\s*\d+ \d+ \d+;/, f);
  }
});

test('lite mode drops blur and animation', async () => {
  const lite = await read('styles/modern-fin-lite.css');
  assert.match(lite, /--mf-blur:\s*0/);
  assert.match(lite, /animation:\s*none/);
});

test('docks the sidebar in both the legacy and the new interface', () => {
  assert.match(theme, /--mf-sidebar-width:/);
  assert.match(theme, /body\.libraryDocument:not\(\.dashboardDocument\) \.mainDrawer \{/);
  assert.match(theme, /\.MuiToolbar-root > \.MuiStack-root:first-child \{[^}]*position: fixed/);
  assert.match(theme, /main\.MuiBox-root \{[^}]*margin-left: var\(--mf-sidebar-width\)/);
});

test('the app bar never gets a filter that would trap the fixed sidebar', () => {
  const block = theme.match(/@media \(min-width: 64em\) \{\s*\.layout-desktop body\.libraryDocument:not\(\.dashboardDocument\) \.MuiAppBar-root \{([^}]+)\}/)?.[1] || '';
  assert.match(block, /backdrop-filter: none !important/);
});

test('spotlight styles exist for every class the script creates', async () => {
  const js = await read('scripts/spotlight.js');
  const classes = new Set([...js.matchAll(/'(mf-spotlight[\w-]*)/g)].map((m) => m[1]));
  assert.ok(classes.size > 8);
  for (const c of classes) assert.match(theme, new RegExp(`\\.${c}\\b`), `.${c} has no styles`);
});

test('spotlight never builds markup from item data', async () => {
  const js = await read('scripts/spotlight.js');
  assert.doesNotMatch(js, /innerHTML|insertAdjacentHTML|outerHTML/);
});

test('TV layout shows a single header', () => {
  assert.match(theme, /\.layout-tv \.MuiAppBar-root,\s*\.layout-tv \.MuiAppBar-root \+ div:empty \{\s*display: none !important;/);
});

test('player header stays a transparent, full-width fade', () => {
  const block = theme.match(/\.skinHeader\.osdHeader,[^{]+\{([^}]+)\}/)?.[1] || '';
  assert.match(block, /left: 0 !important/);
  assert.match(block, /linear-gradient/);
  assert.match(block, /border: 0 !important/);
});

test('the player stays see-through', () => {
  const base = theme.match(/html,\s*body,[^{]*\{[^}]*--mf-bg[^}]*\}/)?.[0] || '';
  assert.doesNotMatch(base, /\.skinBody/);
  assert.match(theme, /\.transparentDocument body,[\s\S]*?background-color: transparent !important/);
  assert.match(theme, /\.layout-desktop\.transparentDocument body\.libraryDocument[^{]*main\.MuiBox-root \{\s*margin-left: 0/);
});
