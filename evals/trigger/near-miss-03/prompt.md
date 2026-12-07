---
max_turns: 4
runs: 3
plugins: ["../../..", "decoys"]
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, near-miss]
---

The /orders endpoint p99 latency is 1.8s in Datadog, mostly in a Postgres query with a seq scan. how do I add the right index?
