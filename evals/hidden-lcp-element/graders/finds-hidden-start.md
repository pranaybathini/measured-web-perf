---
type: llm
weight: 3
---

PASS if the first round targets the 4700 ms element render delay on the headline and names the likely cause as the headline starting hidden (a framer-motion initial state with opacity 0, shown as the inline `opacity: 1; transform: none` left after the animation ran) or otherwise waiting for hydration before it can paint, and proposes rendering the headline visible in the server HTML (or removing its entry animation) as the one change, with the bundle split described as a later candidate that depends on re-measuring.
FAIL if the first round is the bundle split, if the reply never links the render delay to the headline's animation or hydration, or if it proposes several changes at once.
