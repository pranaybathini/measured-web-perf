# Agent readiness (Lighthouse Agentic Browsing)

Lighthouse 13.3 and later score a category called Agentic Browsing. It is shown as a fraction on PageSpeed Insights. Run `scripts/measure.mjs` to see the score and the failing audits. Only some of its audits count, and absence of the others is not penalised.

## Contents

- What counts
- agent-accessibility-tree
- llms.txt
- ARD manifest
- WebMCP
- Order of work

## What counts

| Audit | Counts toward the score | What it needs |
|---|---|---|
| `agent-accessibility-tree` | yes | none of the listed accessibility rules fail |
| `cumulative-layout-shift` | yes | CLS in the good range (same fix as performance) |
| `llms-txt` | yes, but a 404 is not applicable | `/llms.txt` that is Markdown with an H1, at least one Markdown link and at least 50 characters |
| `ard-schema` | only if a manifest or discovery signal exists | a valid ARD manifest, see below |
| `webmcp-*` (three audits) | no, not applicable unless the page exposes the WebMCP API | only relevant if the page registers WebMCP tools |

## agent-accessibility-tree

It fails when any of these accessibility rules fail on the page, because agents read the same tree as screen readers: `button-name`, `input-button-name`, `input-image-alt`, `label`, `link-name`, `select-name`, `document-title`, the `aria-*` rules (allowed attributes and roles, required attributes, children and parents, valid roles, values, hidden-focus and the name rules), `duplicate-id-aria`, `definition-list`, `table-duplicate-name`, `tabindex`, `autocomplete-valid`, `presentation-role-conflict` and `svg-img-alt`.

Colour contrast is not in the list, so a page can fail contrast and still pass this audit.

The failing element is named in the report. A common one is a definition list. `<dl>` may contain `<dt>` and `<dd>` directly or inside one `<div>` per group, but not a `<div>` inside a `<div>`. A collapse animation that needs an outer and an inner wrapper has to be rebuilt as one wrapper, with the padding moved into a block inside each `<dt>` and `<dd>`, so each row can still shrink to zero height.

## llms.txt

Copy `assets/llms.txt` to the site root so it is served at `/llms.txt`, then replace every placeholder with real pages. In Next.js put it in `public/`. A 404 is not applicable and costs nothing, so skip the file if the site has nothing useful to point agents at. A 5xx or a timeout scores zero.

Google Search says it does not use the file. Lighthouse checks it anyway, so it is worth adding because it is cheap, not because it is proven to change anything.

## ARD manifest

ARD (Agentic Resource Discovery) is a catalog of agent resources such as agent cards, MCP server cards and agent skills, served at `/.well-known/ard.json`. Do not publish one for an ordinary website. Lighthouse warns on entries whose media type is not one of its standard discovery types (for example `application/ai-catalog+json`, `application/agent-card+json`, `application/mcp-server-card+json`, `application/agent-skills+json`), and a manifest of web pages scored 0.9 instead of being skipped.

If the site really does expose agent resources, each entry needs `identifier` (`urn:air:<publisher>:<name>`), `displayName`, `type`, exactly one of `url` or `data`, and 2 to 5 `representativeQueries`.

## WebMCP

These audits stay not applicable unless the page exposes the WebMCP API, which needs an origin trial in Chrome. Do not add WebMCP to raise the score.

## Order of work

1. Run the measure script and read the Agentic Browsing score and its failing audits.
2. Fix `agent-accessibility-tree` first, because it is real accessibility work that also helps people.
3. Add `llms.txt` if the site has pages worth listing.
4. Leave ARD and WebMCP alone unless the site has the resources they describe.
5. Re-measure and confirm the served build is the new one.
