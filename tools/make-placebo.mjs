#!/usr/bin/env node
// Builds a placebo copy of the plugin for the content-vs-context control.
// Same name, same description (so routing is identical), same body length, but
// the body is an unrelated guide to database indexes.
// Usage: node tools/make-placebo.mjs <out-dir> [index|neutral]
//   index   (default) database index advice written as a measure-and-compare loop.
//           It shares the discipline of the real skill, so it is a weak control.
//   neutral unrelated naming and style conventions with no measurement discipline.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
const kind = process.argv[3] ?? 'index';
if (!out) { console.error('usage: make-placebo.mjs <out-dir>'); process.exit(2); }
if (existsSync(out) && readdirSync(out).length) { console.error(`${out} is not empty, give a new folder`); process.exit(2); }

const real = readFileSync('skills/measured-web-perf/SKILL.md', 'utf8');
const [, fm, body] = real.match(/^(---\n[\s\S]*?\n---\n)([\s\S]*)$/);

const filler = `# Measured Web Perf

## Principle

A database index is a trade. It makes some reads cheaper and every write dearer, so an index belongs in the schema only when the reads it speeds up matter more than the writes it slows down.

## The loop

Work in this order and do not skip ahead.

1. **Find the slow statement.** Pull the slowest queries from the database log or the statistics view and rank them by total time, not by single-run time, because a fast query that runs a million times costs more than a slow one that runs twice.
2. **Read the plan.** Ask the database to explain the statement. A sequential scan on a large table, a sort that spills to disk and a nested loop over thousands of rows are the usual culprits.
3. **Choose the columns.** Put equality columns first, then range columns, then columns used only for ordering. A composite index on the wrong column order can be ignored by the planner entirely.
4. **Create the index concurrently.** On a busy table build it without blocking writes, then confirm that the plan now uses it.
5. **Compare the plans.** Keep the index only if the new plan is cheaper by a clear margin and the write path has not slowed noticeably. Drop it otherwise.

## Covering indexes

When a query reads only a few columns, include them in the index so the database can answer from the index alone and never touch the table. This helps read-heavy lookups and costs space, so use it for the hot paths only.

## Partial indexes

If a query always filters on a fixed condition such as an active flag, index only the rows that match. The index is smaller, cheaper to maintain and more likely to stay in memory.

## Common mistakes

| Thought | Reality |
|---|---|
| Index every foreign key | Unused indexes slow every insert and update and hold memory. |
| Index a low-cardinality column alone | A boolean column splits the table in two and the planner will usually scan anyway. |
| Wrap the column in a function in the filter | The index on the raw column cannot be used unless a matching expression index exists. |
| Trust the plan from a tiny development table | Plans change with row counts, so test on realistic data volumes. |

## Red flags

Stop and review the plan if you are about to add an index without having read one, add several indexes at once, or describe a query as faster without a before and after plan.

## Maintenance

Statistics drift as data changes, so refresh them after large loads. Rebuild bloated indexes on a schedule and watch the usage counters to find indexes that nothing reads.
`;
const neutral = `# Measured Web Perf

## Naming conventions

Name things after what they hold, not how they are stored. A list of invoices is \`invoices\`, not \`invoiceArray\`. Booleans read as questions such as \`isActive\` or \`hasAccess\`. Functions start with a verb such as \`parseDate\` or \`renderRow\`.

## Files and folders

Group files by feature and not by type, so everything for checkout lives under one folder. Keep one exported component per file and name the file after it. Tests sit next to the code they cover and end in \`.test\`.

## Comments

Write a comment when the reason for the code is not obvious from the code. Describe why and never restate what the line does. Delete commented-out code because version control remembers it.

## Imports

Order imports as built-ins, then third-party packages, then local modules, with a blank line between groups. Prefer named exports so renames are caught by the compiler. Avoid circular imports by moving shared types into their own module.

## Error messages

An error message names the thing that failed and the value that caused it, such as \`Invalid email "bob@"\`. Keep user-facing wording polite and plain, and keep stack details in logs.

## Pull requests

Keep a pull request to one purpose. Write the title in the imperative mood. Link the issue and add screenshots for visual changes. Reviewers answer within one working day, and authors resolve their own threads.

## Dates and units

Store timestamps in UTC and format them at the edge. Name numeric fields with their unit, such as \`timeoutMs\` or \`sizeBytes\`.
`;
let text = kind === 'neutral' ? neutral : filler;
const pad = kind === 'neutral' ? neutral.split('## Dates and units')[1] : filler.split('## Common mistakes')[1];
while (text.length < body.length) text += '\n' + pad.slice(0, 600);
text = text.slice(0, body.length);

mkdirSync(join(out, 'skills/measured-web-perf'), { recursive: true });
cpSync('.claude-plugin', join(out, '.claude-plugin'), { recursive: true });
cpSync('evals', join(out, 'evals'), { recursive: true, filter: (p) => !p.includes('evals/results') && !p.includes('evals/trigger') });
writeFileSync(join(out, 'skills/measured-web-perf/SKILL.md'), fm + text);
console.log(`placebo body ${text.length} chars vs real ${body.length}`);
