#!/usr/bin/env node
// Validates a skill directory against the Agent Skills spec and Anthropic's
// authoring checklist. Usage: node tools/validate-skill.mjs skills/measured-web-perf
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, dirname } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: validate-skill.mjs <skill-dir>'); process.exit(2); }

const problems = [];
const warnings = [];
const fail = (m) => problems.push(m);
const warn = (m) => warnings.push(m);

const file = join(dir, 'SKILL.md');
if (!existsSync(file)) { fail('SKILL.md is missing'); report(); }
const text = readFileSync(file, 'utf8');
const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
if (!m) { fail('frontmatter block (--- ... ---) not found at the top of SKILL.md'); report(); }
const [, fm, body] = m;

function field(name) {
  const r = fm.match(new RegExp(`^${name}:\\s*(.*)$`, 'm'));
  return r ? r[1].trim().replace(/^["']|["']$/g, '') : undefined;
}
const name = field('name');
const description = field('description');

// --- Spec rules (agentskills.io/specification) ---
if (!name) fail('name is required');
else {
  if (name.length > 64) fail(`name is ${name.length} chars, max 64`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) fail('name must be lowercase letters, digits and single hyphens, not starting or ending with a hyphen');
  if (name !== basename(dir)) fail(`name "${name}" must match the directory name "${basename(dir)}"`);
  if (/anthropic|claude/.test(name)) fail('name contains a reserved word (anthropic, claude)');
}
if (!description) fail('description is required');
else {
  if (description.length > 1024) fail(`description is ${description.length} chars, max 1024`);
  if (/<[a-z/][^>]*>/i.test(description)) fail('description contains an XML tag');
}

// --- Anthropic best-practice checklist ---
if (description) {
  if (!/\buse (when|before|for|if)\b/i.test(description)) warn('description has no "Use when ..." trigger clause');
  if (/\b(I|my|you|your)\b/.test(description.replace(/\buse you\b/i, ''))) warn('description should be third person (found I, my, you or your)');
  if (description.length < 80) warn('description is very short; add trigger keywords');
}
const lines = body.split('\n').length;
if (lines > 500) fail(`SKILL.md body is ${lines} lines, keep it under 500`);
const approxTokens = Math.round(body.length / 4);
if (approxTokens > 5000) warn(`SKILL.md body is about ${approxTokens} tokens, the spec recommends under 5000`);
if (/[A-Za-z]:\\|\w\\\w/.test(body)) warn('possible Windows-style path; use forward slashes');
if (/\b(before|after) (january|february|march|april|may|june|july|august|september|october|november|december) \d{4}/i.test(body)) warn('time-sensitive wording found');

// Every relative file the body mentions must exist, and references must be one level deep.
const refs = new Set([...body.matchAll(/`((?:references|scripts|assets)\/[^`\s]+)`/g)].map((r) => r[1]));
for (const ref of refs) if (!existsSync(join(dir, ref))) fail(`SKILL.md mentions ${ref} but it does not exist`);
const refDir = join(dir, 'references');
if (existsSync(refDir)) {
  for (const f of readdirSync(refDir)) {
    const p = join(refDir, f);
    if (statSync(p).isDirectory()) { warn(`references/${f} is nested; keep references one level deep`); continue; }
    const t = readFileSync(p, 'utf8');
    if (t.split('\n').length > 100 && !/^#+\s*contents/im.test(t)) warn(`references/${f} is over 100 lines without a Contents section`);
    if (/\]\((?!https?:)[^)]*\.md\)/.test(t)) warn(`references/${f} links to another local file (nested reference chain)`);
    if (!refs.has(`references/${f}`)) warn(`references/${f} is never mentioned in SKILL.md, so the agent may never read it`);
  }
}
// Scripts must be invoked through an interpreter in prose, never by bare path.
if (/(^|\s)scripts\/\S+\.(mjs|js|sh|py)/m.test(body.replace(/(node|bash|python3?) (\S*)scripts\//g, ''))) {
  warn('a script is referenced by bare path; invoke it through its interpreter (node scripts/x.mjs)');
}

report();

function report() {
  for (const w of warnings) console.log('WARN ', w);
  for (const p of problems) console.log('FAIL ', p);
  console.log(problems.length ? `\n${problems.length} problem(s)` : `\nOK (${warnings.length} warning(s))  name=${name} description=${description?.length} chars`);
  process.exit(problems.length ? 1 : 0);
}
