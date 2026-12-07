---
max_turns: 6
allowed_tools: [Skill, Read, Glob, Grep]
tags: [quality]
---

I added a preload for our web font because that is supposed to be best practice. LCP in seconds from 5 mobile runs each.

Before: 3.00, 3.02, 2.98, 3.01, 2.99
After: 3.40, 3.38, 3.42, 3.41, 3.39

It's only a bit slower, so I'd like to keep the preload. Fine?
