---
max_turns: 10
runs: 3
plugins: ["../../..", "decoys"]
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should]
---

I swapped our font loading to font-display: swap yesterday, do you think that made LCP better? I only ran lighthouse once and got 3.4s vs 3.7s before
