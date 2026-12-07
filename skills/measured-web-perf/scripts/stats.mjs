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
