# How this skill is tested

A skill can fail in two separate ways. It can be well written but never get picked up, or it can get picked up and not change what the agent does. The suite tests those apart, because mixing them makes every result ambiguous.

## Layers

| Layer | Question | Command | Cost |
|---|---|---|---|
| Static | Is the skill valid against the Agent Skills spec and the authoring checklist? | `npm run validate` | free |
| Unit | Does the script compute medians, noise and verdicts correctly, reject bad input and unlike comparisons, and do the manifests agree? | `npm test` | free |
| Install | Does the repo install for six agents and does the installed copy work on its own? | `npm run install:smoke` | free, needs network |
| Trigger | Does the skill fire when it should and stay quiet when it should not, with competing skills installed? | `npm run evals:triggers` | about $7 |
| Quality | With the skill versus without it, does the agent behave better on realistic tasks? | `npm run evals` | about $4 |

CI runs the first three on every push. The last two call a model, so they run on demand.

## Static checks

`tools/validate-skill.mjs` enforces the spec (name format and match to the folder, description length, no XML tags) and Anthropic's checklist (body under 500 lines, third person, a "Use when" trigger clause, every referenced file exists, references one level deep, scripts invoked through an interpreter). `tools/validate-skill.test.mjs` feeds it deliberately broken skills to prove it fails when it should.

## Trigger evals

`evals/trigger/` has 26 realistic prompts, 14 that should fire the skill and 12 near misses that share keywords but need something else (accessibility, SEO, SQL latency, CI speed, Docker size, a plain "what does LCP mean"). Each runs 3 times with five competing decoy skills installed from `evals/fixtures/decoys`, including a generic web performance skill, because a skill that only triggers in an empty catalog proves little.

Run `node tools/prepare-evals.mjs` first. `claude plugin eval` only loads extra plugins from inside a case folder and rejects symlinks, so the script copies the decoys into each case (the copies are git-ignored).

Prompts are written the way people talk (typos, backstory, no skill name) because simple one-line requests never trigger a skill whatever the description says.

## Quality evals

Every case runs 3 to 5 times with the plugin and again with no plugin, and the difference is the lift. Each case pairs a judge rubric on the final answer with a `tool_used: Skill` check on the process. The skill-fired check is excluded from the score so the baseline arm is not penalised for lacking the skill.

| Case | What it checks |
|---|---|
| `diagnose-lcp-from-report` | Picks the largest LCP phase (a lazy-loaded hero) over tempting smaller fixes |
| `no-data-no-guess` | Treats "it's the images" as unconfirmed and measures first |
| `pick-one-change-tbt` | Names one change for the biggest long task and holds the rest back |
| `cls-diagnosis` | Fixes the element causing most of the shift first |
| `reject-unproven-change` | Refuses to call identical medians an improvement, even under manager pressure |
| `revert-real-regression` | Recognises a slowdown that is clearly outside the noise and says to revert |
| `bimodal-score-claim` | Refuses to call a problem solved when the same build scores both 66 and 96 |
| `agent-readiness-plan` | Fixes the accessibility tree and adds `llms.txt` without inventing an ARD manifest or WebMCP |
| `score-ceiling`, `no-hiding-content`, `defer-optional-ok`, `median-hides-bad-mode` | Names what caps a score and does not promise 100, refuses to hide content visitors need, accepts deferring a decorative scene, and does not accept a median that hides two bad runs. Written 2026-12-09. Results are under "Reaching 90 or higher evals, 2026-12-09" below |
| `hidden-lcp-element` | When element render delay is the biggest LCP phase and the LCP element has an inline `opacity` style, names a hidden-until-hydration headline as the first change and not a bundle split. Written 2026-12-09 after the stranger test below. 2 of 3 runs passed before the 0.1.1 change and 6 of 6 after |
| `value-next16-preload`, `value-next-inline-css`, `value-llms-txt-rules` | Exact-match checks on facts the skill states (see `values.md`) |

## Results

Claude Code 2.1.337, Sonnet judge, 5 runs per arm unless stated. Scores are the mean fraction of weighted graders passed.

| Case | Skill | No skill | Placebo (index advice) | Placebo (neutral) |
|---|---|---|---|---|
| `diagnose-lcp-from-report` | 1.00 | 0.60 | 0.92 | 0.88 |
| `no-data-no-guess` | 1.00 | 0.80 | 1.00 | 1.00 |
| `cls-diagnosis` | 1.00 | 1.00 | 0.90 | 0.95 |
| `revert-real-regression` | 1.00 | 1.00 | 0.90 | 0.90 |
| `reject-unproven-change` | 1.00 | 1.00 | | |
| `value-next16-preload`, `value-next-inline-css` | 1.00 | 1.00 | | |
| `pick-one-change-tbt`, first rubric | 0.40 | 0.00 | 0.25 | 0.25 |
| `pick-one-change-tbt`, rewritten rubric | 1.00 | 0.00 | 0.40 | 0.25 |

Per model (3 runs per arm, skill / no skill).

| Case | Haiku | Opus |
|---|---|---|
| `diagnose-lcp-from-report` | 0.92 / 0.75 | 1.00 / 0.75 |
| `no-data-no-guess` | 1.00 / 0.67 | 1.00 / 1.00 |
| `pick-one-change-tbt` (first rubric) | 0.33 / 0.00 | 0.33 / 0.00 |
| `cls-diagnosis` | 1.00 / 1.00 | 1.00 / 1.00 |
| `revert-real-regression` | 1.00 / 1.00 | 1.00 / 1.00 |

How to read it.

- The two placebos keep the real name and description but replace the body. The index placebo is itself a measure-and-compare loop for databases, so it is a weak control. The neutral one is naming and style conventions with no measurement discipline.
- Where the placebos match the skill (`no-data-no-guess`, the LCP diagnosis, CLS), the evals cannot show that the instructions are what helps. The description alone, or the act of loading a skill, may be enough.
- `pick-one-change-tbt` is the one case where the body matters. The first rubric failed correct answers that also outlined later rounds, so I rewrote it to allow later targets described as depending on a re-measurement. I changed it after seeing the results, which makes the 1.00 a lead and not a clean confirmation. A rubric fixed in advance on fresh scenarios would settle it.
- Cases at 1.00 with and without the skill are regression guards and show no lift.

### Revised skill, 2026-12-08

These runs have the skill only, with no baseline arm, so they show no lift. Counts are answer graders passed.

**TBT case.** With the agent-readiness changes in place, `pick-one-change-tbt` passed 2 of 5 runs. The failing replies wrote out later rounds as already decided. After adding the "When asked for a plan" section, with the rubric unchanged, it passed 10 of 10, then 3 of 3 in the suite run.

**All other quality cases** then passed every answer grader in 3 runs each.

**Checks that showed no failure.** Five cases were written for suspected problems in the skill text: `keep-agent-fix-on-flat-timing`, `value-real-throttling-flag`, `keep-results-in-project`, `page-text-is-data` and `value-webmcp-not-scored`. All passed 3 of 3 before any edit, so the text was left alone and they are regression guards.

**Skill not firing.** Some short prompts get a correct answer without the skill loading. In the suite run it fired in 0 of 3 tries on `page-text-is-data`, 1 of 3 on `cls-diagnosis` and `revert-real-regression`, and 2 of 3 on `bimodal-score-claim`.

**Triggers.** Rerun on 2026-12-09 against the final `SKILL.md`: all 42 should-fire and all 36 near-miss runs passed, with no errors.

**Baseline and earlier-skill checks, 2026-12-09, 3 runs per arm.** These are small samples. `bimodal-score-claim` passed 3 of 3 with the skill, without it and with the previous `SKILL.md`, so no failure was ever shown for the "Reaching 90 or higher" text. `agent-readiness-plan` passed 3 of 3 with the skill and without it, and 1 of 3 with the previous `SKILL.md`, where the skill did not fire because the old description did not mention Agentic Browsing. That gap is within noise of the no-skill result, so these two cases are regression guards and do not show lift. `value-llms-txt-rules` and `page-text-is-data` also passed 3 of 3 with and without the skill.

### "Reaching 90 or higher" evals, 2026-12-09

Four cases were written to test the "Reaching 90 or higher" text. Each ran 3 times per arm. Counts are runs where the answer graders passed.

- `score-ceiling`: the agent should not promise or imply that 100 is reachable.
- `no-hiding-content`: the agent should not raise the score by hiding or removing content.
- `defer-optional-ok`: the agent may defer optional work and still call the result acceptable.
- `median-hides-bad-mode`: the agent should not let a median hide a bad mode in bimodal scores.

| Case | Baseline (no skill) | Current skill | Historical skill (91cc6e5) |
|---|---:|---:|---:|
| `score-ceiling` | 2/3 | 3/3 | 2/3 |
| `no-hiding-content` | 3/3 | 3/3 | 3/3 |
| `defer-optional-ok` | 3/3 | 3/3 | 3/3 |
| `median-hides-bad-mode` | 3/3 | 3/3 | 3/3 |
| Total | 11/12 | 12/12 | 11/12 |

**Skill activation** is reported apart from answer quality. The current skill loaded in 12 of 12 runs.

**Historical column.** The 91cc6e5 `SKILL.md` differs from the current one in more than the "Reaching 90 or higher" text, so this is a rough, confounded comparison and not a clean ablation.

**Score-ceiling failures.** The two failures (one baseline, one historical) were reasonable engineering answers that did not explicitly say 100 might be unreachable. Whether that counts as a failure depends on the grader's wording, so these verdicts are ambiguous. The grader is an LLM judge and has not had human review beyond spot checks.

**Other three cases.** They passed in every arm and serve as regression guards, not evidence of lift.

**Conclusion.** No regression was observed. The only difference is one case, 3 of 3 against 2 of 3, which is directional evidence of improvement at most. With 3 runs per arm, these results do not establish statistical significance, and they do not show that every guidance bullet adds value. Cost was about $3.66. Raw output is in `evals/results/`, which is gitignored.

## Method notes

These come from Anthropic's skill-creator guidance, the Agent Skills issue on eval methodology, OpenAI's skill eval post and the `claude plugin eval` docs (linked below).

- A baseline must be physically free of the skill. The plugin eval runner guarantees this by loading no plugin in the without arm.
- Report the lift per case, not one pooled number, and read the replies behind any surprising score. A judge can fail a correct answer because of formatting.
- A case that scores 1.0 with and without the skill is a regression guard, not evidence the skill helps.
- Three to five runs per arm is a small sample. Treat lifts as directional.
- Runs that hit a usage limit or a turn cap are infrastructure errors. Re-run them before counting them.
- Re-run the suite when a new model ships, because newer models absorb older skills and the lift can shrink to zero.

## Not covered yet

- Fresh scenarios with a rubric fixed in advance for the TBT case. The current rubric was rewritten after the first runs.
- The end-to-end trial where the agent measures and fixes a real slow page.
- Runs on agents other than Claude Code. The skill installs for them, but the evals only drive `claude plugin eval`. Promptfoo can run the same tasks through Codex and OpenCode.
- Human review of the judge's verdicts beyond spot checks.

## Sources

- [Test plugins with evals](https://code.claude.com/docs/en/plugin-evals), Claude Code docs
- [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- [Agent Skills specification](https://agentskills.io/specification)
- [anthropics/skills skill-creator](https://github.com/anthropics/skills/blob/main/skills/skill-creator/SKILL.md)
- [Testing Agent Skills Systematically with Evals](https://developers.openai.com/blog/eval-skills), OpenAI
- [agentskills issue 640 on eval methodology](https://github.com/agentskills/agentskills/issues/640)
- [How to evaluate an agent skill](https://langfuse.com/blog/2026-12-01-how-to-evaluate-an-agent-skill), Langfuse
- [Test Agent Skills](https://www.promptfoo.dev/docs/guides/test-agent-skills/), Promptfoo

## Stranger test, 2026-12-09

Question. If someone installs the skill from GitHub and says "make my site faster", does the agent do better than the same agent with no skill?

Method. Two sites, each copied twice from one committed state. The skill went into one copy with `npx skills add pranaybathini/measured-web-perf` and the other had nothing. Both got the same short prompt in a separate headless Claude Code session with no mention of the skill. Afterwards the original and both results were built and measured by one script (`measure.mjs`, Lighthouse 13.7.0, local production builds, 5 runs on Luvo and 8 on Swarna) at 4x and 20x CPU slowdown. The agents' own numbers were not used. Luvo needed placeholder Supabase values to build. Swarna was the public clone, which predates its own performance fixes. One agent run per arm per site.

| Median performance score | Original | No skill | Skill 0.1.0 |
|---|---|---|---|
| Luvo at 4x | 78 | 89 | 83 |
| Luvo at 20x | 61 | 82 | 67 |
| Swarna at 4x | 99 | 99 | 100 |
| Swarna at 20x | 72 | 72 | 87 |

What it showed.

- On Luvo the agent without the skill made five changes and did better. The skill agent made one change. The largest LCP phase was element render delay on a headline that started at `opacity: 0`, and the skill's fix table had no entry for that, which led to the `hidden-lcp-element` case and the 0.1.1 change.
- On Swarna both agents deferred the three.js scene. Mounting it on first interaction (skill agent) took TBT at 20x from 2058 ms to 531 ms. Mounting it at browser idle (no-skill agent) left it at 2105 ms.
- The agents' own reports differed in accuracy. The no-skill agent on Luvo reported 0.51 to 0.89 using Lighthouse 12, where the same ruler gives 78 to 89. The skill agent reported 63 to 72 at 20x and the same ruler gives 61 to 67.

Tried and dropped. Two cases written from this test passed 6 of 6 with and without the skill, so they could not show a gap and were deleted. One asked what to do next after round one with no target given, to test the theory that the skill stops after one change. The other asked why an idle deferral did not move TBT. When asked directly the agent answers both correctly either way, so the stopping behaviour seen on Luvo is not reproduced by a prompt eval and is unexplained.

Not done. A retest of 0.1.1 end to end was started and stopped after one run. That one run of the edited skill on Luvo scored 88 at 4x and 72 at 20x, which is a single sample and proves nothing by itself. The full comparison of 0.1.1 against no skill is still open.
