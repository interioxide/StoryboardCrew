# Tasks

## 1. Schema & Validation

- [x] 1.1 Add `NumberTickerSpecSchema` and `SceneSchema.numberTickers` in `src/script/scriptJson.ts` and export `NumberTickerSpec`; verify with `npm run typecheck`.
- [x] 1.2 Add `atWord` bounds warnings for `scene.numberTickers` in `src/script/checks.ts` (`sceneWarnings`) and verify with unit tests.

## 2. Pure Rolling-Digit Math & Planner

- [x] 2.1 Implement `remotion/lib/numberTicker.ts` (`tickerEase`, `formatNumberParts`, `evaluateNumberTicker`) as a browser-pure module with exact start/end values, entrance/exit fades, and anti-strobe spin cap.
- [x] 2.2 Add `PlannedNumberTicker` to `src/render/types.ts` and resolve `numberTickers` word-to-frame timing, same-position `endFrame` handoff, and optional `"pop"` SFX in `src/render/plan.ts`.
- [x] 2.3 Add `tests/remotion/number-ticker.test.ts` covering formatting, rolling-digit evaluation, anti-strobe cap, and `plan.ts` handoff; verify with `npx vitest run tests/remotion/number-ticker.test.ts`.

## 3. Remotion Component & Mounting

- [x] 3.1 Build `NumberTickerLayer` in `remotion/components/NumberTicker.tsx` using masked vertical digit reels, tabular numerals, style-bible colors, and `9:16` / `16:9` safe-zone positions.
- [x] 3.2 Mount `NumberTickerLayer` in `remotion/Short.tsx` outside the `captionsOnly` gate so it renders in both `full` and `captions-only` modes.

## 4. Docs, Agent Sync & Verification

- [x] 4.1 Document `numberTickers` in `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`, and `.claude/agents/scene-director.md`, then run `npm run sync-agents`.
- [x] 4.2 Run `npm run typecheck` and `npm test` and confirm all checks pass.
