# Fixes by bottleneck

Pick the row that matches the largest measured cost. One change per round.

## LCP phases

| Largest phase | Typical cause | First change to try |
|---|---|---|
| Time to first byte | Slow server, no CDN cache, redirects | Cache the HTML at the edge, remove redirect hops, make the route static |
| Resource load delay | LCP image found late, `loading="lazy"` on it, injected by JavaScript, CSS background image | Remove `loading="lazy"` from it, put the `<img>` in the initial HTML, preload it or set `fetchpriority="high"`. In Next.js 16 use the `preload` prop on `next/image` (`priority` is deprecated) |
| Resource load duration | Image too large, wrong format, slow origin | Serve the right size and AVIF or WebP, move to a CDN, add `sizes` |
| Element render delay | Render-blocking CSS or scripts, font swap, hydration before paint | Inline critical CSS (`experimental.inlineCss` in Next.js), defer non-critical scripts, use `font-display: optional` or a preloaded self-hosted font |

## Total blocking time

Find the longest tasks in the trace first.

| Cause | Change |
|---|---|
| Third-party tag running at load | Load it after the first interaction or after the page is idle |
| Large client bundle | Convert the component to a server component or load it with a dynamic import |
| Decorative animation or 3D scene starting at load | Start it only once a visitor is present (first input or visibility) |

## Cumulative layout shift

| Cause | Change |
|---|---|
| Image or embed without dimensions | Set `width` and `height` or `aspect-ratio` |
| Web font swap changes text size | `font-display: optional`, or a size-adjusted fallback (`next/font` does this) |
| Content injected above existing content | Reserve the space before it arrives |

## Verifying a fix really applied

Check the rendered HTML, not the source. For example `curl -s <url> | grep -o '<img[^>]*hero[^>]*>'` shows whether `loading="lazy"` is gone and whether `fetchpriority` is present.
