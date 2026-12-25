# Design

## Context

See proposal.md (Why) and `specs/infographic-templates/spec.md` (requirements).

The current state that shapes the approach:

- **Gating** is one expression in `remotion/Short.tsx` (`showTemplate`). `captions-only` hides every template except outro and shoutout. In `full` + `cinematic`, the only templates that draw are `data-chart`, `size_comparison`, `full_cutaway`, `host_plus_*` and the hook's template.
- **Templates** live in `remotion/templates/`, about 2,300 lines in total. They draw with inline CSS and SVG, use `Pop` (a spring) and `easeOut`, and position themselves with `frameOf` / `templateBoxes` / `layoutOf`. `StudioTemplates.tsx` reads colors from `DEFAULT_STYLE_BIBLE`, not the plan's channel style bible (`plan.styleBible`).
- **Timing:** the planner (`src/render/plan.ts`) gives each scene `revealFrames` (the scene reveal, keyed to `revealAtWord`, plus stepped reveals for `character-bullets` and `timeline`). Templates get the scene's `words` (with `startMs`) through `ScenePlan`. `numberTickers` already have frame-pure rolling-digit math (`remotion/components/NumberTicker.tsx`, spec `number-ticker`).
- **Props** are validated by the zod schemas in `src/render/templateProps.ts`. `config/templates.json` gives agents the prop hints.
- **Rules:** CPU-only, no render-time network, `remotion/` may only use `import type` from `src/`, and colors and timings come from the style bible.

## Goals / Non-Goals

**Goals:**
- One shared motion and depth kit that every infographic template uses, so the look and motion stay consistent and are tuned in one place.
- Word-accurate element timing resolved in the planner (Node side), so templates stay pure renderers.
- Backward-compatible props. Every existing `templateProps` stays valid.
- A preview gallery to judge the look without making a video.

**Non-Goals:**
- No Three.js or 3D-mesh charts. The hybrid 2D look is the chosen direction; in-world `screen` charts stay as they are.
- No Lottie or After Effects import, and no free-form motion editor.
- No changes to `whiteboard-sketch`, the `numberTickers` overlay, the outro or shoutout cards, the `host_plus_*` / `full_cutaway` templates, or `title-card`.
- No change to `full`-mode gating for existing templates, apart from adding the new templates to the cinematic allow-list.

## Decisions

### D1. Infographic templates always draw, tagged by a category
`config/templates.json` entries gain `"category": "infographic"`. `templateDraws` (`remotion/lib/templateGate.ts`) returns true for closing cards and for any infographic-category template, in every overlay mode and presentation; other templates keep the old rule (captions-only draws none; full + cinematic draws the hook's and an allow-list; full + non-cinematic draws all). In captions-only, an infographic scene passes its source credit through, and the credit itself is set only when the video shows source credits (`SourceCredit: show` / channel `sourceCredit.enabled`), which `/make-video` asks per documentary video.
- *History:* the first build used a per-scene `"infographic": true` opt-in. The owner then chose always-on (2026-12-18), so the flag was removed (old keys are stripped by the schema) together with its validation and the "more than a third" warning.
- *Alternatives:* a per-scene opt-in (replaced; too easy to forget, and the owner wants the cards on every data beat), or a video-level switch.

### D2. A motion kit in `remotion/infographics/`
- `stage.tsx` — `<InfographicStage>`: a background gradient, a mid layer (a subtle grid or soft shapes made with `@remotion/noise`), and the foreground card. It applies a camera drift (scale and translate at `infographics.drift_pct_per_s`, never zero) and parallax (each layer offset × its depth factor × `infographics.depth`). The shadow is a layered `box-shadow` on the card only (no CSS `filter: drop-shadow`, which is too slow on CPU). The static backdrop and the soft mid layer are painted once per scene to bitmaps and moved only by transforms, which keeps the render inside the 1.5× budget.
- `motion.ts` — pure helpers: `stagger(i, base, step)`, `enter(frame, at, preset)` (spring presets taken from the style bible's `infographics.motion`), `exitProgress(frame, duration, exitFrames)`, `countUp(...)` (reusing the ticker's easing and format helpers, moved into a shared pure module that `NumberTicker` imports too, so ticker behavior is unchanged), and `lightSweep(frame, at)`.
- `draw.tsx` — path draw-on (`@remotion/paths` `evolvePath` / `getLength`), shape morph (`flubber` for icon→icon and bar→slice morphs, with precomputed interpolators cached per props), and smooth curves (`d3-shape` `curveMonotoneX`, `area`, `stack`, `arc`, `pie`).
- `scale.ts` — axes (`d3-scale` `scaleLinear().nice()`, `scaleBand`, `.ticks()`) and number formatting.
- `icons.tsx` — a curated map from names to Phosphor `fill` and `duotone` icons. It is the source of the allowed `icon` names (exported as a plain list for Node-side validation, kept in `config/infographic-icons.json` so `src/` doesn't import React).
- *Alternatives:* framer-motion or GSAP (time-based, not frame-pure in Remotion, and GSAP's license is not OSI-approved); hand-rolled path math (more code to own); `@remotion/motion-blur` `<Trail>` (renders N copies per frame, too costly on CPU). Instead, each entrance uses a 2–3 frame directional "smear": a scaleX/skew stretch on fast transforms.

### D3. Element timing resolved in the planner
`src/render/plan.ts` gains `infographicTimeline(template, props, words, fps, revealFrame)`, which returns `ScenePlan.elementFrames: Record<string, number>`. The keys are things like `bar:2`, `series:1`, `event:3`, `step:0`, `side:left`, `value`, `exit`. An explicit `atWord` maps to the word's start frame; otherwise the stagger comes from the reveal frame, using the style bible's `infographics.stagger_frames`. The exit starts `infographics.exit_frames` before the scene ends, unless the next scene is `joined`. Templates read `elementFrames` and never look at words. This gives one place to unit-test timing, and the "never before reveal" guarantee is enforced with a clamp.
- *Alternative:* compute timing in each template (duplicates logic, and it can't be tested in Node without React).

### D4. Style bible `infographics:` section
It is added to `src/config/styleBibleTypes.ts` (required) and to both channels' `style_bible.yaml`:
`series_palette` (3–6 non-pure hex), `positive`/`negative` colors, `card` (fill, ink, radius), `depth` (0–1), `drift_pct_per_s`, `stagger_frames`, `exit_frames`, `count_up_frames`, `spring` presets (`enter`, `pop`), and `sweep` (on/off). The values for each channel are the owner's call; defaults derive from the existing `character.palette`. Templates read `plan.styleBible.infographics`. As part of this change, `StudioTemplates.tsx` stops reading `DEFAULT_STYLE_BIBLE`.

### D5. Template catalog and props
- Extended, with all new fields optional: `data-chart` (`chartType` adds `area` and `stacked-bar`; `highlight`; per-label `atWord[]`; per-series `atWord`), `size_comparison` (`icon`, total up to 100), `timeline` (`events[].atWord`), `comparison-split` / `then-vs-now` / `myth_vs_fact` (`leftAtWord`, `rightAtWord`), `stat-pop` (`atWord`).
- New: `pictogram` `{ label, total (≤100), count, icon?, highlightCount?, highlightIcon?, valueText? }`; `gauge` `{ label, value, max, style: ring|semicircle, unit?, bands?[] }`; `ranking-race` `{ title, steps: string[2..6], items: { name, color?, values[] }[3..8] }`; `process-flow` `{ title?, steps: { label, icon?, atWord? }[2..6] }`.
- Each template is its own file in `remotion/templates/`. The old `StudioTemplates.tsx` exports are split so `size_comparison` and `myth_vs_fact` move out of it.

### D6. Dependencies
| Package | License | Use |
|---|---|---|
| `@remotion/paths`, `@remotion/shapes`, `@remotion/noise` | Remotion (same as current) | draw-on, shape primitives, organic drift; pinned to `4.0.547` like the other `@remotion/*` packages |
| `d3-scale`, `d3-shape`, `d3-interpolate` (+ `@types/*`) | ISC | axes, curves, arcs, stacks, color/number interpolation |
| `flubber` | MIT | SVG shape morphing |
| `@phosphor-icons/react` | MIT | pictogram and step icons, bundled with no fetch |
Each package gets a row in `assets/LICENSES.csv` (the icon set is a visual asset). Nothing is loaded from a CDN.

### D7. Render budget and verification
- Budget: an infographic scene renders at most 1.5× the time of the same scene with the pre-change template, measured with a fixed sample on the dev machine (`npm run bench:infographics` renders 60 frames of each template from the gallery).
- A `InfographicGallery` composition in `remotion/Root.tsx` (props from `remotion/sample.ts`) shows every template in 9:16 and 16:9 for visual review and still renders.
- Tests (vitest, Node): the timeline resolver, safe-zone containment of computed boxes (at max drift), the schemas, icon-name validation, gating truth table, and frame determinism of the pure motion helpers.

## Risks / Trade-offs

- [Visual regression for `full`-mode videos that use upgraded templates] → Props stay compatible. The change is intended, and the proposal states it. The gallery stills let the owner sign off before merge.
- [Phosphor bundle size] → Import named icons only, through the curated map, so tree-shaking keeps unused icons out.
- [`flubber` morph cost on complex icons] → Precompute interpolators once per scene with `useMemo` keyed on props. Morph only simple shapes (bar↔slice, square↔icon silhouette).
- [Drift and parallax pushing content past safe zones] → Boxes are inset by the maximum drift offset, and a containment unit test runs at maximum drift for both orientations.
- [Dense 100-icon grids at 9:16 become tiny] → The auto-fit has a minimum icon size, and validation warns when the fitted icon would be under that size, suggesting `valueText` instead.
- [Always-on infographics change existing captions-only videos on re-render] → Only infographic-category templates draw; the scene-director picks a non-infographic template (`title-card`, `character-bullets`) for beats the 3D scene should carry alone.
- [The 1.5× budget is not met] → Reduce the layers (drop the mid noise layer, then the sweep) through style bible toggles before merging.

## Migration Plan

1. Add the packages and the style bible section (required), filling both channels' YAML in the same change so `validate-channel` passes.
2. Ship the kit and templates behind the existing template names. Old props keep working.
3. No `script.json` migration is needed. To use infographics in captions-only videos, a scene adds `infographic: true`.
4. Rollback: revert the change. Scripts that use `infographic: true` or the new templates would then fail validation, which is a clear error rather than a silent misrender.

## Open Questions

- The exact `infographics` palette values per channel. Defaults are derived from the current palette, and the owner can retune them later in YAML with no code change.
