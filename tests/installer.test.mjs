import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const sh = await read('setup.sh');
const ps = await read('setup.ps1');

test('setup.sh parses', () => {
  execFileSync('bash', ['-n', new URL('../setup.sh', import.meta.url).pathname]);
});

for (const [name, src] of [['setup.sh', sh], ['setup.ps1', ps]]) {
  test(`${name} uses the branding endpoint and markers`, () => {
    assert.match(src, /\/System\/Configuration\/branding/);
    assert.match(src, /\/Users\/AuthenticateByName/);
    assert.match(src, /modern-fin:start/);
    assert.match(src, /modern-fin:end/);
    assert.match(src, /cdn\.jsdelivr\.net\/gh\/(JustinRijsdijk\/modern-fin-theme|\$\{REPO\})@/);
    if (src.includes('${REPO}')) assert.match(src, /REPO="JustinRijsdijk\/modern-fin-theme"/);
  });

  test(`${name} offers every accent preset`, () => {
    for (const a of ['blue', 'coral', 'green']) assert.match(src, new RegExp(a));
  });
}

test('setup.sh reads the password silently and never passes it on the command line', () => {
  assert.match(sh, /read -rsp "  Password: "/);
  assert.doesNotMatch(sh, /curl[^\n]*\$MF_PASSWORD/);
});
