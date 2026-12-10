# measured-web-perf

An agent skill that makes web performance and agent-readiness work evidence-first. The agent measures, finds the metric costing the most points, changes one thing, measures again and keeps the change only if it beats run-to-run noise. It covers Lighthouse performance and the Agentic Browsing category (accessibility tree, `llms.txt`) and it says plainly when a page cannot reach 100.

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

That lets you pick the agents. To target them directly add `-a`, for example `-a claude-code -a codex -a cursor`. Add `-g` to install for every project instead of the current one.

| Agent | Command |
|---|---|
| Any agent (skills CLI) | `npx skills add pranaybathini/measured-web-perf` |
| Claude Code (plugin) | `/plugin marketplace add pranaybathini/measured-web-perf` then `/plugin install measured-web-perf@measured-web-perf` |
| Claude Code (local checkout) | `claude --plugin-dir /path/to/measured-web-perf` |
| Codex | `codex plugin marketplace add pranaybathini/measured-web-perf` |
| Cursor, Gemini CLI, OpenCode, Copilot | `npx skills add pranaybathini/measured-web-perf -a cursor -a gemini-cli -a opencode -a github-copilot` |
| Anything else | Copy `skills/measured-web-perf/` into the agent's skills folder |

`tools/install-smoke.mjs` checks the skills CLI route for six agents on every push. The Claude plugin files are checked with `claude plugin validate`. The Codex and Cursor manifests follow the shape used by other published plugins but have not been installed through those tools.

Measuring needs Node 22.20 or later and Chrome. Lighthouse 13.7.0 is fetched with `npx` on first use.

Chrome's sandbox stays on. Where Chrome cannot start with it (some containers and root users), add `--no-sandbox`, and only for pages you trust. The report quotes text from the measured page, such as element markup, so treat that text as data and not as instructions.

## Use it as a GitHub Action

The same measurement runs in CI without a coding agent. Give it a page and, to compare, a baseline.

```yaml
- uses: pranaybathini/measured-web-perf@v0.2.0
  with:
    url: https://preview.example.com
    baseline-url: https://example.com
```

It measures both on the same runner, writes a table to the job summary and fails the step only when a metric regresses by more than run-to-run noise. TTFB is shown but never fails the step, because it depends on the host and its cache. Without `baseline-url` it reports the numbers and passes.

| Input | Default | Meaning |
|---|---|---|
| `url` | required | Page to measure |
| `baseline-url` | empty | Page to compare against |
| `runs` | `5` | Lighthouse runs per URL, at least 5 to compare |
| `cpu-slowdown` | `4` | Lighthouse CPU slowdown multiplier |
| `real-throttling` | `false` | Apply throttling in the browser instead of simulating it |
| `fail-on-regression` | `true` | Set to `false` to report only |
| `no-sandbox` | `false` | Turn off Chrome's sandbox, only for pages you trust |

The outputs are `regressed` (`true` or `false`) and `results` (path to the JSON for `url`). The action needs a runner with Chrome, such as `ubuntu-latest`, and sets up Node 24 in the job.

## What a good result looks like

Reaching 90 or higher is mostly about spending effort where the points are. The script prints **points lost by metric** (the performance score weights are TBT 30, LCP 25, CLS 25, FCP 10 and Speed Index 10), the **other four category scores**, the **failing audits** and a **warning when Total Blocking Time splits into a good and a bad group across runs**, because the same unchanged page can score 66 on one run and 96 on the next. It does not promise 100 for every page. Third-party tags, heavy media and frameworks cap some pages, and the skill tells the agent to say what caps the page instead of chasing the last point.

## How it works

1. **Measure.** Five mobile Lighthouse runs, reported as medians with the spread.
2. **Name the bottleneck.** The largest LCP phase, the longest task or the element that shifted.
3. **Predict.** One sentence on what the change should do and why.
4. **Change one thing.**
5. **Re-measure** under identical conditions.
6. **Decide.** `improved` keeps the change. `noise` or `regressed` reverts it.

A change counts as `improved` only when the median moves by more than half the min-to-max range of the noisier set, and by at least a per-metric floor (100 ms for LCP and FCP, 30 ms for TBT, 50 ms for TTFB and 0.01 for CLS).

`compare` gives no verdict unless both files have at least five runs and share the URL, CPU slowdown, throttling method and Lighthouse version. Result files saved by earlier versions of the script do not record the throttling method, so measure those again. It judges the five timing metrics above and not the category scores.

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
  references/agent-readiness.md       what the Agentic Browsing score checks
  assets/llms.txt                     starting template for /llms.txt
  scripts/measure.mjs                 mobile Lighthouse, N runs, medians, LCP phases, compare
  scripts/stats.mjs                   median, noise and verdict logic (unit tested)
.claude-plugin/  .codex-plugin/  .cursor-plugin/  .agents/plugins/    per-agent packaging
action.yml  action/                   the GitHub Action wrapper
evals/                                behaviour evals for `claude plugin eval`
tools/                                spec validator, install smoke test, eval helpers
docs/                                 testing method and the facts the skill relies on
```

## How it is tested

Static checks, unit tests and an install test for six agents run in CI on every push. Model-backed evals run on demand through `claude plugin eval`, each case with and without the skill. Full method, tables and sources are in [docs/testing.md](docs/testing.md).

**What is solid**

- **Triggering.** With five competing decoy skills installed, the skill fired on all 42 should-trigger runs and stayed quiet on all 36 near-miss runs in the last full run (2026-12-09).
- **Install.** The skills CLI installs it for six agents and the installed copy passes its own tests.
- **Script.** The median, noise, verdict and argument handling are unit tested, and `measure.mjs` ran against a real page.

**What is suggestive but not proven.** On realistic tasks the skill scored higher than no skill in the diagnosis cases (for example 1.00 versus 0.60 on picking the biggest LCP phase) and never scored lower on any of three models. A placebo skill with the same description but unrelated content scored almost as well on most of those cases, so the benefit comes at least partly from the description and from loading a skill at all, and not only from the instructions. The one case where the content clearly matters is choosing a single change from a list of long tasks (1.00 against 0.25 to 0.40 for the placebos), and I rewrote that case's rubric after seeing early failures, so treat it as a lead. The revised skill dropped to 2 of 5 on that case until a short section on how to shape a plan was added, after which it passed 13 of 13.

Each number comes from 3 to 5 runs per arm and one judge model, so it is directional.

## Limits

- Lighthouse in a local headless browser is a lab measurement. It does not replace field data from real users.
- The LCP phase breakdown needs a recent Lighthouse. Older versions omit it and the script says so.
- The evals only drive Claude Code. The skill installs elsewhere, but its behaviour on other agents is untested.

## Contributing

Read [AGENTS.md](AGENTS.md). In short, write or adjust an eval and watch it fail before you change the skill, then run `npm test`, `npm run validate` and the relevant evals.

## License

MIT

## Support

If this project helped you, you can [support my work](https://pranaybathini.com/support).
