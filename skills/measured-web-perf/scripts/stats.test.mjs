import { test } from 'node:test';
import assert from 'node:assert/strict';
import { median, noise, verdict } from './stats.mjs';

test('median handles odd, even and unsorted input', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.ok(Number.isNaN(median([])));
});

test('noise is half the range', () => {
  assert.equal(noise([2.9, 3.4]), 0.25);
  assert.equal(noise([5]), 0);
});

test('identical medians with wide spread are noise', () => {
  const v = verdict('lcp', [3100, 3400, 2900, 3300, 3000], [3000, 3200, 3400, 2900, 3100]);
  assert.equal(v.call, 'noise');
  assert.equal(v.delta, 0);
});

test('a drop larger than the spread is an improvement', () => {
  const v = verdict('lcp', [4800, 4900, 4850, 4950, 4900], [3100, 3200, 3150, 3050, 3100]);
  assert.equal(v.call, 'improved');
});

test('a rise larger than the spread is a regression', () => {
  const v = verdict('tbt', [100, 110, 105], [300, 310, 305]);
  assert.equal(v.call, 'regressed');
});

test('the metric floor stops tiny deltas counting when runs agree closely', () => {
  const v = verdict('cls', [0.02, 0.02, 0.02], [0.025, 0.025, 0.025]);
  assert.equal(v.call, 'noise');
});
