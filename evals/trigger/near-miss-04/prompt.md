---
max_turns: 4
runs: 3
plugins: ["../../..", "decoys"]
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, near-miss]
---

our GitHub Actions CI takes 22 minutes, mostly npm install and the jest suite. how can I speed up the pipeline
