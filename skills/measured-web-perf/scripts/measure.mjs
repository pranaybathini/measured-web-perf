#!/usr/bin/env node
// Repeatable mobile Lighthouse measurement with a noise-aware comparison.
//
//   node measure.mjs run <url> [--runs 5] [--cpu-slowdown 4] [--out .perf/before.json]
//   node measure.mjs compare .perf/before.json .perf/after.json
//
// Needs Node 18+ and Chrome. Lighthouse is fetched with npx on first use.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { METRICS, median, noise, verdict } from './stats.mjs';

const [, , cmd, ...rest] = process.argv;

function flag(name, fallback) {
  const i = rest.indexOf(`--${name}`);
  return i === -1 ? fallback : rest[i + 1];
}

function lighthouseOnce(url, cpuSlowdown) {
  const out = execFileSync(
    'npx',
    [
      '--yes', 'lighthouse@12', url,
      '--output=json', '--quiet',
      '--only-categories=performance',
      ...(cpuSlowdown ? [`--throttling.cpuSlowdownMultiplier=${cpuSlowdown}`] : []),
      '--chrome-flags=--headless=new --no-sandbox',
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const lhr = JSON.parse(out);
  const a = lhr.audits;
  const val = (id) => a[id]?.numericValue;
  const lcpNode = a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node;
  return {
    score: Math.round((lhr.categories.performance.score ?? 0) * 100),
    lcp: val('largest-contentful-paint'),
    tbt: val('total-blocking-time'),
    cls: val('cumulative-layout-shift'),
    fcp: val('first-contentful-paint'),
    ttfb: val('server-response-time'),
    lcpElement: lcpNode?.snippet ?? null,
    lcpPhases: lcpPhases(a),
  };
}

// Lighthouse 12.6+ reports LCP phases in an insight audit. Older versions do not,
// so a missing breakdown is normal and the caller must cope with null.
function lcpPhases(audits) {
  const items = audits['lcp-breakdown-insight']?.details?.items;
  const table = Array.isArray(items) ? items.find((i) => i.type === 'table') : null;
  const rows = table?.items;
  if (!Array.isArray(rows)) return null;
  const phases = {};
  for (const r of rows) {
    const name = typeof r.label === 'string' ? r.label : r.subpart;
    if (name && typeof r.duration === 'number') phases[name] = r.duration;
  }
  return Object.keys(phases).length ? phases : null;
}

function run() {
  const url = rest.find((a) => !a.startsWith('--'));
  if (!url) return usage();
  const runs = Number(flag('runs', 5));
  const out = flag('out', null);
  // Lighthouse's default is 4. PageSpeed Insights often runs on a slower worker, so a higher
  // value (for example 20) reproduces what it reports when a fast laptop does not.
  const cpuSlowdown = flag('cpu-slowdown', null);
  const results = [];
  for (let i = 1; i <= runs; i++) {
    process.stderr.write(`run ${i}/${runs}\n`);
    results.push(lighthouseOnce(url, cpuSlowdown));
  }
  const summary = { url, runs, cpuSlowdown: cpuSlowdown ? Number(cpuSlowdown) : 4, results };
  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(summary, null, 2));
  }
  console.log(`\n${url}  (${runs} mobile runs, CPU slowdown ${cpuSlowdown ?? 4}x, medians)\n`);
  console.log('score'.padEnd(7), median(results.map((r) => r.score)));
  for (const [k, m] of Object.entries(METRICS)) {
    const vals = results.map((r) => r[k]).filter((v) => typeof v === 'number');
    if (!vals.length) continue;
    console.log(m.label.padEnd(7), fmt(k, median(vals)), `  (spread ±${fmt(k, noise(vals))})`);
  }
  const last = results[results.length - 1];
  if (last.lcpElement) console.log('\nLCP element:', last.lcpElement);
  if (last.lcpPhases) {
    console.log('LCP phases (last run, ms):');
    for (const [name, ms] of Object.entries(last.lcpPhases)) console.log(' ', name.padEnd(28), Math.round(ms));
  } else {
    console.log('LCP phases: not reported by this Lighthouse version');
  }
}

function fmt(metric, v) {
  return metric === 'cls' ? v.toFixed(3) : `${Math.round(v)} ms`;
}

function compare() {
  const [bPath, aPath] = rest;
  if (!bPath || !aPath) return usage();
  const b = JSON.parse(readFileSync(bPath, 'utf8')).results;
  const a = JSON.parse(readFileSync(aPath, 'utf8')).results;
  console.log('metric  before      after       change      needs     call');
  for (const k of Object.keys(METRICS)) {
    const bv = b.map((r) => r[k]).filter((v) => typeof v === 'number');
    const av = a.map((r) => r[k]).filter((v) => typeof v === 'number');
    if (!bv.length || !av.length) continue;
    const v = verdict(k, bv, av);
    console.log(
      METRICS[k].label.padEnd(8),
      fmt(k, v.before).padEnd(11),
      fmt(k, v.after).padEnd(11),
      ((v.delta > 0 ? '+' : '') + fmt(k, v.delta)).padEnd(11),
      ('±' + fmt(k, v.threshold)).padEnd(9),
      v.call,
    );
  }
}

function usage() {
  console.error('usage: measure.mjs run <url> [--runs 5] [--cpu-slowdown 4] [--out file.json]\n       measure.mjs compare before.json after.json');
  process.exit(2);
}

if (cmd === 'run') run();
else if (cmd === 'compare') compare();
else usage();
