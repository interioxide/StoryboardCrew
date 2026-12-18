# Proposal

## Why

Numeric figures in explainer videos (vote counts, percentages, survey totals, prices) currently appear as static text or captions. A deterministic, frame-driven rolling-digit ticker matching the NumberFlow odometer animation makes key numbers pop visually on the exact spoken word without relying on browser wall-clock animations or external dependencies.

## What Changes

- Add an optional `numberTickers` array to `SceneSchema` in `src/script/scriptJson.ts` (`from`, `value`, `decimals`, `prefix`, `suffix`, `label`, `atWord`, `durationS`, `holdS`, `position`, `color`, `sfx`).
- Add pure, browser-pure rolling-digit math in `remotion/lib/numberTicker.ts` (`tickerEase`, `formatNumberParts`, `evaluateNumberTicker`) that drives per-digit vertical reel offsets, tabular separators, entrance/exit fades, and an anti-strobe spin cap deterministically from `frame` and `fps`.
- Resolve `numberTickers` word-to-frame timing, same-position handoff (`endFrame`), and optional `"pop"` SFX in `src/render/plan.ts` and `src/render/types.ts`.
- Add `NumberTickerLayer` in `remotion/components/NumberTicker.tsx` with NumberFlow-style masked vertical digit columns and safe-zone positioning (`upper-center`, `top-left`, `above-captions`), mounted in `remotion/Short.tsx` so it renders in both `full` and `captions-only` modes.
- Add `atWord` bounds warnings in `src/script/checks.ts`, unit tests in `tests/remotion/number-ticker.test.ts`, and update docs and `.claude/agents/scene-director.md` (`npm run sync-agents`).

Existing videos without `scene.numberTickers` will render identically to before.

## Capabilities

### New Capabilities
- `number-ticker`: Frame-driven NumberFlow-style rolling-digit numeric ticker overlay triggered by spoken word index (`atWord`) in `script.json`.

### Modified Capabilities
- (none)

## Impact

- Schema & validation: `src/script/scriptJson.ts`, `src/script/checks.ts`
- Render planning & types: `src/render/types.ts`, `src/render/plan.ts`
- Remotion rendering: `remotion/lib/numberTicker.ts`, `remotion/components/NumberTicker.tsx`, `remotion/Short.tsx`
- Tests & documentation: `tests/remotion/number-ticker.test.ts`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`, `.claude/agents/scene-director.md`
