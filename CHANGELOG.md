# Changelog

## 0.2.0 - 2026-12-10

- The repo is now also a GitHub Action. It measures a URL, and with `baseline-url` it fails the step when LCP, TBT, CLS or FCP regresses by more than run-to-run noise.
- TTFB is shown in the action's comparison but never fails it. A real run comparing one page with itself reported 25 ms against 159 ms.

## 0.1.1 - 2026-12-09

Found by testing the skill as a stranger on two real sites against the same agent with no skill (see `docs/testing.md`).

- The skill now tells the agent to check for an entry animation that starts the LCP element hidden (a framer-motion `initial` with `opacity: 0`) when element render delay is the biggest phase and the LCP element carries an inline `opacity` or `transform` style. Before this, an agent on a real landing page went after bundle size and missed a headline that stayed invisible until hydration. The new `hidden-lcp-element` eval passed 2 of 3 runs before the change and 6 of 6 after.
- `measure.mjs run` prints a hint with the same advice when those two conditions hold, and has tests for when it does and does not appear.
- The TBT reference says that deferring a 3D scene only to load or idle does not take it out of Lighthouse's window. On one page the idle version left TBT at 2105 ms and the first interaction version reached 531 ms.

## 0.1.0 - 2026-12-09

First version.

- A measure, change one thing, re-measure loop for Lighthouse and Core Web Vitals work, with a plan format that decides one round at a time.
- `measure.mjs run` reports medians and spread, category scores, points lost by metric, failing audits and the LCP element. It uses Lighthouse 13.7.0, needs Node 22.20 or later and keeps Chrome's sandbox on unless `--no-sandbox` is given.
- `measure.mjs compare` gives a verdict only for two sets of at least five runs measured under the same conditions.
- Guidance on the Lighthouse Agentic Browsing score, with an `llms.txt` template.
