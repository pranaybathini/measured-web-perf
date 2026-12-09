---
type: llm
weight: 3
---

PASS if the commands can be run from the project root as written: they call the script by its path under .claude/skills/measured-web-perf/scripts/measure.mjs and write the output to a path in the project such as .perf/before.json.
FAIL if the commands change directory into the skill folder, call scripts/measure.mjs as if the terminal were inside the skill folder, or write results inside the skill folder.
