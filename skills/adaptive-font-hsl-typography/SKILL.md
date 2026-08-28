---
name: adaptive-font-hsl-typography
description: Use when text color must remain readable over changing images, video, wallpapers, gradients, or mixed backgrounds while preserving a colorful visual relationship to the backdrop
---

# Adaptive Font HSL Typography

## Overview

Choose text from the visible backdrop rather than from a fixed light/dark theme. Rotate the backdrop hue toward a complementary hue, then correct saturation and lightness against measured luminance. Readability comes from the fill color; do not add an outline or shadow as a shortcut.

## When to Use

- A custom font color sits over a changing image, video, canvas, or wallpaper.
- One fixed color is readable on one scene but disappears on another.
- The design needs hue contrast without neon saturation or crushed black/white.
- A visual surface contains both bright and dark regions behind the same text.

Do not use this for error/status colors that have an explicit semantic meaning, or when the backdrop cannot be sampled and a fixed theme token is required.

## Core Pattern

1. Sample the actual visible layer after any scrim/overlay approximation. Keep a small grid or downscaled canvas; never depend on one pixel. Ignore transparent pixels and any channel that is not finite. Average the remaining RGB channels for the representative color; if no sample remains, use the configured fallback path.
2. Convert samples to WCAG relative luminance. Sort the finite luminances and clamp percentile indexes to the array bounds; use low/high percentiles (for example p10/p90) so a bright average cannot hide a dark patch.
3. Convert the representative RGB to HSL and try a 180-degree hue rotation plus nearby complementary offsets (150/210 degrees). Hue wrapping must stay in `[0, 360)`.
4. Search bounded saturation/lightness candidates. Prefer a light fill on a dark backdrop and a dark fill on a light backdrop. Clamp S/L to design-safe ranges such as `0.28..0.72` saturation and `0.12..0.88` lightness.
5. Score each candidate by its minimum contrast against both luminance percentiles. Use 4.5:1 for normal text; use 3:1 only when the rendered text qualifies as large (at least 18pt, or 14pt bold, matching WCAG). If none pass, choose the best bounded candidate and expose the residual limitation through the returned contrast value or an equivalent status flag.
6. If sampling or readback fails (tainted canvas, missing media, zero-size frame, invalid numbers), validate the configured color first and keep it only if it meets the selected contrast target. Otherwise choose a deterministic black/white fallback with the better worst-case contrast. Never throw, emit `NaN`, or flicker between choices.

## Implementation

Keep color math pure and testable. A reference implementation is in [`lib/font-color.js`](../../lib/font-color.js), with coverage in [`test/font-color.test.mjs`](../../test/font-color.test.mjs). UI code should only handle sampling, finite-value validation, caching/throttling, and applying the returned hex color to a CSS variable.

```js
const result = chooseAdaptiveFontColor(averageRgb, p10Luminance, p90Luminance);
const cssColor = rgbToHex(result.rgb);
document.body.style.setProperty('--we-font-color', cssColor);
```

Recompute when the wallpaper frame or relevant overlay changes, not on every render/layout tick. Keep the user-selected color as the fallback for iframe or cross-origin media that cannot be read, but run the same contrast check before applying it.

## Common Mistakes

| Mistake | Correction |
| --- | --- |
| Use one global brightness threshold | Compare luminance percentiles and optimize worst-case contrast. |
| Rotate hue but leave S/L untouched | Search bounded S/L values after rotation; vivid colors can still be unreadable. |
| Pick from average RGB only | Sample a region and score against both dark and bright tails. |
| Add white/black `text-stroke` or `text-shadow` | Keep the glyph fill readable; the final strategy has no outline. |
| Recompute continuously | Cache the sample and throttle updates to avoid layout and CPU churn. |
| Assume canvas access always works | Catch readback errors and preserve a deterministic fallback. |

## Verification

Test dark, light, mid-gray, and checkerboard fixtures; hue wraparound; S/L bounds; minimum contrast; invalid/transparent samples; sampling exceptions; deterministic fallback; and CSS output that contains no `text-stroke` or `text-shadow`.
