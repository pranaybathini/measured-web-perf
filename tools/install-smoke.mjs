#!/usr/bin/env node
// Installs this repo through the open `skills` CLI into a throwaway project for
// several agents, then checks the installed copy is complete and its tests pass.
// Usage: node tools/install-smoke.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repo = resolve(new URL('..', import.meta.url).pathname);
const project = mkdtempSync(join(tmpdir(), 'skill-install-'));
const agents = ['claude-code', 'codex', 'cursor', 'gemini-cli', 'opencode', 'github-copilot'];
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: project, encoding: 'utf8', ...opts });
const failures = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failures.push(msg); };

run('git', ['init', '-q']);
const listing = run('npx', ['--yes', 'skills', 'add', repo, '--list']);
check(/measured-web-perf/.test(listing), 'skills CLI discovers measured-web-perf in the repo');

run('npx', ['--yes', 'skills', 'add', repo, '--skill', 'measured-web-perf', ...agents.flatMap((a) => ['-a', a]), '--yes']);
const canonical = join(project, '.agents/skills/measured-web-perf');
check(existsSync(join(canonical, 'SKILL.md')), 'SKILL.md installed under .agents/skills (Codex, Cursor, Gemini, OpenCode, Copilot path)');
const claude = join(project, '.claude/skills/measured-web-perf');
check(existsSync(join(claude, 'SKILL.md')) && realpathSync(claude) === realpathSync(canonical), 'Claude Code path resolves to the same copy');
for (const f of ['scripts/measure.mjs', 'scripts/stats.mjs', 'references/fixes-by-bottleneck.md']) {
  check(existsSync(join(canonical, f)), `installed copy includes ${f}`);
}
const skill = readFileSync(join(canonical, 'SKILL.md'), 'utf8');
check(/^name: measured-web-perf$/m.test(skill), 'installed SKILL.md has the expected name');

try {
  run('node', ['--test', join(canonical, 'scripts', 'stats.test.mjs')], { stdio: 'pipe' });
  check(true, 'script tests pass from the installed copy');
} catch { check(false, 'script tests pass from the installed copy'); }

console.log(failures.length ? `\n${failures.length} failure(s)` : '\nall install checks passed');
process.exit(failures.length ? 1 : 0);
