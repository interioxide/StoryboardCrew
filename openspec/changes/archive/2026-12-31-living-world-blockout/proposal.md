# Proposal

## Why

How-it-works videos show a new picture for each sentence, while the reference reels the owner chose build one world and keep changing it. This is the first of four changes toward that style. It delivers a plain, untextured version of the world and its camera, so the owner can judge story, movement and rhythm before any detailed art is made.

Owner-approved design: `docs/superpowers/specs/2026-12-30-living-world-explainer-design.md`.

## What Changes

- `script.json` accepts one top-level `world`: a river place, the things in it, events on spoken words, and camera stops.
- Events change the world and stay: arrivals, digging, scour, water, failures, a slice through the ground, arrows and gauges, daylight, rain, and crossings.
- One camera path runs through the whole video, with stops filled in where the script gives none.
- World videos need no `scene3d` in their scenes, are captions-only and end on the payoff.
- Everything is drawn in plain shapes, marked "blockout" on screen.
- `validate` checks worlds and warns about still or empty stretches.
- A bridge-over-a-river fixture proves it end to end.

**Later changes, not part of this one:** the 3D worker; realistic surfaces, water and debris; new sounds; the Build-and-Fix script format, colour-by-meaning captions and agent instructions; making the style the default.

**Existing videos do not render differently.** Nothing changes unless a script has `world`.

## Capabilities

### New Capabilities
- `living-world`: one lasting 3D world for a whole video, changed by word-timed events and filmed by one camera path

### Modified Capabilities

None.

## Impact

- New: `remotion/lib/world/`, `remotion/three/world/`, `src/script/worldSchema.ts`, `src/script/worldChecks.ts`, `src/render/planWorld.ts`, `tests/fixtures/living-world/`
- Changed: `scriptJson.ts`, `checks.ts`, `validate.ts`, `check-scenes.ts`, `plan.ts`, `types.ts`, `Short.tsx`, `Thumbnail.tsx`, style bible types and both channels' `style_bible.yaml`, `src/qa/validate.ts`
- Docs: `README.md`, `docs/ARCHITECTURE.md`, `docs/SCRIPT_SYNTAX.md`
- No new dependencies
