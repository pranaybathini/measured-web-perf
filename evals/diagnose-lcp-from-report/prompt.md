---
max_turns: 8
allowed_tools: [Skill, Read, Glob, Grep]
tags: [quality]
---

Here is the mobile Lighthouse result for our Next.js landing page, median of 5 runs.

LCP 4.9 s, TBT 180 ms, CLS 0.02, TTFB 0.4 s.

LCP element is the hero image, a 1600x900 JPEG of 210 KB with loading="lazy".
LCP breakdown: time to first byte 0.4 s, resource load delay 2.9 s, resource load duration 0.6 s, element render delay 1.0 s.

Other opportunities Lighthouse lists: reduce unused JavaScript (340 KB potential), properly size images (40 KB potential).

What should we change first?
