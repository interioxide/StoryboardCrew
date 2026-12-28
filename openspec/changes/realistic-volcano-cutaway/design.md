# Design

## Context

See proposal.md for motivation. The dam (`section`) and river (`works`) cutaways set the pattern this follows:

- Pure geometry in `remotion/lib/model/{damSection,pierSection}.ts`, drawn by `DamSection.tsx` / `PierSection.tsx`.
- Per-pixel ground, rock, sky, water and plants in `remotion/three/engineering/cutawayMaterials.ts`; shared helpers in `cutaway.tsx`.
- Camera flights in `remotion/lib/model/cutawayCamera.ts`, handed to the stage through `Subject.flight` and `Subject.shot` in `subject.ts`.
- The view is chosen in `modelSubject.tsx`, described in `src/script/scriptJson.ts`, and checked in `src/script/modelChecks.ts`.

Limits found:

- A flight is one orbit around one framing box per scene. It cannot travel between places or change on a word.
- `Overlay.tsx` no longer draws `notes`, so a height exaggeration could not be labelled.
- `EngineScene.tsx`, `Overlay.tsx`, `Solid.tsx`, `SubjectScene.tsx`, `engineSubject.tsx` and `subject.ts` have uncommitted edits from separate motorcycle work, along with a new `MotorcycleShell.tsx`.

## Goals / Non-Goals

**Goals:**
- One volcano, in metres, that every shot looks at.
- Camera aim that can be tested as numbers, not only by looking.
- Frame time within the existing `bench:engineering` limit of 2x.

**Non-Goals:**
- Photo-realism equal to filmed footage. The target is the dam and river cutaways' level.
- Shield, cinder cone and caldera volcanoes.
- Pyroclastic flows and mudflows in this view; the stage view still shows them.
- Changing the general `scene3d` bushes, smoke or cameras.

## Decisions

**1. A new `volcano` block on `scene3d.machine`, beside `section` and `works`.**
It holds `show` (events, with the shared word timing) and `shots`. Reusing `works` was rejected: its items and checks are about building a pier. The block cannot be combined with `section`, `works`, `cut`, `explode`, `heat`, `erupt` or `exaggerate`.

**2. One pure geometry file, `remotion/lib/model/volcanoSection.ts`.**
From the sheet's figures it gives land height at any point, the cut outline, uneven layer lines, pipe path, magma-zone outline, lava path and named places. The profile comes from the existing `coneHeight`, plus seeded gullies, an uneven rim and a shoulder so no cone is perfectly symmetrical. The lava path steps downhill over that same land, so it cannot run uphill.

**3. Slopes as a displaced mesh with a rock shader.**
A radial heightfield, finer near the summit, with colour from slope, height and gullies: ash grey above, forest below. The front half is removed for cut views, and the cut face is a shader plane like the dam's bedrock. A fully ray-marched mountain was rejected as too slow on CPU rendering.

**4. Plants reuse `planted()` and `plantMaterial` with new tree density rules.**
Instanced plants near the camera; a canopy texture on the slope far away, since single trees would be under a pixel. The river view already proves these plants.

**5. Ash as many small lit sprites with an eroded noise edge.**
Each sprite has a painted cloud texture with depth, lit from the sun side, turning and growing by a formula of time, sorted by distance. This hides circle outlines because no sprite has a round edge. Volume ray-marching was rejected on cost; `dust-cloud` was rejected because its circles are the problem.

**6. Close-ups are separate detail at the same coordinates.**
Grains, melt pockets, bubbles and pipe walls are drawn only when a shot looks at them, placed where the wide view shows them. Real scale spans kilometres to metres, so the pipe and pockets are drawn wider than real; they are illustrative and never measured on screen.

**7. The camera is a list of shots, solved from named places.**
Each shot has `look` (a place), `move`, `atWord` and `join`. Places: `whole`, `mountain`, `summit`, `crater`, `vent`, `flank`, `lava`, `cut`, `pipe`, `gas`, `zone`, `pocket`, `layers`, `column`. Moves: `skim`, `dive`, `descend`, `rise`, `orbit`, `push`, `pull-back`, `hero`, `drift`.

`remotion/lib/model/volcanoCamera.ts` solves the end position first: distance and height that put the place's box inside the safe frame above the captions, for the actual aspect ratio. The move then only decides how the camera gets there. Joined shots start from the previous shot's exact end pose. A clearance step lifts the path above the land. Everything is pure, so tests can project a place to the screen and check every frame's clearance. Extending `Flight` was rejected, since it stores only angles around one box.

The caption band and safe zones come from the style bible, never from constants.

**8. The stage takes an optional exact camera.**
`Subject` gains an optional `camera(tSec, durationSec, aspect)` returning position, target, roll and lens; when present, `SubjectScene.tsx` uses it in place of its own framing. This is the only edit to the files with uncommitted work.

**9. Look values live in the style bible's `engineering` block.**
Glow stays at the channel's existing bloom limits; lava reads as hot through colour, crust and light on nearby rock.

**10. Build in a separate git worktree on its own branch.**
This keeps the uncommitted motorcycle edits out of the change. The two are joined after that work is committed.

## Risks / Trade-offs

- [The same stage files are being edited elsewhere] → One small optional hook, in a worktree, merged last.
- [Render time grows with sprites and plants] → Cap counts per shot; check `bench:engineering` at the end of each drawing group.
- [Sprites flicker or sort differently between tabs] → Seeded scatter and depth sort from the frame's own camera; a test draws one frame twice.
- [A solved camera feels mechanical] → Moves keep the existing eased flights and a slight sway, but settle on the solved pose.
- [The look falls short after the geometry is finished] → Stills review after the exterior group, before the other parts are built.
