# Proposal

## Why

One-take videos can only happen at a river, so most topics fall back to separate scenes. The owner wants them for any story. This is step 1 of the approved design in `docs/superpowers/specs/2026-12-31-universal-one-take-design.md`: any outdoor land and water, described in the script instead of coded.

## What Changes

- A world's `place` can be described: landforms, ground layers, water bodies, surfaces and surroundings. `river` stays as it is.
- New actions: `wave`, `shake` and `lift`. `water` can name which body it changes.
- New things: `house` and `boat`. Boats float.
- Camera stops can look at a landform or a water body, and say how many metres to show.
- `validate` checks described places, and keeps people away from waves.
- Sounds for the sea, a breaking wave and a rumbling ground.
- `world-places`, the role instructions and the camera question cover outdoor land and water, once the owner has approved the sample.
- A tsunami sample, from the sea floor to the coast, for the owner to approve.

Existing videos render the same: river worlds keep their own drawing code, and videos without a world are not touched.

## Capabilities

### New Capabilities
- `world-land-and-water`: describing outdoor places for a living world, and how their ground and water change.

### Modified Capabilities
- `one-take-videos`: one-takes are offered for stories on any outdoor land and water, not only a river.
- `camera-style-choice`: which stories count as having no place ready.

## Impact

- Code: `src/script/worldSchema.ts`, `src/script/worldChecks.ts`, `src/cli/world-places.ts`, `remotion/lib/world/`, `remotion/three/world/`, the `world` block of every channel's style bible.
- Instructions: researcher, scriptwriter, world-director, scene-reviewer, the make-video skill (then `npm run sync-agents`).
- Docs: `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`.
- No new dependencies. Any new sound file is free and logged in `assets/LICENSES.csv`.
