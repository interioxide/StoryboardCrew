# Proposal

## Why

The infographic scene templates (`data-chart`, `size_comparison`, `stat-pop`, `timeline`, the comparison cards) are basic flat cards that look out of place beside the cinematic 3D scenes, and with the default `captions-only` overlay mode none of them can appear. Their motion is simple: a single pop or one ease-out, not synced to the narration (for example, `size_comparison` animates from the scene's first frame, not on its reveal word). Several also read colors from the built-in default style bible instead of the video's channel. Data-heavy explainers need infographics that look professional, move smoothly and cinematically, and can be used in the default videos.

## What Changes

- **Always-on infographics:** every infographic-category template draws in every video, `captions-only` included. Every other overlay keeps today's gating. On-screen source credits follow the per-video show/hide choice `/make-video` asks for.
- **Shared cinematic infographic motion kit** (hybrid 2D look with depth): a depth stage with parallax layers, a slow camera drift, staggered spring entrances, path draw-on, shape morphs, a light sweep on reveals, soft depth shadows, value counters reused from the number-ticker math, and exit choreography before the scene cut. All of it is deterministic and driven by the frame number.
- **Word-synced reveals:** each template element (a bar, a series, a timeline event, a pictogram fill, a comparison side) can land on a spoken word through `atWord`. By default the whole card is keyed to the scene's `revealAtWord`. No element animates before its reveal frame.
- **Upgrade the data templates:** `data-chart` (adds `area` and `stacked-bar` chart types, smooth curves, nicer axes and gridlines, value labels, a highlighted callout point), `size_comparison` (real icons, dense grids up to 100 units), `stat-pop`, `timeline`.
- **Upgrade the comparison cards:** `comparison-split`, `then-vs-now`, `myth_vs_fact`, `did-you-know`, `map-pin`.
- **New infographic templates:** `ranking-race` (bars re-rank across 2–6 time steps), `gauge` (progress ring or semicircle meter), `process-flow` (2–6 connected steps with arrows that draw on), `pictogram` (icon grid for "N in 100" stats).
- **Open pictogram icon set:** a licensed MIT icon library (Phosphor) bundled locally, picked by name in `templateProps`, logged in `assets/LICENSES.csv`.
- **Style-bible driven:** a new `infographics:` section in every channel's `style_bible.yaml` (series palette, motion timings, depth strength, drift speed). Templates read the video's own channel style bible, not the built-in default.
- **New OSS packages** (free, CPU-only, offline at render time): `@remotion/paths`, `@remotion/shapes`, `@remotion/noise` (pinned to the project's Remotion version), `d3-scale`, `d3-shape`, `d3-interpolate`, `flubber`, `@phosphor-icons/react`.
- **Docs and agents:** `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, `docs/ARCHITECTURE.md`, `README.md`, `config/templates.json` hints, and the `scene-director` agent learn the new props and templates, and that infographics always show.

**Existing videos:** a video in the default `captions-only` mode now shows a card on every scene that uses an infographic template (charts, stats, timelines, did-you-know, map pins and the rest) when it is re-rendered. A video in `full` mode whose scenes use an upgraded template will render differently: new look, motion and timing, with the same props still valid. No existing `templateProps` become invalid (**not breaking** for `script.json`).

## Capabilities

### New Capabilities
- `infographic-templates`: the 2D infographic scene templates — when they draw (always, in every overlay mode and presentation), their shared cinematic motion and depth, word-synced element reveals, the template catalog and its props, pictogram icons, and style-bible theming.

### Modified Capabilities
<!-- None: whiteboard-sketch (cinematic-overlays-and-whiteboard) and numberTickers (number-ticker) keep their current requirements; the kit reuses ticker math without changing its behavior. -->

## Impact

- **Renderer:** `remotion/templates/*` (rewrites of the infographic templates plus new files), a new `remotion/infographics/` motion kit, and `remotion/Short.tsx` (the template gating at `showTemplate`).
- **Schema and planning:** `src/script/scriptJson.ts` `src/render/templateProps.ts` (new and extended prop schemas), `src/render/plan.ts` (resolves per-element `atWord` to frames), `src/script/checks.ts` (validation and warnings), `src/config/styleBibleTypes.ts` (`infographics` section).
- **Config:** `config/templates.json` (new entries, category tags), `channels/*/style_bible.yaml` (new `infographics:` section), `assets/LICENSES.csv` (icon set row).
- **Dependencies:** the 8 packages listed above, all MIT, ISC or Remotion-licensed and bundled offline.
- **Docs and agents:** README, `docs/`, `.claude/agents/scene-director.md`, then `npm run sync-agents`.
- **Render cost:** stays CPU-only. The kit avoids full-frame CSS blur and multi-copy motion-blur trails. The extra render time for an infographic scene should stay small; the design sets a budget.
