---
name: measured-web-perf
description: Use when a page or site is slow on mobile, a Lighthouse or PageSpeed score dropped, Core Web Vitals (LCP, CLS, TBT, INP) need to improve, the Agentic Browsing or AI agent readiness score is low, or someone asks to speed up a page, cut load time or shrink a bundle without saying what is actually slow. Also use before claiming a performance change helped.
license: MIT
---

# Measured Web Perf

## Principle

A performance change is a hypothesis. It counts only after a repeatable measurement shows the metric moved by more than run-to-run noise. Without that, it is a guess that happens to look reasonable.

## The loop

Work in this order and do not skip ahead.

1. **Measure.** Run `node scripts/measure.mjs run <url> --runs 5 --out .perf/before.json` (path relative to this skill). Add `--cpu-slowdown 20` when the user's PageSpeed Insights report is much worse than a fast laptop shows, because their lab worker is slower than Lighthouse's default 4x. It prints medians for score, LCP, TBT, CLS, FCP and TTFB, the LCP element and the LCP phase breakdown. If the user already pasted a report, use their numbers and note how many runs they came from.
2. **Name the bottleneck.** The script prints performance points lost by metric (weights are TBT 30, LCP 25, CLS 25, FCP 10, Speed Index 10). Pick the metric at the top of that list, then the single largest cost inside it.
   - LCP: the biggest of TTFB, resource load delay, resource load duration and element render delay. When element render delay is the biggest and the printed LCP element carries an inline `opacity` or `transform` style, check its component for an entry animation that starts it hidden (a framer-motion `initial` with `opacity: 0`), because the element cannot paint until JavaScript has run and bundle size is then not the first cost. Lighthouse reports a simulated LCP, so if the phases are tiny and the LCP is still large, treat the LCP as a model of a slow network and check it with real throttling (`--real-throttling`) before spending a round on it. If real throttling gives a much lower LCP, say that the simulated figure is probably overstating it, and that PageSpeed's score will still use the simulated one.
   - TBT: the longest tasks and who owns them.
   - CLS: the element that shifted and why.
3. **Predict.** Write one sentence: "Changing X should cut Y by about Z because W."
4. **Change one thing.** The change must target the bottleneck from step 2. Open `references/fixes-by-bottleneck.md` for the fix that matches it.
5. **Re-measure under the same conditions, on the code you think you built.** Restart the server by killing the process on its port (not by name, because wrappers such as `npm run start` leave the real server running) and confirm the new build is the one serving, for example by checking the shipped script list for the thing you removed. A measurement of stale code looks exactly like a change that did nothing. Same URL, same run count, same machine, run `--out .perf/after.json`, then `node scripts/measure.mjs compare .perf/before.json .perf/after.json`.
6. **Decide from the verdict.** `improved` means keep it. `noise` or `regressed` means revert it, whatever the change seemed to promise. Then go back to step 2 with the new numbers.

Stop when the user's target is met or the next bottleneck is under the noise floor.

## When asked for a plan

A plan has two parts.

1. **This round**, in full: the bottleneck, the prediction, the one change and how to re-measure it.
2. **Candidates after re-measuring**: each remaining cost as a name and its measured size, one line each. Their fixes are chosen from the new numbers, so the plan stops here.

## Reaching 90 or higher

- **Bimodal results.** The median is the typical run, but a metric can land in two separate modes. The same unchanged page scored 66 on one Lighthouse run and 96 on the next, with Total Blocking Time at 2540 ms on one and 187 ms on the other. The script warns when TBT splits into a good group and a bad group across runs. Do not call a fix real because the median moved. Find out why the runs disagree, using five or more runs and the worst ones, and call it fixed only when the bad mode is gone. The cause of the swings was not established.
- **100 is not always reachable.** Third-party tags the owner will not remove, unoptimisable media and heavy frameworks cap some pages. Say what caps the page and what removing it would cost. Do not promise a perfect score, and stop at the point where the next change is under the noise floor.
- **Do not hide content to move a number.** Deferring work until first input is fair for things nobody needs before interacting (an optional 3D scene whose poster image is already showing). It is not fair for content a visitor needs, and breaking or removing functionality to reach a score is not a fix.

## Agent readiness

The measure script also reports the Agentic Browsing category. Read `references/agent-readiness.md` when it is below 100 or the user asks about AI agents. The short version is to fix failing accessibility rules, serve a valid `/llms.txt`, and not publish an ARD manifest or WebMCP unless the site really has agent resources, because those cost points instead of earning them.

## When there are no numbers

If the user gives a theory without data ("it's the images") treat it as unconfirmed. Say so, run step 1, and let the measurement choose the first change. If measuring is impossible (no Chrome, page behind a login, production only), ask for a Lighthouse JSON or a PageSpeed link instead of guessing.

## Reading a before and after claim

Take the median of each set. The median is the typical run, so if the runs in a set disagree widely (the script warns when TBT splits into a good group and a bad group), investigate that before writing "improved". The noise is half of the min-to-max range of the noisier set. A difference smaller than that is not a result, so do not write "improved" in a changelog or PR for it. Say "no measurable change" and keep or drop the change on other merits such as bundle size or simplicity.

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
| "Add an ard.json and WebMCP to be thorough about agents" | Without real agent resources they cost points or do nothing. Fix the accessibility tree and add llms.txt instead. |
| "The score is 96 now so it is fixed" | One run is not the distribution. Check that the bad mode is gone across five runs. |

## Red flags

Stop and go back to step 1 if you are about to edit code before you have a number, edit more than one thing between measurements, or write the word "faster" without a before and after.
