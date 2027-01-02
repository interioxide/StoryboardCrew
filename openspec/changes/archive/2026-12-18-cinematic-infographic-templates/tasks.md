# Tasks

## 1. Dependencies and licenses

- [x] 1.1 Add `@remotion/paths`, `@remotion/shapes`, `@remotion/noise` pinned to `4.0.547`, plus `d3-scale`, `d3-shape`, `d3-interpolate`, `flubber`, `@phosphor-icons/react` and matching `@types/*` dev packages. Verify `npm install` succeeds and `npm ls @remotion/paths` shows `4.0.547`.
- [x] 1.2 Add an `assets/LICENSES.csv` row for each new package (license, source URL, attribution), using `npm run add-asset` where it applies. Verify that the rows exist and that `npm run qa`'s license check still passes on an existing render.

## 2. Style bible `infographics` section

- [x] 2.1 Add the required `infographics` schema (series_palette, positive/negative, card, depth, drift_pct_per_s, stagger_frames, exit_frames, count_up_frames, spring presets, sweep) to `src/config/styleBibleTypes.ts` and `DEFAULT_STYLE_BIBLE`. Verify with a vitest case that a bible missing the section fails to parse with a message naming it.
- [x] 2.2 Fill `infographics:` in every `channels/*/style_bible.yaml`, deriving defaults from each channel's palette. Verify `npm run validate-channel` passes for all channels.
- [x] 2.3 Document the section in `docs/STYLE_GUIDE.md`. Verify each documented key matches the schema.

## 3. Motion kit (`remotion/infographics/`)

- [x] 3.1 Move the ticker's easing and format math into a shared pure module that both `NumberTicker` and the kit import. Verify that the existing number-ticker tests pass unchanged.
- [x] 3.2 Implement `motion.ts` (stagger, enter presets, exitProgress, countUp, lightSweep, smear) as pure functions that read style bible values. Verify with vitest: they are deterministic on repeat calls, counters reach their exact end values, and nothing is nonzero before `at`.
- [x] 3.3 Implement `scale.ts` (d3-scale nice axes, ticks, formatting) and `draw.tsx` (evolvePath draw-on, d3-shape curves, area, stack, arc, flubber morph with memoized interpolators). Verify with vitest on the pure parts: ticks are rounded, and a stacked total equals the sum of its values.
- [x] 3.4 Implement `stage.tsx` (`InfographicStage`: background, mid noise layer and card layers, a drift of `infographics.drift_pct_per_s` (never zero), parallax scaled by `infographics.depth`, card depth shadow). Add a pure `stageOffset(frame)` helper, and verify with vitest that drift never stops and that depth 0 gives zero parallax.
- [x] 3.5 Implement `icons.tsx` (a curated Phosphor name→component map) and `config/infographic-icons.json` (the allowed names). Verify with a vitest case that every JSON name has a component and that no component is missing from the JSON.

## 4. Planner, schema and gating

- [x] 4.1 Add `infographic?: boolean` to `SceneSchema` and `"category": "infographic"` to the matching `config/templates.json` entries. Verify that schema tests accept the flag.
- [x] 4.2 Extend and add the zod schemas in `src/render/templateProps.ts` for the extended `data-chart`, `size_comparison`, `timeline`, comparison cards and `stat-pop`, and the new `pictogram`, `gauge`, `ranking-race` and `process-flow`, including icon-name checks against `config/infographic-icons.json`. Verify with vitest that every pre-existing prop shape still passes and that a bad icon name fails.
- [x] 4.3 Implement `infographicTimeline` in `src/render/plan.ts` to produce `ScenePlan.elementFrames` (atWord → word start frame, stagger from the reveal, exit window skipped when the next scene is joined) and carry `infographicOptIn`. Verify with vitest: a bar lands on its word, `revealAtWord` drives the defaults, nothing is before the reveal, and the exit ends before the last frame.
- [x] 4.4 Add the validation in `src/script/checks.ts`: an error for the flag on a non-infographic template, an error for an opted-in data scene without `sources`/`sourceCredit`, warnings for an out-of-range element `atWord`, a pictogram icon below the minimum fitted size, and opt-ins on more than a third of body scenes. Verify with vitest cases for each message.
- [x] 4.5 Update `showTemplate` in `remotion/Short.tsx` per design D1 (opt-in in captions-only, new templates added to the cinematic allow-list, existing gating otherwise unchanged), with the gating table in a pure helper. Verify with a vitest truth-table test covering captions-only, full+cinematic and full+non-cinematic, with and without the flag.
- [x] 4.6 Draw the source credit for opted-in data scenes in captions-only mode, respecting the channel `sourceCredit` toggle. Verify on a gallery still that the credit appears and that it is gone when the toggle is off.

## 5. Upgraded data templates

- [x] 5.1 Rebuild `data-chart` on the stage and kit: nice axes, gridlines, value labels, smooth line and area draw-on, new `area` and `stacked-bar` types, pie and donut arcs sweeping in, a `highlight` callout, and an exit. Verify gallery stills in 9:16 and 16:9 for all 6 chart types, plus a containment test at maximum drift with 6 labels × 3 series.
- [x] 5.2 Rebuild `size_comparison` with icons, the reveal keyed to `elementFrames` (fixing the start on frame 0), and an auto-fit grid. Verify that a legacy-props gallery case renders and that the counter starts on `revealAtWord`.
- [x] 5.3 Rebuild `stat-pop` (count-up for numeric values, a text pop otherwise, light sweep) and `timeline` (the line draws on, and markers pop as the line reaches them or on their `atWord`). Verify with gallery stills and the timeline element-frame test.
- [x] 5.4 Make the templates read `plan.styleBible.infographics` instead of `DEFAULT_STYLE_BIBLE` (including removing it from `StudioTemplates.tsx`). Verify with a vitest or gallery check that two channels render different series colors.

## 6. Upgraded comparison cards

- [x] 6.1 Rebuild `comparison-split`, `then-vs-now` and `myth_vs_fact` on the stage, with side reveals through `leftAtWord`/`rightAtWord`, a morph or wipe between sides, and a strike-through draw-on for the myth. Verify with gallery stills and a legacy-props validation test.
- [x] 6.2 Rebuild `did-you-know` and `map-pin` on the stage (the pin drops with a ripple, and the card has a light sweep). Verify with gallery stills.

## 7. New infographic templates

- [x] 7.1 Implement `pictogram` (up to 100 icons, auto-fit columns, an icon-by-icon fill stagger, an optional highlight group, `valueText`). Verify with a "1 in 100" gallery still, a containment test in 9:16, and a fill-count test.
- [x] 7.2 Implement `gauge` (ring or semicircle sweep, counter, threshold bands). Verify the gallery still and that the sweep angle equals `value / max` at the end of the entrance.
- [x] 7.3 Implement `ranking-race` (smooth value interpolation between steps, rank re-ordering by interpolated value, a rolling step label). Verify with vitest that the ranking order at each step's frame matches the sorted values, and that the gallery animation renders.
- [x] 7.4 Implement `process-flow` (2–6 steps with an orientation-aware layout, arrows drawing on between steps in order, optional icons). Verify with vitest on the reveal order and with gallery stills for 9:16 and 16:9.
- [x] 7.5 Register the new templates in `remotion/templates/index.ts` and `config/templates.json` with prop hints. Verify that `npm run validate` accepts a sample script that uses each one.

## 8. Gallery, budget and docs

- [x] 8.1 Add the `InfographicGallery` composition (every template in both orientations, using the sample props in `remotion/sample.ts`). Verify that `npx remotion still` renders each frame offline with networking disabled.
- [x] 8.2 Add `npm run bench:infographics`, which renders 60 frames of each template and compares them with the pre-change baseline. Verify that every template is within 1.5× (design D7), or tune it down through the style bible toggles.
- [x] 8.3 Update `docs/SCRIPT_SYNTAX.md` (the `infographic` flag, element `atWord`, new chart types, new templates and props, icon names), `docs/ARCHITECTURE.md` (the kit, the planner timeline, the gating helper) and `README.md`. Verify that every documented prop exists in `templateProps.ts`.
- [x] 8.4 Update `.claude/agents/scene-director.md` (when to use the infographic opt-in and which template fits which data) and run `npm run sync-agents`. Verify that `.agents/` and `.codex/` copies are regenerated with the new text.

## 9. Integration checks

- [x] 9.1 Validate and render a scratch test script (outside `videos/`, not committed) that uses each infographic template with `infographic: true` in a captions-only video. Verify that `npm run validate` passes and that the contact sheet shows every template clear of captions and safe zones.
- [x] 9.2 Run `npm run typecheck` and `npm test` and verify that both pass.

## Workflow follow-up

- Owner reviews the gallery stills and per-channel `infographics` palette before merge.
- Archive the change with `/openspec-archive-change` after implementation is merged.

## 10. Always-on infographics (owner decision 2026-12-18)

- [x] 10.1 Make every infographic-category template draw in every overlay mode and presentation (`templateDraws`), remove the per-scene `infographic` flag, its validation and the "a third of body scenes" warning, and draw the source credit on infographic cards in captions-only only when the video shows source credits. Verify with a vitest truth table over every infographic template × overlay mode × presentation × role, and that an old `infographic` key is ignored.
- [x] 10.2 Update `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, `docs/ARCHITECTURE.md`, `README.md`, the scene-director agent and the make-video skill (keep the per-video `Sources` show/hide question; describe the captions-only overlay option as including infographic cards), then run `npm run sync-agents`.
