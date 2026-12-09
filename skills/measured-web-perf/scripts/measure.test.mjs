import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./measure.mjs', import.meta.url));
const URL_A = 'http://localhost:3000/';

// Stands in for `npx lighthouse`, so no browser or network is needed. It records its
// arguments and prints a report shaped like Lighthouse 13's.
const lhr = {
  lighthouseVersion: '13.7.0',
  categories: { performance: { score: 0.5, auditRefs: [] } },
  audits: {
    'largest-contentful-paint': { numericValue: 3000 },
    'lcp-breakdown-insight': {
      details: {
        type: 'list',
        items: [
          { type: 'table', items: [{ label: 'Time to first byte', duration: 400 }] },
          { type: 'node', snippet: '<img class="hero">' },
        ],
      },
    },
  },
};

function sandbox(tbts, report = lhr) {
  const dir = mkdtempSync(join(tmpdir(), 'measure-'));
  const stub = join(dir, 'npx');
  writeFileSync(stub, `#!/usr/bin/env node
const fs = require('fs');
const calls = ${JSON.stringify(join(dir, 'calls'))};
const n = fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\\n').length : 0;
fs.appendFileSync(calls, JSON.stringify(process.argv.slice(2)) + '\\n');
const report = ${JSON.stringify(report)};
const tbts = ${JSON.stringify(tbts ?? null)};
if (tbts) report.audits['total-blocking-time'] = { numericValue: tbts[n % tbts.length] };
process.stdout.write(JSON.stringify(report));
`);
  chmodSync(stub, 0o755);
  const run = (...args) => spawnSync(process.execPath, [script, ...args], {
    cwd: dir, encoding: 'utf8', env: { ...process.env, PATH: dir + delimiter + process.env.PATH },
  });
  const calls = () => existsSync(join(dir, 'calls'))
    ? readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  return { dir, run, calls };
}

test('prints and saves the LCP element from the Lighthouse 13 insight audit', () => {
  const s = sandbox();
  const r = s.run('run', URL_A, '--runs', '1', '--out', 'a.json');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /LCP element: <img class="hero">/);
});

test('finds the URL when flags come first', () => {
  const s = sandbox();
  const r = s.run('run', '--runs', '1', URL_A);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(s.calls()[0][2], URL_A);
});

for (const [name, args, message] of [
  ['zero runs', [URL_A, '--runs', '0'], /--runs/],
  ['a non-numeric run count', [URL_A, '--runs', 'five'], /--runs/],
  ['a bad CPU slowdown', [URL_A, '--cpu-slowdown', 'x'], /--cpu-slowdown/],
  ['a flag with no value', [URL_A, '--out'], /--out/],
  ['an unknown flag', [URL_A, '--throttling-method=devtools'], /unknown/i],
  ['a URL that is not http', ['file:///etc/hosts'], /http/],
  ['two URLs', [URL_A, URL_A], /one URL/i],
]) {
  test(`rejects ${name} before measuring or writing`, () => {
    const s = sandbox();
    writeFileSync(join(s.dir, 'keep.json'), 'previous');
    const extra = args.includes('--out') ? [] : ['--out', 'keep.json'];
    const r = s.run('run', ...extra, ...args);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, message);
    assert.equal(s.calls().length, 0);
    assert.equal(readFileSync(join(s.dir, 'keep.json'), 'utf8'), 'previous');
  });
}

test('keeps the Chrome sandbox on unless --no-sandbox is given', () => {
  const s = sandbox();
  s.run('run', URL_A, '--runs', '1');
  s.run('run', URL_A, '--runs', '1', '--no-sandbox');
  const [safe, unsafe] = s.calls().map((c) => c.join(' '));
  assert.doesNotMatch(safe, /--no-sandbox/);
  assert.match(unsafe, /--no-sandbox/);
});

test('asks for an exact Lighthouse version', () => {
  const s = sandbox();
  s.run('run', URL_A, '--runs', '1');
  assert.match(s.calls()[0][1], /^lighthouse@\d+\.\d+\.\d+$/);
});

test('saves the conditions a comparison depends on', () => {
  const s = sandbox();
  s.run('run', URL_A, '--runs', '1', '--real-throttling', '--out', 'a.json');
  const saved = JSON.parse(readFileSync(join(s.dir, 'a.json'), 'utf8'));
  assert.equal(saved.realThrottling, true);
  assert.equal(saved.cpuSlowdown, 4);
});

const summary = (over = {}, n = 5, lcp = 3000) => ({
  url: URL_A, cpuSlowdown: 4, realThrottling: false,
  results: Array.from({ length: n }, () => ({ lcp, lighthouseVersion: '13.7.0' })),
  ...over,
});

function compare(before, after) {
  const s = sandbox();
  writeFileSync(join(s.dir, 'b.json'), JSON.stringify(before));
  writeFileSync(join(s.dir, 'a.json'), JSON.stringify(after));
  return s.run('compare', 'b.json', 'a.json');
}

test('compares two sets measured under the same conditions', () => {
  const r = compare(summary(), summary({}, 5, 2000));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /improved/);
});

const old = summary();
delete old.realThrottling;
for (const [name, after, message] of [
  ['a different URL', summary({ url: 'http://localhost:3000/other' }), /URL/],
  ['a different CPU slowdown', summary({ cpuSlowdown: 20 }), /CPU slowdown/],
  ['a different throttling method', summary({ realThrottling: true }), /throttling method/],
  ['a different Lighthouse version', summary({ results: Array(5).fill({ lcp: 1, lighthouseVersion: '13.6.0' }) }), /Lighthouse version/],
  ['fewer than five runs', summary({}, 4), /at least 5/],
  ['a file that does not record its conditions', old, /measure again/],
]) {
  test(`refuses to compare ${name}`, () => {
    const r = compare(summary(), after);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stderr, message);
    assert.doesNotMatch(r.stdout, /improved|regressed/);
  });
}

for (const [name, tbts, warns] of [
  ['a clear split into good and bad runs', [150, 160, 2500, 140, 2400], true],
  ['values that only straddle 600 ms', [580, 590, 620, 585, 610], false],
  ['every run bad', [2500, 2400, 2600, 2500, 2450], false],
  ['every run good', [100, 120, 90, 110, 105], false],
]) {
  test(`TBT split warning for ${name}: ${warns ? 'shown' : 'not shown'}`, () => {
    const s = sandbox(tbts);
    const r = s.run('run', URL_A, '--runs', String(tbts.length));
    assert.equal(r.status, 0, r.stderr);
    assert.equal(/WARNING: TBT splits/.test(r.stdout), warns, r.stdout);
  });
}

test('one run never shows the TBT split warning', () => {
  const r = sandbox([2500]).run('run', URL_A, '--runs', '1');
  assert.doesNotMatch(r.stdout, /WARNING/);
});

function lhrWith(phases, snippet) {
  return {
    ...lhr,
    audits: {
      ...lhr.audits,
      'lcp-breakdown-insight': {
        details: {
          type: 'list',
          items: [
            { type: 'table', items: Object.entries(phases).map(([label, duration]) => ({ label, duration })) },
            { type: 'node', snippet },
          ],
        },
      },
    },
  };
}

const HIDDEN_H1 = '<h1 class="text-5xl" style="opacity: 1; transform: none;">';

test('hints at an entry animation when render delay dominates and the LCP element has inline opacity', () => {
  const s = sandbox(undefined, lhrWith({ 'Time to first byte': 300, 'Element render delay': 1100 }, HIDDEN_H1));
  const r = s.run('run', URL_A, '--runs', '1');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Hint: element render delay is the largest LCP phase/);
});

test('no entry animation hint when another LCP phase is the largest', () => {
  const s = sandbox(undefined, lhrWith({ 'Time to first byte': 1500, 'Element render delay': 200 }, HIDDEN_H1));
  const r = s.run('run', URL_A, '--runs', '1');
  assert.doesNotMatch(r.stdout, /Hint:/);
});

test('no entry animation hint when the LCP element has no inline opacity or transform', () => {
  const s = sandbox(undefined, lhrWith({ 'Time to first byte': 300, 'Element render delay': 1100 }, '<h1 class="text-5xl">'));
  const r = s.run('run', URL_A, '--runs', '1');
  assert.doesNotMatch(r.stdout, /Hint:/);
});
