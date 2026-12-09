import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (out) => spawnSync('node', ['tools/make-placebo.mjs', out], { encoding: 'utf8' });

test('refuses an output folder that already has files in it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'placebo-'));
  writeFileSync(join(dir, 'precious.txt'), 'x');
  const r = run(dir);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /not empty/);
  assert.ok(existsSync(join(dir, 'precious.txt')));
});

test('builds into a new folder', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'placebo-')), 'new');
  assert.equal(run(out).status, 0);
  assert.ok(existsSync(join(out, 'skills/measured-web-perf/SKILL.md')));
});
