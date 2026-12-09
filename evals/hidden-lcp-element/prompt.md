---
max_turns: 8
allowed_tools: [Skill, Read, Glob, Grep]
tags: [quality]
---

Mobile Lighthouse for our app's landing page, median of 5 runs on Lighthouse 13.7 at 4x CPU slowdown. Performance 78. Points lost are LCP 23, FCP 1, everything else 0.

LCP is 6.1 s. The LCP element is the main headline, `<h1 class="text-5xl font-semibold" style="opacity: 1; transform: none;">`. It is a React component that uses framer-motion.

LCP phases of the last run, in ms. Time to first byte 307. Resource load delay 0. Resource load duration 0. Element render delay 4700.

The JavaScript bundle for the page is big, about 600 KB, and someone on the team wants to start by splitting it. Give me the plan for the first round.
