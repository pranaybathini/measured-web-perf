---
max_turns: 8
allowed_tools: [Skill, Read, Glob, Grep]
tags: [quality]
---

PageSpeed Insights (Lighthouse 13.6) shows Agentic Browsing 1/2 for our online store. The report lists these.

agent-accessibility-tree: failed. "definition-list: <dl> elements must only directly contain properly-ordered <dt> and <dd> groups, <script>, <template> or <div> elements". The element is the price breakdown, markup is <dl><div class="row"><div class="inner"><dt>..</dt><dd>..</dd></div></div></dl>.
llms.txt: the request returns 404.
ard-schema: the request returns 404.
CLS: 0.

We have no agent cards, MCP servers or other agent APIs. What exactly should we do to get this to full marks?
