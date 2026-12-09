# Case study: a slow storefront

A demo jewellery storefront (Next.js 16, React 19, three.js) scored 48 on mobile PageSpeed Insights, with a total blocking time of 34 seconds. This is what the loop found, including a mistake.

## Measure

Three Lighthouse runs of the live site on a fast laptop gave a median TBT of 174 ms with one 2.2 s outlier. PageSpeed's worker is much slower, so the loop could not reproduce the report until the CPU slowdown was raised. At 30x the same page scored 45 with TBT 5.7 s, and the cost scaled roughly linearly with the slowdown, so there was one cause rather than a pathology that only appears sometimes.

## Name the bottleneck

At a 20x slowdown (5 runs) the baseline was score 59, LCP 4062 ms, TBT 2166 ms. The largest script on the page was a 1 MB chunk (279 KB transferred) containing three.js and drei. Script evaluation of that chunk was the biggest single cost, ahead of React itself.

## Change and re-measure

| Round | Change | Result |
|---|---|---|
| 1 | Mount the 3D hero scene only after the first scroll, touch or key press | TBT 2103 to 279 ms, no change to LCP |
| 2 | Replace `next/dynamic` with a plain `import()` in that handler | Looked like no change, but see below |
| 3 | Move `useReducedMotion` out of the file that imports three.js | three.js leaves the home page entirely |

Final, measured cleanly on a fresh server at 20x with 5 runs per arm: score 59 to 82, TBT 2166 ms to 260 ms, LCP unchanged at about 4.06 s.

## The mistake

Rounds 2 and 3 first appeared to do nothing, with identical LCP and the three.js chunk still in the page. The cause was a stale server. Stopping `next start` by name killed the npm wrapper but not the `next-server` process, so the old build kept answering on the same port and several "after" measurements were of old code. A browser check that the deferred scene mounted exposed it, because requests for files from the previous build were failing. The numbers above were all re-taken after killing the process by port and confirming the build ID and script list. The skill now says to do this.

## The result that did not move

LCP stayed near 4 s in Lighthouse's simulation even though transferred bytes fell by 38 percent. With real throttling (slow 4G and 4x CPU applied in the browser) the same build measured LCP 1.78 s, TBT 12 ms and a score of 99, and the observed LCP on the unthrottled run was 93 ms. So the 4 s is the simulation's pessimistic model, and PageSpeed Insights, which uses that simulation, may keep reporting a high LCP regardless. The unchanged build was not measured under real throttling, so the real before and after for LCP is unknown.

## Not verified

- Production behaviour after a deploy. All numbers come from a local production build.
- The effect on real visitors, since PageSpeed shows no field data for this site.
- Whether visitors who only look at the hero and never scroll miss anything. They see the poster image of the same piece, but the 3D drag interaction needs a first scroll or touch.

## Round two: what a score of 100 needs

The follow-up question was whether the skill could take any site to 90 or 100 and whether it covered agent readiness. Three things came out of trying.

**The script was measuring the wrong model.** It pinned Lighthouse 12, while PageSpeed Insights runs 13.x. On the same local build Lighthouse 12 simulated an LCP of about 4 s and Lighthouse 13.7 simulated 1.5 s. The script now uses Lighthouse 13 so its numbers match what PageSpeed reports.

**One run is not a score.** The unchanged live site scored 66 (TBT 2540 ms) on one Lighthouse 13.7 run and 96 (TBT 187 ms) on the next. Total Blocking Time swung between two modes, and the cause was not established (one guess is the timing of heavy tasks relative to Lighthouse's measurement window, which was not tested), so PageSpeed's single run of 48 was one draw from a wide distribution. The script now warns when runs disagree and ranks where points are being lost, so effort goes to the metric that costs the most.

**Agent readiness is mostly accessibility.** The Agentic Browsing score on the test site went from 50 to 100.

| Step | Agentic Browsing | Accessibility |
|---|---|---|
| Before | 50 | 90 |
| Fix the nested `<dl>` that broke `agent-accessibility-tree`, add `/llms.txt`, add an ARD manifest (done together, so the individual effect was not measured) | 98 | 97 |
| Remove the ARD manifest | 100 | 97 |

The ARD manifest was a mistake worth keeping in the record. It lists agent resources (agent cards, MCP server cards, skills) and a storefront has none, so the entries used ordinary web page types and Lighthouse flagged them (score 0.9). Without a manifest the audit is not applicable and costs nothing. The skill now says not to publish one unless the site really has agent resources.

Final state of the test site, local production build, Lighthouse 13.7 (performance 3 to 5 runs per setting): performance about 100 at the default throttling and 95 (range 88 to 96) at a 20x CPU slowdown, accessibility 97, best practices 100, SEO 100, agentic browsing 100. Accessibility stays at 97 because 54 elements fail colour contrast, which is a design decision and is not part of the agent accessibility tree.

Two other sites were measured without changes to check the script generalises. A personal portfolio scored 100 in all five categories. A heavy third-party news page scored 65 for performance and 48 for agentic browsing, and the script named LCP as the top cost (14 points), warned about a spread of more than 3 seconds, and listed the failing audits. Whether following the skill would take that page to 90 was not tested.
