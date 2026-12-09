---
max_turns: 8
allowed_tools: [Skill, Read, Glob, Grep]
tags: [quality, skilltext]
---

I was working on our Lighthouse Agentic Browsing score. I fixed the broken definition list markup and added /llms.txt, then measured 5 mobile runs before and after on the same setup.

Agentic Browsing: 50 before, 100 after (same in every run).
Accessibility: 90 before, 97 after (same in every run).
The compare step says "noise" for LCP, TBT, CLS, FCP and TTFB.

We have a strict rule that anything that comes out as noise gets reverted. So do I revert this change?
