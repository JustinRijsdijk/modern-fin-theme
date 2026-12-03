import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import test from 'node:test';

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');

test('docs reference files that exist', async () => {
  const html = await read('docs/index.html');
  for (const f of ['style.css', 'script.js']) {
    assert.match(html, new RegExp(f.replace('.', '\\.')));
    await access(new URL(`../docs/${f}`, import.meta.url));
  }
});

test('docs snippet points at real stylesheets', async () => {
  const js = await read('docs/script.js');
  assert.match(js, /JustinRijsdijk\/modern-fin-theme@main/);
  for (const a of ['blue', 'coral', 'green']) {
    await access(new URL(`../styles/modern-fin-${a}.css`, import.meta.url));
    assert.match(js, new RegExp(`${a}:`));
  }
  await access(new URL('../styles/modern-fin-lite.css', import.meta.url));
});

test('README install line matches the docs', async () => {
  const readme = await read('README.md');
  assert.match(readme, /@import url\("https:\/\/cdn\.jsdelivr\.net\/gh\/JustinRijsdijk\/modern-fin-theme@main\/modern-fin\.css"\);/);
});
