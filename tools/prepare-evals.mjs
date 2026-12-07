#!/usr/bin/env node
// `claude plugin eval` only loads extra plugins that sit inside the case
// directory, and it rejects symlinks. This copies the shared decoy skills from
// evals/fixtures/decoys into every trigger case. The copies are git-ignored.
import { cpSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const src = 'evals/fixtures/decoys';
const root = 'evals/trigger';
let n = 0;
for (const c of readdirSync(root, { withFileTypes: true })) {
  if (!c.isDirectory()) continue;
  const dest = join(root, c.name, 'decoys');
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
  n++;
}
console.log(`copied decoys into ${n} cases`);
