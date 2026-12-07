# measured-web-perf

An agent skill that makes web performance work evidence-first. The agent measures, finds the one biggest bottleneck, changes one thing, measures again and keeps the change only if it beats run-to-run noise.

[![ci](https://github.com/pranaybathini/measured-web-perf/actions/workflows/ci.yml/badge.svg)](https://github.com/pranaybathini/measured-web-perf/actions/workflows/ci.yml)
![license](https://img.shields.io/badge/license-MIT-blue)
![spec](https://img.shields.io/badge/Agent%20Skills-spec%20compliant-green)

## Why

Ask an agent to "make my site faster" and it will usually apply a plausible list of fixes (compress images, lazy-load, defer scripts) without checking that any of them mattered. Some of those changes make things slower. This skill replaces the list with a loop that needs a number before and after every change.

## Install

The skill follows the open [Agent Skills](https://agentskills.io/specification) format, so one command installs it into most coding agents.

```bash
npx skills add pranaybathini/measured-web-perf
```

That lets you pick the agents. To target them directly add `-a`, for example `-a claude-code -a codex -a cursor`. Add `-g` to install for every project instead of the current one. The repo is private for now, so the command needs a GitHub login that can read it.

| Agent | Command |
|---|---|
| Any agent (skills CLI) | `npx skills add pranaybathini/measured-web-perf` |
| Claude Code (plugin) | `/plugin marketplace add pranaybathini/measured-web-perf` then `/plugin install measured-web-perf@measured-web-perf` |
| Claude Code (local checkout) | `claude --plugin-dir /path/to/measured-web-perf` |
| Codex | `codex plugin marketplace add pranaybathini/measured-web-perf` |
| Cursor, Gemini CLI, OpenCode, Copilot | `npx skills add pranaybathini/measured-web-perf -a cursor -a gemini-cli -a opencode -a github-copilot` |
| Anything else | Copy `skills/measured-web-perf/` into the agent's skills folder |

`tools/install-smoke.mjs` checks the skills CLI route for six agents on every push. The Claude plugin files are checked with `claude plugin validate`. The Codex and Cursor manifests follow the shape used by other published plugins but have not been installed through those tools.

Measuring needs Node 18 or later and Chrome. Lighthouse is fetched with `npx` on first use.

## How it works

1. **Measure.** Five mobile Lighthouse runs, reported as medians with the spread.
2. **Name the bottleneck.** The largest LCP phase, the longest task or the element that shifted.
3. **Predict.** One sentence on what the change should do and why.
4. **Change one thing.**
5. **Re-measure** under identical conditions.
6. **Decide.** `improved` keeps the change. `noise` or `regressed` reverts it.

A change counts as `improved` only when the median moves by more than half the min-to-max range of the noisier set, and by at least a per-metric floor (100 ms for LCP and FCP, 30 ms for TBT, 50 ms for TTFB and 0.01 for CLS).

### Example

```text
$ node skills/measured-web-perf/scripts/measure.mjs run http://localhost:3000 --runs 5 --out .perf/before.json
score   54
LCP     4912 ms   (spread ±140 ms)
LCP element: <img class="hero" loading="lazy" ...>
LCP phases (last run, ms):
  Time to first byte           410
  Resource load delay          2880
  Resource load duration       610
  Element render delay         990

# the biggest phase is load delay on a lazy-loaded hero, so remove loading="lazy" and preload it
$ node skills/measured-web-perf/scripts/measure.mjs run http://localhost:3000 --runs 5 --out .perf/after.json
$ node skills/measured-web-perf/scripts/measure.mjs compare .perf/before.json .perf/after.json
metric  before      after       change      needs     call
LCP     4912 ms     2310 ms     -2602 ms    ±140 ms   improved
```

The numbers above illustrate the output format. They are not a recorded run.

## What is in the box

```
skills/measured-web-perf/
  SKILL.md                            the loop, rationalisation table and red flags
  references/fixes-by-bottleneck.md   what to try for each measured bottleneck
  scripts/measure.mjs                 mobile Lighthouse, N runs, medians, LCP phases, compare
  scripts/stats.mjs                   median, noise and verdict logic (unit tested)
.claude-plugin/  .codex-plugin/  .cursor-plugin/  .agents/plugins/    per-agent packaging
evals/                                behaviour evals for `claude plugin eval`
tools/                                spec validator, install smoke test, eval helpers
docs/                                 testing method and the facts the skill relies on
```

## How it is tested

Static checks, unit tests and an install test for six agents run in CI. Trigger and quality evals run through `claude plugin eval` with and without the skill. Method, commands and sources are in [docs/testing.md](docs/testing.md).

**Triggering** (20 prompts, 3 runs each, five competing decoy skills installed). The skill fired on all 30 should-trigger runs and stayed quiet on all 30 near-miss runs.

**Quality** (5 runs per arm, Sonnet judge).

| Case | With skill | Without |
|---|---|---|
| Diagnose LCP from a report | 1.00 | 0.60 |
| User guesses "it's the images" with no data | 1.00 | 0.80 |
| Pick one change for a 950 ms TBT | 0.40 | 0.00 |
| CLS diagnosis | 1.00 | 1.00 |
| Reject noise as an improvement | 1.00 | 1.00 |
| Catch a real regression | 1.00 | 1.00 |
| Next.js 16 `preload` prop (exact fact) | 1.00 | 1.00 |
| Next.js `inlineCss` option (exact fact) | 1.00 | 1.00 |

What this shows and does not show.

- The lift is real but narrow. The skill helps most when diagnosing from data and when refusing to guess. Where current models already behave well it adds nothing, and those cases stay as regression guards.
- The TBT case is the weak spot. In the failing runs the reply picked the right target but also laid out later rounds, and the judge may be penalising that. This is unresolved.
- Five runs per arm and one judge model make these numbers directional.

**Other models** (3 runs per arm, Sonnet judge, five of the quality cases).

| Case | Haiku with / without | Opus with / without |
|---|---|---|
| Diagnose LCP from a report | 0.92 / 0.75 | 1.00 / 0.75 |
| User guesses "it's the images" | 1.00 / 0.67 | 1.00 / 1.00 |
| Pick one change for a 950 ms TBT | 0.33 / 0.00 | 0.33 / 0.00 |
| CLS diagnosis | 1.00 / 1.00 | 1.00 / 1.00 |
| Catch a real regression | 1.00 / 1.00 | 1.00 / 1.00 |

The skill never scored below the baseline on any model. Opus already refuses to guess without data, so only the diagnosis case still shows a lift there.

**Placebo control.** A copy of the skill with the same name and description but a body about database indexes scored 0.92 on the LCP diagnosis, 1.00 on no-data, 0.90 on CLS and 0.25 on TBT. That is close to the real skill. So these evals do not show that the specific content of `SKILL.md` is what helps. Two things are likely mixed in. The shared description already tells the agent to measure first, and the placebo body is itself a measure, change one thing, compare loop for a different domain. A fairer placebo would be unrelated advice that does not teach that discipline, and that run has not been done.

## Limits

- Lighthouse in a local headless browser is a lab measurement. It does not replace field data from real users.
- The LCP phase breakdown needs a recent Lighthouse. Older versions omit it and the script says so.
- The evals only drive Claude Code. The skill installs elsewhere, but its behaviour on other agents is untested.

## Contributing

Read [AGENTS.md](AGENTS.md). In short, write or adjust an eval and watch it fail before you change the skill, then run `npm test`, `npm run validate` and the relevant evals.

## License

MIT
