# Proposal

## Why

People in a living world are stiff block figures that slide more than walk and cannot do any work. How-it-works videos need a person who visibly digs, carries and builds, both for scale and for the hands-on moments. This is the second of four changes; the owner approved the first one's story, camera and rhythm on 2026-12-30.

Owner-approved design: `docs/superpowers/specs/2026-12-30-living-world-explainer-design.md` (The worker figure).

## What Changes

- Every `person` in a world is drawn as one rounded, fully 3D adult worker with matte clothes and a hard hat.
- A thing of kind `person` may set its clothes, trousers, skin, hair and hat colours.
- Walking puts each foot down in one place and keeps it there, on banks, decks and slopes.
- A new `work` event makes a person dig, hammer, point, look up or wipe their forehead at a spot, with the right tool in hand.
- `cross` can `carry` a small thing, which is set down where the script placed it.
- `validate` rejects impossible work and warns when someone would have to walk unnaturally fast.
- A short test world shows every action, for the owner to approve as stills and then as a clip.
- The bridge draft uses the new worker. Its walkers cover less ground, because two of them move faster than a person can walk. Its story, words and camera stops stay as approved.

**Not in this change:** realistic surfaces, water and light; new sound files; two people carrying one thing; running, climbing or sitting; speech or talking to the camera; use by `/make-video`; the word limit, order of work and one-take scope, which stay as they are.

**Existing videos do not render differently.** Only scripts with `world` are affected, and none has been published.

## Capabilities

### New Capabilities
- `world-worker`: the 3D person in a living world, how they look, walk, work and carry, and the checks on them

### Modified Capabilities

None. `living-world` is still an open change (`living-world-blockout`), and its requirements stay true.

## Impact

- New: `remotion/lib/world/{gait,limbs,jobs}.ts`, `remotion/three/world/Worker.tsx`, `tests/fixtures/world-worker/`, tests beside the existing world tests
- Changed: `remotion/lib/world/{actions,types,state,autoStops}.ts`, `remotion/three/world/Things.tsx`, `src/script/{worldSchema,worldChecks}.ts`, `src/render/planWorld.ts`, style bible types, fallback and both channels' `style_bible.yaml`, `tests/fixtures/living-world/`
- Docs: `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`
- No new dependencies, downloads or licences: the figure is built in code
