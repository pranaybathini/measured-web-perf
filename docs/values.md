# Facts the skill relies on

Models tend to repeat a wrong value from a skill without flagging it, so every decision value the skill states is listed here with its source and the date it was last checked. Recheck these when Next.js or Lighthouse ships a major version.

| Statement in the skill | Source | Checked |
|---|---|---|
| In Next.js 16 the `preload` prop on `next/image` replaces `priority` (deprecated) | `node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md` in Next.js 16.4 | 2026-12-07 |
| `experimental.inlineCss` inlines CSS into the head instead of `<link>` tags | `.../05-config/01-next-config-js/inlineCss.md` in Next.js 16.4 (marked experimental) | 2026-12-07 |
| Lighthouse 12 reports an LCP breakdown (`lcp-breakdown-insight` audit) with time to first byte and element render delay phases | Observed by running `lighthouse@12` through `scripts/measure.mjs` against a local page | 2026-12-07 |
| LCP has four parts: time to first byte, resource load delay, resource load duration, element render delay | web.dev, Optimize Largest Contentful Paint | unverified |
| `fetchpriority="high"` raises the fetch priority of an image | MDN, `HTMLImageElement.fetchPriority` | unverified |

## Heuristics that are the author's choice, not facts

The noise rule in `scripts/stats.mjs` (half of the min-to-max range, with floors of 100 ms for LCP and FCP, 30 ms for TBT, 50 ms for TTFB and 0.01 for CLS) is a judgement call that errs towards not claiming wins. It is not taken from any standard.
