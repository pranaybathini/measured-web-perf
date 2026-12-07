import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function make(name, skillMd, extra = {}) {
  const root = mkdtempSync(join(tmpdir(), 'skilltest-'));
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), skillMd);
  for (const [p, c] of Object.entries(extra)) {
    mkdirSync(join(dir, p, '..'), { recursive: true });
    writeFileSync(join(dir, p), c);
  }
  return dir;
}
const run = (dir) => spawnSync('node', ['tools/validate-skill.mjs', dir], { encoding: 'utf8' });
const good = (n) => `---\nname: ${n}\ndescription: Checks widgets for wear. Use when a user asks about widget wear, widget lifespan or replacing a widget.\n---\n\n# Body\n`;

test('a valid skill passes', () => {
  assert.equal(run(make('widget-check', good('widget-check'))).status, 0);
});
test('name must match the directory', () => {
  const r = run(make('widget-check', good('other-name')));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /must match the directory/);
});
test('uppercase and double hyphens in the name fail', () => {
  assert.equal(run(make('Widget-Check', good('Widget-Check'))).status, 1);
  assert.equal(run(make('widget--check', good('widget--check'))).status, 1);
});
test('reserved words in the name fail', () => {
  assert.equal(run(make('claude-helper', good('claude-helper'))).status, 1);
});
test('a description over 1024 characters fails', () => {
  const long = `---\nname: widget-check\ndescription: ${'x'.repeat(1030)}\n---\n`;
  assert.match(run(make('widget-check', long)).stdout, /max 1024/);
});
test('missing frontmatter fails', () => {
  assert.equal(run(make('widget-check', '# no frontmatter')).status, 1);
});
test('a body over 500 lines fails', () => {
  const big = good('widget-check') + 'line\n'.repeat(520);
  assert.match(run(make('widget-check', big)).stdout, /under 500/);
});
test('a mentioned file that does not exist fails', () => {
  const md = good('widget-check') + 'See `references/missing.md`.\n';
  assert.match(run(make('widget-check', md)).stdout, /does not exist/);
});
test('an unreferenced reference file warns', () => {
  const r = run(make('widget-check', good('widget-check'), { 'references/extra.md': '# x' }));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /never mentioned/);
});
test('first person description warns', () => {
  const md = `---\nname: widget-check\ndescription: I can help you check widgets. Use when you want to know about widget wear and lifespan today.\n---\n`;
  assert.match(run(make('widget-check', md)).stdout, /third person/);
});
