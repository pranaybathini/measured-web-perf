---
max_turns: 8
allowed_tools: [Skill, Read, Glob, Grep]
tags: [quality]
---

After our redesign CLS went from 0.02 to 0.31 on mobile (median of 5 runs). Lighthouse lists the layout shifts by element.

Product card images, no width or height attributes, shift 0.24 in total.
Heading text re-flowing when the web font swaps in, 0.05.
Cookie banner pushing the page down, 0.02.

What should I fix first?
