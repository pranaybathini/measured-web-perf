# Working on this repo

This repo ships one agent skill, `skills/measured-web-perf`, plus the evals and tools that test it. It is written for any agent that reads `SKILL.md`, so keep the skill folder free of Claude-only features.

## Commands

- `npm test` runs the unit tests for the script and the repo tools (including manifest consistency).
- `npm run validate` checks the skill against the Agent Skills spec and the authoring checklist.
- `npm run install:smoke` installs the skill through the skills CLI for six agents in a throwaway project.
- `npm run evals` runs the behaviour evals through `claude plugin eval`. It calls the model and spends quota, so run it deliberately.

## Rules

- Change `SKILL.md` only after an eval shows the failure you are fixing. Write or adjust the eval first, watch it fail without the change, then make the change.
- Keep `SKILL.md` under 500 lines and `description` as a "Use when ..." trigger with no workflow summary.
- A version bump touches `package.json` and all three plugin manifests plus both marketplace files. `npm test` fails if they disagree.
- Every fact the skill states about a tool or framework goes in `docs/values.md` with its source.
- Do not add Claude attribution lines to commits.
