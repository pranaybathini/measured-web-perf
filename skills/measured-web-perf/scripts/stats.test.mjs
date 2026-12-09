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

import { badRunShare, isBimodal, pointsLost } from './stats.mjs';

test('points lost ranks the metric costing the most and sums to the missing score', () => {
  const refs = [
    { id: 'fcp', weight: 10, score: 0.9 },
    { id: 'lcp', weight: 25, score: 0.5 },
    { id: 'tbt', weight: 30, score: 0 },
    { id: 'cls', weight: 25, score: 1 },
    { id: 'si', weight: 10, score: 1 },
    { id: 'ignored', weight: 0, score: 0 },
    { id: 'unscored', weight: 5, score: null },
  ];
  const lost = pointsLost(refs);
  assert.equal(lost[0].id, 'tbt');
  assert.equal(lost.length, 5);
  const weightTotal = 100;
  const expected = (10 * 0.1 + 25 * 0.5 + 30 * 1) / weightTotal * 100;
  assert.ok(Math.abs(lost.reduce((s, x) => s + x.lost, 0) - expected) < 1e-9);
});

test('points lost is empty when nothing is scored', () => {
  assert.deepEqual(pointsLost([{ id: 'x', weight: 0, score: 1 }]), []);
});

test('badRunShare finds the bad mode of a bimodal metric', () => {
  assert.equal(badRunShare([150, 160, 2500, 140, 2400], 600), 0.4);
  assert.equal(badRunShare([], 600), 0);
});

import { supportsLighthouse } from './stats.mjs';

test('Lighthouse needs Node 22.19 or later', () => {
  for (const v of ['18.20.0', '20.19.0', '22.18.0']) assert.equal(supportsLighthouse(v), false, v);
  for (const v of ['22.19.0', '24.0.0', '26.8.2']) assert.equal(supportsLighthouse(v), true, v);
});

test('isBimodal needs a real split, not values that straddle the threshold', () => {
  assert.equal(isBimodal([150, 160, 2500, 140, 2400], 600), true);
  assert.equal(isBimodal([580, 590, 620, 585, 610], 600), false);
  assert.equal(isBimodal([2500, 2400, 2600], 600), false);
  assert.equal(isBimodal([100, 120, 90], 600), false);
  assert.equal(isBimodal([], 600), false);
});
