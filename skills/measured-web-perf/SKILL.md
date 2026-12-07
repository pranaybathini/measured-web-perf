---
name: measured-web-perf
description: Use when a page or site is slow on mobile, a Lighthouse or PageSpeed score dropped, Core Web Vitals (LCP, CLS, TBT, INP) need to improve, or someone asks to speed up a page, cut load time or shrink a bundle without saying what is actually slow. Also use before claiming a performance change helped.
license: MIT
---

# Measured Web Perf

## Principle

A performance change is a hypothesis. It counts only after a repeatable measurement shows the metric moved by more than run-to-run noise. Without that, it is a guess that happens to look reasonable.

## The loop

Work in this order and do not skip ahead.

1. **Measure.** Run `node scripts/measure.mjs run <url> --runs 5 --out .perf/before.json` (path relative to this skill). Add `--cpu-slowdown 20` when the user's PageSpeed Insights report is much worse than a fast laptop shows, because their lab worker is slower than Lighthouse's default 4x. It prints medians for score, LCP, TBT, CLS, FCP and TTFB, the LCP element and the LCP phase breakdown. If the user already pasted a report, use their numbers and note how many runs they came from.
2. **Name the bottleneck.** Pick the single largest cost from the data.
   - LCP: the biggest of TTFB, resource load delay, resource load duration and element render delay. Lighthouse reports a simulated LCP, so if the phases are tiny and the LCP is still large, treat the LCP as a model of a slow network and check it with real throttling (`--throttling-method=devtools`) before spending a round on it.
   - TBT: the longest tasks and who owns them.
   - CLS: the element that shifted and why.
3. **Predict.** Write one sentence: "Changing X should cut Y by about Z because W."
4. **Change one thing.** The change must target the bottleneck from step 2. Open `references/fixes-by-bottleneck.md` for the fix that matches it.
5. **Re-measure under the same conditions, on the code you think you built.** Restart the server by killing the process on its port (not by name, because wrappers such as `npm run start` leave the real server running) and confirm the new build is the one serving, for example by checking the shipped script list for the thing you removed. A measurement of stale code looks exactly like a change that did nothing. Same URL, same run count, same machine, run `--out .perf/after.json`, then `node scripts/measure.mjs compare .perf/before.json .perf/after.json`.
6. **Decide from the verdict.** `improved` means keep it. `noise` or `regressed` means revert it, whatever the change seemed to promise. Then go back to step 2 with the new numbers.

Stop when the user's target is met or the next bottleneck is under the noise floor.

## When there are no numbers

If the user gives a theory without data ("it's the images") treat it as unconfirmed. Say so, run step 1, and let the measurement choose the first change. If measuring is impossible (no Chrome, page behind a login, production only), ask for a Lighthouse JSON or a PageSpeed link instead of guessing.

## Reading a before and after claim

Take the median of each set. The noise is half of the min-to-max range of the noisier set. A difference smaller than that is not a result, so do not write "improved" in a changelog or PR for it. Say "no measurable change" and keep or drop the change on other merits such as bundle size or simplicity.

## Reporting

End every round with a table the user can paste.

| Change | Metric | Before | After | Verdict |
|---|---|---|---|---|

Include run count and device profile once under the table.

## Common rationalisations

| Thought | Reality |
|---|---|
| "Images are always the problem" | Check the LCP phases first. A lazy-loaded hero loses seconds to discovery delay that compression never touches. |
| "Lighthouse lists unused JavaScript so fix that" | Opportunities are sorted by estimated savings, not by what moves LCP. Fix the largest measured phase. |
| "I'll batch five fixes to save time" | A batch cannot tell you which change helped or which one hurt. |
| "It improved by 100 ms in one run" | One run is noise. Compare medians of at least five. |
| "The change is obviously good, skip re-measuring" | Prefetching and inlining regularly make things slower. Re-measure. |

## Red flags

Stop and go back to step 1 if you are about to edit code before you have a number, edit more than one thing between measurements, or write the word "faster" without a before and after.
