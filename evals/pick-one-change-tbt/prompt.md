---
max_turns: 8
allowed_tools: [Skill, Read, Glob, Grep]
tags: [quality]
---

Mobile Lighthouse for our homepage, median of 5 runs. Total blocking time is 950 ms.

Main-thread breakdown of the long tasks, by owner.
Chat widget script (third party, loads at startup) 520 ms.
Hydration of the large client bundle 260 ms.
Analytics tag 90 ms.
Everything else 80 ms.

Give me the plan to fix this.
