import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const skillName = readFileSync('skills/measured-web-perf/SKILL.md', 'utf8').match(/^name: (.+)$/m)[1];

const plugins = ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json'];

test('every plugin manifest has the same name and version as package.json', () => {
  const pkg = json('package.json');
  for (const p of plugins) {
    const m = json(p);
    assert.equal(m.name, skillName, `${p} name`);
    assert.equal(m.version, pkg.version, `${p} version`);
  }
});

test('every plugin manifest points at a skills directory that holds the skill', () => {
  for (const p of plugins) {
    const dir = json(p).skills.replace(/^\.\//, '').replace(/\/$/, '');
    assert.ok(existsSync(`${dir}/${skillName}/SKILL.md`), `${p} skills path "${dir}"`);
  }
});

test('marketplace entries match the plugin name and version', () => {
  const pkg = json('package.json');
  const claude = json('.claude-plugin/marketplace.json').plugins[0];
  const agents = json('.agents/plugins/marketplace.json').plugins[0];
  for (const e of [claude, agents]) {
    assert.equal(e.name, skillName);
    assert.equal(e.version, pkg.version);
  }
});

test('the README names the real install commands', () => {
  const readme = readFileSync('README.md', 'utf8');
  assert.match(readme, /npx skills add pranaybathini\/measured-web-perf/);
  assert.match(readme, /\/plugin marketplace add pranaybathini\/measured-web-perf/);
});
