# Design

## Context
See `proposal.md` for motivation. Remotion renders frames out-of-order on CPU, so all timing must live in `src/render/plan.ts` and all animation math in `remotion/lib/numberTicker.ts` must be a pure function of `(frame, fps)`. `remotion/` must stay browser-pure (only `import type` from `src/`).

## Goals / Non-Goals

**Goals:**
- Replicate the NumberFlow rolling-digit odometer feel (per-digit vertical reel with soft top/bottom edge fade masks, smooth expo-out deceleration, tabular numerals, fixed prefix/suffix).
- Trigger each ticker on a spoken word (`atWord`) and work in both `full` and `captions-only` overlay modes.
- Keep `9:16` and `16:9` safe zones clear of captions, top-right watermark, and map pins.

**Non-Goals:**
- Installing `@number-flow/react`, Tailwind, or Radix UI (wall-clock / CSS-transition driven, incompatible with frame-by-frame Remotion rendering).
- Modifying 3D set-piece screen textures or map pin SVGs in this change (can reuse `remotion/lib/numberTicker.ts` later if needed).

## Decisions

1. **Adjacent-pair digit reel (`[floorDigit, nextDigit]`):**
   - *Choice:* Each digit column renders a 2-digit vertical strip (`[d, (d + 1) % 10]` when counting up, or `[d, (d + 9) % 10]` / fractional interpolation of `roll`) inside a `1.15em` `overflow: hidden` window with a linear-gradient `maskImage` fading top and bottom `18%`.
   - *Rationale:* Guarantees zero visual jump across `9 -> 0` wrap boundaries and works identically for forward and backward counts (e.g. `16 -> 15`).
   - *Alternative:* A 10-digit `0..9` strip wraps awkwardly from `9` back to `0`.

2. **Anti-strobe spin cap:**
   - *Choice:* For any digit place `10^p`, if `|value - from| / 10^p <= 15`, `roll = Math.abs(currentValue) / 10^p` (true odometer coupling). If `> 15`, smoothly interpolate `1` extra full cycle (`+10` steps) into the final digit delta so large numbers (e.g. `0 -> 50000`) roll smoothly in ~0.9s without strobing.

3. **Separate `NumberTickerLayer` mounted in `remotion/Short.tsx`:**
   - *Choice:* Mount `NumberTickerLayer` outside `OnScreenLayer`'s `!plan.captionsOnly` gate.
   - *Rationale:* Most channels default to `captions-only`, where `OnScreenLayer` is suppressed; `numberTickers` are explicitly authored data callouts and must appear when specified.

## Risks / Trade-offs
- [Risk] Overlapping an active `numberTicker` with map pins or captions -> Mitigation: expose `position` (`upper-center`, `top-left`, `above-captions`) and auto-handoff `endFrame` when two tickers in the same scene share a position.
- [Risk] Out-of-bounds `atWord` never triggers -> Mitigation: `plan.ts` clamps to the last word and `checks.ts` warns during `npm run validate`.
