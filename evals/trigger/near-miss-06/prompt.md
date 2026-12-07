---
max_turns: 4
runs: 3
plugins: ["../../..", "decoys"]
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, near-miss]
---

Docker image for our node service is 1.4GB, want to shrink it with multi-stage builds
