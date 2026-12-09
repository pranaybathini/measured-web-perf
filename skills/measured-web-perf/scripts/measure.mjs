#!/usr/bin/env node
// Repeatable mobile Lighthouse measurement with a noise-aware comparison.
//
//   node measure.mjs run <url> [--runs 5] [--cpu-slowdown 4] [--real-throttling] [--no-sandbox] [--out .perf/before.json]
//   node measure.mjs compare .perf/before.json .perf/after.json
//
// Needs Node 22.19+ and Chrome. Lighthouse is fetched with npx on first use.
// Chrome's sandbox stays on. Pass --no-sandbox only where Chrome cannot start with it
// (some containers and root users), and only for pages you trust.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { METRICS, badRunShare, comparisonProblems, isBimodal, median, noise, pointsLost, supportsLighthouse, verdict } from './stats.mjs';

const LIGHTHOUSE = 'lighthouse@13.7.0';
const VALUE_FLAGS = ['runs', 'cpu-slowdown', 'out'];
const SWITCHES = ['real-throttling', 'no-sandbox'];

const [, , cmd, ...rest] = process.argv;

// Every argument must be understood, because a silently ignored one changes what was measured.
function parseRunArgs(args) {
  const opts = {};
  const urls = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('-')) { urls.push(arg); continue; }
    const name = arg.replace(/^--/, '');
    if (SWITCHES.includes(name)) opts[name] = true;
    else if (VALUE_FLAGS.includes(name)) {
      const value = args[++i];
      if (value === undefined || value.startsWith('--')) usage(`${arg} needs a value`);
      opts[name] = value;
    } else usage(`unknown option ${arg}`);
  }
  if (urls.length !== 1) usage('give exactly one URL');
  if (!/^https?:\/\//i.test(urls[0])) usage('the URL must start with http:// or https://');
  const runs = Number(opts.runs ?? 5);
  if (!Number.isInteger(runs) || runs < 1) usage('--runs must be a whole number of 1 or more');
  const cpuSlowdown = Number(opts['cpu-slowdown'] ?? 4);
  if (!(cpuSlowdown >= 1)) usage('--cpu-slowdown must be a number of 1 or more');
  return {
    url: urls[0],
    runs,
    // Lighthouse's default is 4. PageSpeed Insights often runs on a slower worker, so a higher
    // value (for example 20) reproduces what it reports when a fast laptop does not.
    cpuSlowdown,
    // Applies the network and CPU throttling in the browser instead of estimating it. Use it to
    // check a simulated LCP that looks far worse than the observed phases suggest.
    realThrottling: Boolean(opts['real-throttling']),
    noSandbox: Boolean(opts['no-sandbox']),
    out: opts.out,
  };
}

function lighthouseOnce({ url, cpuSlowdown, realThrottling, noSandbox }) {
  const out = execFileSync(
    'npx',
    [
      '--yes', LIGHTHOUSE, url,
      '--output=json', '--quiet',
      '--only-categories=performance,accessibility,best-practices,seo,agentic-browsing',
      ...(realThrottling ? ['--throttling-method=devtools'] : []),
      `--throttling.cpuSlowdownMultiplier=${cpuSlowdown}`,
      `--chrome-flags=--headless=new${noSandbox ? ' --no-sandbox' : ''}`,
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const lhr = JSON.parse(out);
  const a = lhr.audits;
  const val = (id) => a[id]?.numericValue;
  const cats = {};
  for (const [id, c] of Object.entries(lhr.categories)) {
    cats[id] = c.score === null ? null : Math.round(c.score * 100);
  }
  return {
    score: Math.round((lhr.categories.performance.score ?? 0) * 100),
    categories: cats,
    lighthouseVersion: lhr.lighthouseVersion,
    perfRefs: lhr.categories.performance.auditRefs.map((r) => ({ id: r.id, weight: r.weight, score: a[r.id]?.score ?? null })),
    failed: failedAudits(lhr),
    lcp: val('largest-contentful-paint'),
    tbt: val('total-blocking-time'),
    cls: val('cumulative-layout-shift'),
    fcp: val('first-contentful-paint'),
    ttfb: val('server-response-time'),
    lcpElement: lcpElement(a),
    lcpPhases: lcpPhases(a),
  };
}

// Audits that cost points outside performance, with how many elements fail. Agentic Browsing
// audits that are not applicable are skipped, so a missing llms.txt that returns 404 is not listed.
function failedAudits(lhr) {
  const out = [];
  for (const [catId, cat] of Object.entries(lhr.categories)) {
    if (catId === 'performance') continue;
    for (const ref of cat.auditRefs) {
      const au = lhr.audits[ref.id];
      if (!au || au.score === null || au.score >= 1) continue;
      if (['notApplicable', 'manual', 'informative'].includes(au.scoreDisplayMode)) continue;
      if (ref.weight === 0 && catId !== 'agentic-browsing') continue;
      const items = au.details?.items;
      out.push({
        category: catId,
        id: ref.id,
        title: au.title,
        elements: Array.isArray(items) ? items.length : 0,
        note: (au.explanation || au.displayValue || '').slice(0, 140),
      });
    }
  }
  return out;
}

// Lighthouse 13 puts the LCP element next to the phase table in the same insight audit.
function lcpElement(audits) {
  const items = audits['lcp-breakdown-insight']?.details?.items;
  return (Array.isArray(items) && items.find((i) => i.type === 'node')?.snippet) || null;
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
  const opts = parseRunArgs(rest);
  if (!supportsLighthouse(process.versions.node)) {
    fail(`measuring needs Node 22.19 or later, this is ${process.versions.node}`);
  }
  const { url, runs, cpuSlowdown, realThrottling, out } = opts;
  const results = [];
  for (let i = 1; i <= runs; i++) {
    process.stderr.write(`run ${i}/${runs}\n`);
    try {
      results.push(lighthouseOnce(opts));
    } catch (e) {
      const hint = opts.noSandbox ? '' : ' If Chrome could not start in a container or as root, see --no-sandbox.';
      fail(`Lighthouse failed on run ${i}: ${e.message.split('\n')[0]}${hint}`);
    }
  }
  const summary = { url, runs, cpuSlowdown, realThrottling, results };
  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(summary, null, 2));
  }
  console.log(`\n${url}  (${runs} mobile runs, CPU slowdown ${cpuSlowdown}x, medians)\n`);
  console.log('score'.padEnd(7), median(results.map((r) => r.score)));
  for (const [k, m] of Object.entries(METRICS)) {
    const vals = results.map((r) => r[k]).filter((v) => typeof v === 'number');
    if (!vals.length) continue;
    console.log(m.label.padEnd(7), fmt(k, median(vals)), `  (spread ±${fmt(k, noise(vals))})`);
  }
  const last = results[results.length - 1];
  printCategories(results);
  printPointsLost(results);
  printFailed(results);
  if (last.lcpElement) console.log('\nLCP element:', last.lcpElement);
  if (last.lcpPhases) {
    console.log('LCP phases (last run, ms):');
    for (const [name, ms] of Object.entries(last.lcpPhases)) console.log(' ', name.padEnd(28), Math.round(ms));
  } else {
    console.log('LCP phases: not reported by this Lighthouse version');
  }
  const hint = entryAnimationHint(last.lcpElement, last.lcpPhases);
  if (hint) console.log(`\n${hint}`);
}

// An element that an entry animation starts at opacity 0 cannot paint until JavaScript has run, and
// once the animation has finished it is printed with an inline opacity or transform style. That
// combined with a large element render delay is worth checking before any bundle work.
export function entryAnimationHint(element, phases) {
  if (!element || !phases) return null;
  const entries = Object.entries(phases);
  if (!entries.length) return null;
  const [largest] = entries.reduce((a, b) => (b[1] > a[1] ? b : a));
  if (!/render delay/i.test(largest)) return null;
  if (!/style="[^"]*\b(opacity|transform)\s*:/i.test(element)) return null;
  return 'Hint: element render delay is the largest LCP phase and the LCP element has an inline opacity or transform style. Check whether its component starts it hidden with an entry animation (for example a framer-motion initial with opacity 0), because then it cannot paint until JavaScript has run.';
}

function printCategories(results) {
  const ids = Object.keys(results[0].categories ?? {});
  if (!ids.length) return;
  console.log('\nCategory scores (median of runs, range)');
  for (const id of ids) {
    const vals = results.map((r) => r.categories?.[id]).filter((v) => typeof v === 'number');
    if (!vals.length) { console.log(' ', id.padEnd(18), 'n/a'); continue; }
    console.log(' ', id.padEnd(18), String(median(vals)).padEnd(4), `(${Math.min(...vals)} to ${Math.max(...vals)})`);
  }
  console.log(`  Lighthouse ${results[0].lighthouseVersion}`);
  const tbts = results.map((r) => r.tbt).filter((v) => typeof v === 'number');
  if (isBimodal(tbts, 600)) {
    console.log(`  WARNING: TBT splits into two groups. ${Math.round(badRunShare(tbts, 600) * 100)}% of runs were over 600 ms. The median hides the bad group, so investigate before claiming an improvement.`);
  }
}

function printPointsLost(results) {
  // Median per-metric score across runs, so one lucky run does not hide a problem.
  const byId = new Map();
  for (const r of results) for (const ref of r.perfRefs ?? []) {
    if (!byId.has(ref.id)) byId.set(ref.id, { id: ref.id, weight: ref.weight, scores: [] });
    if (typeof ref.score === 'number') byId.get(ref.id).scores.push(ref.score);
  }
  const refs = [...byId.values()].map((m) => ({ id: m.id, weight: m.weight, score: median(m.scores) }));
  const lost = pointsLost(refs);
  if (!lost.length) return;
  const total = lost.reduce((s, x) => s + x.lost, 0);
  console.log(`\nPerformance points lost by metric (${total.toFixed(0)} of 100 lost). Attack the top one.`);
  for (const x of lost) console.log(' ', x.id.padEnd(28), x.lost.toFixed(1).padStart(5), 'pts');
}

function printFailed(results) {
  const seen = new Map();
  for (const r of results) for (const f of r.failed ?? []) {
    const k = `${f.category}/${f.id}`;
    if (!seen.has(k)) seen.set(k, { ...f, runs: 0 });
    seen.get(k).runs++;
  }
  if (!seen.size) return;
  console.log('\nFailing audits outside performance');
  for (const f of seen.values()) {
    console.log(' ', f.category.padEnd(16), f.id.padEnd(30), f.elements ? `${f.elements} element(s)` : '', f.note ? `| ${f.note}` : '');
  }
}

function fmt(metric, v) {
  return metric === 'cls' ? v.toFixed(3) : `${Math.round(v)} ms`;
}

function compare() {
  const [bPath, aPath] = rest;
  if (!bPath || !aPath) return usage();
  const before = JSON.parse(readFileSync(bPath, 'utf8'));
  const after = JSON.parse(readFileSync(aPath, 'utf8'));
  const problems = comparisonProblems(before, after);
  if (problems.length) fail(`cannot compare these files:\n  ${problems.join('\n  ')}`);
  const b = before.results;
  const a = after.results;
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

function fail(message) {
  console.error(message);
  process.exit(1);
}

function usage(problem) {
  if (problem) console.error(problem);
  console.error('usage: measure.mjs run <url> [--runs 5] [--cpu-slowdown 4] [--real-throttling] [--no-sandbox] [--out file.json]\n       measure.mjs compare before.json after.json');
  process.exit(2);
}

if (cmd === 'run') run();
else if (cmd === 'compare') compare();
else usage();
