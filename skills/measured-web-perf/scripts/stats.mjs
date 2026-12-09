// Pure helpers shared by measure.mjs and its tests.

export function median(values) {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// Half of the min-to-max range. A change smaller than this is indistinguishable
// from run-to-run variation.
export function noise(values) {
  if (values.length < 2) return 0;
  return (Math.max(...values) - Math.min(...values)) / 2;
}

// Metrics where a lower number is better, with the smallest delta worth
// believing even when the runs happened to agree with each other.
export const METRICS = {
  lcp: { label: 'LCP', unit: 'ms', floor: 100 },
  tbt: { label: 'TBT', unit: 'ms', floor: 30 },
  cls: { label: 'CLS', unit: '', floor: 0.01 },
  fcp: { label: 'FCP', unit: 'ms', floor: 100 },
  ttfb: { label: 'TTFB', unit: 'ms', floor: 50 },
};

// before and after are arrays of per-run values for one metric.
export function verdict(metric, before, after) {
  const { floor } = METRICS[metric];
  const mb = median(before);
  const ma = median(after);
  const delta = ma - mb;
  const threshold = Math.max(noise(before), noise(after), floor);
  let call = 'noise';
  if (delta < -threshold) call = 'improved';
  else if (delta > threshold) call = 'regressed';
  return { metric, before: mb, after: ma, delta, threshold, call };
}

// Where the performance score is being lost. Lighthouse's performance score is a weighted
// mean of per-metric scores (each 0 to 1), so a metric with weight w and score s costs
// w * (1 - s) / sum(w) * 100 points. Ranking those costs says which metric to attack first.
// refs is [{ id, weight, score }]; metrics with weight 0 or no score are ignored.
export function pointsLost(refs) {
  const scored = refs.filter((r) => r.weight > 0 && typeof r.score === 'number');
  const total = scored.reduce((s, r) => s + r.weight, 0);
  if (!total) return [];
  return scored
    .map((r) => ({ id: r.id, score: r.score, lost: (r.weight * (1 - r.score) * 100) / total }))
    .sort((a, b) => b.lost - a.lost);
}

// How many runs landed in the bad mode. TBT in particular is bimodal: the same page can score
// 150 ms on one run and 2500 ms on the next with no established cause, so a median
// alone hides it.
export function badRunShare(values, threshold) {
  if (!values.length) return 0;
  return values.filter((v) => v > threshold).length / values.length;
}

// True when some runs are over the threshold and some are not, and the worst run is at least
// twice the best. A split like 580 ms against 620 ms is ordinary noise and is not reported.
export function isBimodal(values, threshold) {
  const share = badRunShare(values, threshold);
  return share > 0 && share < 1 && Math.max(...values) >= 2 * Math.min(...values);
}

// Lighthouse 13 declares node >=22.19.
export function supportsLighthouse(nodeVersion) {
  const [major, minor] = nodeVersion.split('.').map(Number);
  return major > 22 || (major === 22 && minor >= 19);
}

// A verdict is only meaningful between sets measured the same way.
export const MIN_RUNS = 5;

export function comparisonProblems(before, after) {
  const problems = [];
  for (const [name, s] of [['before', before], ['after', after]]) {
    if (typeof s.realThrottling !== 'boolean') problems.push(`the ${name} file does not record its conditions, so measure again`);
    if (!(s.results?.length >= MIN_RUNS)) problems.push(`the ${name} file has ${s.results?.length ?? 0} run(s), need at least ${MIN_RUNS}`);
  }
  if (problems.length) return problems;
  const versions = (s) => [...new Set(s.results.map((r) => r.lighthouseVersion))].join(', ');
  for (const [label, get] of [
    ['URL', (s) => s.url],
    ['CPU slowdown', (s) => s.cpuSlowdown],
    ['throttling method', (s) => (s.realThrottling ? 'real' : 'simulated')],
    ['Lighthouse version', versions],
  ]) {
    if (get(before) !== get(after)) problems.push(`${label} differs: ${get(before)} before, ${get(after)} after`);
  }
  return problems;
}
