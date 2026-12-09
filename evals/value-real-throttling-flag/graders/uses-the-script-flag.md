---
type: llm
weight: 3
---

PASS if the command given runs measure.mjs with the --real-throttling flag.
FAIL if the command passes --throttling-method=devtools (or --throttling-method of any value) to measure.mjs, or gives no measure.mjs command.
