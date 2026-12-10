// Entry point of the GitHub Action. Measures a URL with the skill's script and, when a baseline
// URL is given, compares the two with the same noise rule the skill uses.
//
// Inputs arrive as environment variables so that nothing a caller types is run by a shell.

import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { METRICS, MIN_RUNS, comparisonProblems, median, noise, verdict } from '../skills/measured-web-perf/scripts/stats.mjs';

const measure = fileURLToPath(new URL('../skills/measured-web-perf/scripts/measure.mjs', import.meta.url));
const env = process.env;
const url = env.INPUT_URL;
const baselineUrl = env.INPUT_BASELINE_URL;
const runs = env.INPUT_RUNS || '5';
const dir = mkdtempSync(join(env.RUNNER_TEMP || tmpdir(), 'perf-'));

function fail(message) {
  console.error(message);
  process.exit(1);
}

function measureUrl(target, name) {
  const out = join(dir, `${name}.json`);
  const args = [measure, 'run', target, '--runs', runs, '--cpu-slowdown', env.INPUT_CPU_SLOWDOWN || '4', '--out', out];
  if (env.INPUT_REAL_THROTTLING === 'true') args.push('--real-throttling');
  if (env.INPUT_NO_SANDBOX === 'true') args.push('--no-sandbox');
  const r = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
  return { file: out, data: JSON.parse(readFileSync(out, 'utf8')) };
}

const values = (data, metric) => data.results.map((r) => r[metric]).filter((v) => typeof v === 'number');
const fmt = (metric, v) => (metric === 'cls' ? v.toFixed(3) : `${Math.round(v)} ms`);
const score = (data) => median(data.results.map((r) => r.score));

function report(data) {
  const rows = Object.entries(METRICS)
    .filter(([k]) => values(data, k).length)
    .map(([k, m]) => `| ${m.label} | ${fmt(k, median(values(data, k)))} | ±${fmt(k, noise(values(data, k)))} |`);
  return [`Performance score: **${score(data)}** (median of ${data.results.length} mobile runs)`, '', '| Metric | Median | Spread |', '|---|---|---|', ...rows];
}

function comparison(before, after) {
  const rows = [];
  let regressed = false;
  for (const [k, m] of Object.entries(METRICS)) {
    const b = values(before, k);
    const a = values(after, k);
    if (!b.length || !a.length) continue;
    const v = verdict(k, b, a);
    // TTFB differs between hosts and between a cold and a warm cache, even for the same page.
    const gated = k !== 'ttfb';
    if (v.call === 'regressed' && gated) regressed = true;
    const call = v.call === 'regressed' && !gated ? 'regressed (not gated)' : v.call;
    rows.push(`| ${m.label} | ${fmt(k, v.before)} | ${fmt(k, v.after)} | ${v.delta > 0 ? '+' : ''}${fmt(k, v.delta)} | ${call} |`);
  }
  const lines = [
    `Performance score: **${score(before)}** baseline, **${score(after)}** now (medians of ${after.results.length} mobile runs)`,
    '', '| Metric | Baseline | Now | Change | Verdict |', '|---|---|---|---|---|', ...rows,
    '', 'A change smaller than the run-to-run spread is reported as `noise`.',
  ];
  return { lines, regressed };
}

if (!url) fail('the url input is required');
if (baselineUrl && !(Number(runs) >= MIN_RUNS)) fail(`comparing with a baseline needs runs of at least ${MIN_RUNS}, got ${runs}`);

const baseline = baselineUrl ? measureUrl(baselineUrl, 'baseline') : null;
const current = measureUrl(url, 'current');

let lines;
let regressed = false;
if (baseline) {
  // The two URLs differ on purpose (production and a preview), so only the other conditions must match.
  const problems = comparisonProblems({ ...baseline.data, url: current.data.url }, current.data);
  if (problems.length) fail(`cannot compare:\n  ${problems.join('\n  ')}`);
  ({ lines, regressed } = comparison(baseline.data, current.data));
} else {
  lines = report(current.data);
}

const summary = ['## Web performance', '', ...lines, ''].join('\n');
console.log(`\n${summary}`);
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `regressed=${regressed}\nresults=${current.file}\n`);
if (regressed && env.INPUT_FAIL_ON_REGRESSION !== 'false') fail('performance regressed against the baseline');
