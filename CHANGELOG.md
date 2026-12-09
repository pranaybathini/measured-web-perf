# Changelog

## 0.1.0 (unreleased)

First version.

- A measure, change one thing, re-measure loop for Lighthouse and Core Web Vitals work, with a plan format that decides one round at a time.
- `measure.mjs run` reports medians and spread, category scores, points lost by metric, failing audits and the LCP element. It uses Lighthouse 13.7.0, needs Node 22.19 or later and keeps Chrome's sandbox on unless `--no-sandbox` is given.
- `measure.mjs compare` gives a verdict only for two sets of at least five runs measured under the same conditions.
- Guidance on the Lighthouse Agentic Browsing score, with an `llms.txt` template.
