# Proposal

## Why

A character marked `continues` keeps their pose and emotion across a cut, but not where they are, how they're moving, what they wear or what they hold. A walk or chase that runs through several scenes stops dead at each cut and restarts somewhere else.

## What Changes

- **Movement continues.** A walking or running character crosses the cut without stopping. In the same place they carry on from the exact spot; in a new place they come in from the matching side at the same pace. People in a chase keep their distance.
- **Position continues.** Someone standing or sitting stays put when the next scene is in the same place.
- **Clothes and held items continue** unless the scene sets something different.
- **One unbroken shot, when the script asks.** A new scene field, `continuesShot`, joins a scene to the one before it with no cut. Other scenes keep their own camera and transition.
- **Validation** catches jumps, and joins that can't work.

Existing videos would render differently only if a script already uses `continues`; everyone else's scenes stay the same. `continuesShot` is optional.

## Capabilities

### New Capabilities
- `continuous-movement`: carrying a character's position and travel from one scene into the next, in the same place or a new one.
- `continuous-shot`: playing two scenes in the same place as one unbroken camera shot.

### Modified Capabilities
- `character-continuity`: continuing characters also keep their clothes and held items. This capability comes from `connect-story-animation`, which must be archived first.

## Impact

- **Script schema:** `continuesShot` on a scene; `continues` does more.
- **Code:** `src/script/carryOver.ts`, `src/script/checks.ts`, `src/render/plan.ts`, `src/render/types.ts`, `remotion/lib/actor3d.ts`, `remotion/lib/clothSway.ts`, `remotion/three/Scene3D.tsx` and `remotion/Short.tsx`.
- **Guidance:** `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`, and the scene-director and scene-reviewer agents.
- No new dependencies.
