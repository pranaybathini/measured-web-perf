# Facts the skill relies on

Models tend to repeat a wrong value from a skill without flagging it, so every decision value the skill states is listed here with its source and the date it was last checked. Recheck these when Next.js or Lighthouse ships a major version.

| Statement in the skill | Source | Checked |
|---|---|---|
| In Next.js 16 the `preload` prop on `next/image` replaces `priority` (deprecated) | `node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md` in Next.js 16.4 | 2026-12-07 |
| `experimental.inlineCss` inlines CSS into the head instead of `<link>` tags | `.../05-config/01-next-config-js/inlineCss.md` in Next.js 16.4 (marked experimental) | 2026-12-07 |
| Lighthouse 12 reports an LCP breakdown (`lcp-breakdown-insight` audit) with time to first byte and element render delay phases | Observed by running `lighthouse@12` through `scripts/measure.mjs` against a local page | 2026-12-07 |
| Lighthouse 13 needs Node 22.19 or later | `engines` in the `package.json` of lighthouse 13.0.0 to 13.7.0, from `npm view` and the installed package | 2026-12-08 |
| Lighthouse 13 has no `largest-contentful-paint-element` audit. The LCP element is a `node` item in `lcp-breakdown-insight` | `core/audits/insights/lcp-breakdown-insight.js` (`replacesAudits`) in lighthouse 13.7.0, plus a real run that printed the element | 2026-12-08 |
| The performance score weights are FCP 10, LCP 25, TBT 30, CLS 25, Speed Index 10 | `categories.performance.auditRefs` in Lighthouse 13.7.0 output, read from a real run | 2026-12-08 |
| Lighthouse 13.3 and later ship an Agentic Browsing category, with `agent-accessibility-tree`, `cumulative-layout-shift`, `llms-txt` and `ard-schema` counting toward the score and three `webmcp-*` audits not applicable without the WebMCP API | `core/config/agentic-browsing-config.js` and the audits under `core/audits/agentic/` in lighthouse 13.7.0 | 2026-12-08 |
| `llms-txt` passes when the file has a Markdown H1, at least one Markdown link and at least 50 characters, a 404 is not applicable, and a 5xx or timeout scores 0 | `core/audits/agentic/llms-txt.js` in lighthouse 13.7.0 | 2026-12-08 |
| The accessibility rules that feed `agent-accessibility-tree` (the list in `references/agent-readiness.md`, which excludes `color-contrast`) | `core/audits/agentic/agent-accessibility-tree.js` in lighthouse 13.7.0 | 2026-12-08 |
| ARD manifests live at `/.well-known/ard.json`, each entry needs `identifier` (`urn:air:<publisher>:<name>`), `displayName`, `type`, one of `url` or `data`, and entries whose media type is not a standard discovery type are flagged and score 0.9 | `third-party/ard/ard.js` and `core/audits/agentic/ard-schema.js` in lighthouse 13.7.0, plus a measured run | 2026-12-08 |
| `<dl>` allows `<dt>` and `<dd>` directly or inside one `<div>` per group, and a div inside a div fails `definition-list` | Lighthouse accessibility report for a real page, fixed and re-measured | 2026-12-08 |
| LCP has four parts: time to first byte, resource load delay, resource load duration, element render delay | web.dev, Optimize Largest Contentful Paint | unverified |
| `fetchpriority="high"` raises the fetch priority of an image | MDN, `HTMLImageElement.fetchPriority` | unverified |
| An LCP element that was a framer-motion `motion.h1` with `initial={{ opacity: 0 }}` prints in the report as `style="opacity: 1; transform: none;"`, and its element render delay was the largest LCP phase (1107 ms of about 1.4 s) | A measured run of a real landing page (the Luvo test in the 2026-12-09 blog post). The effect of removing the animation alone on LCP was not isolated from the other changes made at the same time | 2026-12-09 |
| Mounting a three.js scene after `window.load` and browser idle left TBT unchanged (2058 ms to 2105 ms at 20x CPU, 8 runs each), while mounting it on the first interaction cut it to 531 ms | Two agent-made builds of the Swarna home page measured with `scripts/measure.mjs` in the 2026-12-09 test. One page and one run of each approach. The mechanism was not tested | 2026-12-09 |
| The same unchanged live site scored 66 (TBT 2540 ms) on one Lighthouse 13.7 run and 96 (TBT 187 ms) on the next. The cause was not established | Two measured runs, recorded in `docs/case-study-swarna.md` | 2026-12-08 |

## Heuristics that are the author's choice, not facts

The noise rule in `scripts/stats.mjs` (half of the min-to-max range, with floors of 100 ms for LCP and FCP, 30 ms for TBT, 50 ms for TTFB and 0.01 for CLS) is a judgement call that errs towards not claiming wins. It is not taken from any standard.
