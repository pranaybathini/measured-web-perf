import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./run.mjs', import.meta.url));
const BASE = 'https://base.example.com/';
const HEAD = 'https://head.example.com/';

// Stands in for `npx lighthouse`. The LCP it reports depends on the URL it was asked for.
function runAction(inputs, lcpByUrl = {}, ttfbByUrl = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'action-'));
  const stub = join(dir, 'npx');
  writeFileSync(stub, `#!/usr/bin/env node
const fs = require('fs');
fs.appendFileSync(${JSON.stringify(join(dir, 'calls'))}, process.argv[4] + '\\n');
const lcp = ${JSON.stringify(lcpByUrl)}[process.argv[4]] ?? 2000;
const ttfb = ${JSON.stringify(ttfbByUrl)}[process.argv[4]] ?? 100;
process.stdout.write(JSON.stringify({
  lighthouseVersion: '13.7.0',
  categories: { performance: { score: 0.5, auditRefs: [] } },
  audits: { 'largest-contentful-paint': { numericValue: lcp }, 'server-response-time': { numericValue: ttfb } },
}));
`);
  chmodSync(stub, 0o755);
  const summary = join(dir, 'summary.md');
  const output = join(dir, 'output');
  const env = {
    ...process.env,
    PATH: dir + delimiter + process.env.PATH,
    RUNNER_TEMP: dir,
    GITHUB_STEP_SUMMARY: summary,
    GITHUB_OUTPUT: output,
    INPUT_URL: '', INPUT_BASELINE_URL: '', INPUT_RUNS: '5', INPUT_CPU_SLOWDOWN: '4',
    INPUT_FAIL_ON_REGRESSION: 'true', INPUT_REAL_THROTTLING: 'false', INPUT_NO_SANDBOX: 'false',
    ...inputs,
  };
  const r = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8', env });
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  return { ...r, summary: read(summary), output: read(output), calls: read(join(dir, 'calls')).split('\n').filter(Boolean) };
}

test('with only a URL, writes the medians to the job summary and passes', () => {
  const r = runAction({ INPUT_URL: HEAD });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.summary, /\| LCP \| 2000 ms \|/);
  assert.match(r.output, /^regressed=false$/m);
  assert.equal(r.calls.length, 5);
});

test('fails when the URL is slower than the baseline by more than noise', () => {
  const r = runAction({ INPUT_URL: HEAD, INPUT_BASELINE_URL: BASE }, { [BASE]: 2000, [HEAD]: 3000 });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.summary, /\| LCP \| 2000 ms \| 3000 ms \| \+1000 ms \| regressed \|/);
  assert.match(r.output, /^regressed=true$/m);
});

test('reports a regression without failing when fail-on-regression is false', () => {
  const r = runAction({ INPUT_URL: HEAD, INPUT_BASELINE_URL: BASE, INPUT_FAIL_ON_REGRESSION: 'false' }, { [BASE]: 2000, [HEAD]: 3000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.output, /^regressed=true$/m);
});

test('calls a faster URL improved', () => {
  const r = runAction({ INPUT_URL: HEAD, INPUT_BASELINE_URL: BASE }, { [BASE]: 3000, [HEAD]: 2000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.summary, /\| -1000 ms \| improved \|/);
});

test('refuses a comparison with too few runs before measuring anything', () => {
  const r = runAction({ INPUT_URL: HEAD, INPUT_BASELINE_URL: BASE, INPUT_RUNS: '3' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /at least 5/);
  assert.equal(r.calls.length, 0);
});

test('fails when Lighthouse cannot measure', () => {
  const r = runAction({ INPUT_URL: 'not-a-url' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /http/);
});

test('shows a slower TTFB but does not fail on it, because it depends on the host and its cache', () => {
  const r = runAction({ INPUT_URL: HEAD, INPUT_BASELINE_URL: BASE }, {}, { [BASE]: 25, [HEAD]: 160 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.summary, /\| TTFB \| 25 ms \| 160 ms \| \+135 ms \| regressed \(not gated\) \|/);
  assert.match(r.output, /^regressed=false$/m);
});
