# Design

## Context

See `proposal.md` for why, and `docs/superpowers/specs/2026-12-31-universal-one-take-design.md` for all six steps.

What shapes the approach today:
- Everything reads the ground through `groundAt`, `rockTop` and `usualWater` in `remotion/lib/world/terrain.ts`. That is the natural place to branch.
- `state.water` is one level and one speed. The camera, sounds, checks, boxes and `wading` all read it.
- The finished ground and water shaders (`real/Land.tsx`, `real/River.tsx`) have the river's heights, track and flow direction written into them.
- `views.ts` and `autoStops.ts` take the size of the site from `place.width`; `reveal` shows at most 16 m either side.
- `remotion/lib/model/tsunami.ts` already has the wave rules: speed from depth, and height from shoaling.
- The world is a pure function of plan and frame, and must stay so.

## Goals / Non-Goals

**Goals**
- The world-director can describe a coast, mountain, plain, lake or harbour without code changes.
- River worlds give the same pixels as before.
- Steps 2 to 6 can add to this without changing the place's format.

**Non-Goals**
- Caves, rooms, the inside of things, space, and scales other than metres (step 4).
- Ready-made models and built shapes as things (step 2).
- Fluid simulation, or waves that react to each house.
- Letting things break by themselves when a wave comes. The script says so with `collapse` or `wash-away`, as for the river.

## Decisions

**1. A second kind of place beside `river`.** `place` becomes a union: `{ kind: "river", width, depth, soil }` as now, or `{ kind: "land", ... }`. The ground functions branch on `kind`; the river's branch is today's code, untouched. *Alternative:* rewrite the river as a description, as the approved design words it. Rejected for now, because its shaders are tuned to it and the bridge must not change. To the owner and the roles nothing differs.

**2. The format of a described place.**
```
kind: "land"
size: [across, back]            metres, up to 400 by 300; the middle is 0, 0
forms:    [{ id, kind, at: [x, z], size: [x, z], height, turn? }]        up to 12
layers:   [{ material, thick }]                                         1 to 5, top down; the last goes on for ever
water:    [{ id, kind: sea|river|lake, level, area?, flow?: { toward, speed }, rough? }]   up to 4
surfaces: [{ material, at?, size?, above?, below? }]                    up to 8, later ones on top
around:   [{ kind, at?, size?, density }]                               up to 6
```
Heights are metres from 0. Materials for surfaces: grass, dry grass, sand, snow, rock, mud, asphalt, concrete. For layers: topsoil, sand, clay, gravel, rock, basalt. Surroundings: trees, palms, pines, rocks, houses, buildings, mountains.

**3. Ground is a sum of smooth height functions.** Each form is a pure function of x and z that fades out at its edge; `cliff` and a broken `lift` use a narrow step. Pits and lifts are applied after. A height field cannot hold caves or overhangs, so those wait for step 4. *Alternative:* a voxel or mesh ground, too heavy for CPU rendering.

**4. Large places are compressed.** A real tsunami crosses hundreds of kilometres over 4 km of water, which cannot share a shot with a house. The place is drawn as a shortened model at house scale, with true numbers on a `gauge`. The researcher notes what was shortened, and the script never claims the picture is to scale.

**5. Water becomes a list.** `state.waters` holds each body's level, speed and waves. The river fills it with one body and `state.water` stays as a getter to it, so its readers don't change. Height at a spot and frame comes from one function, `surfaceAt(plan, state, x, z)`, used by drawing, floating, camera clearance, sounds and checks, so they cannot disagree.

**6. A wave is planned, not simulated.** Its path is cut into short steps, and each takes time in proportion to 1 / `waveSpeed(depth)`, scaled so the whole trip fills the event's seconds. Height follows `shoaled`, capped where it breaks at 0.8 of the depth. Past the shoreline the front climbs to a run-up height taken from the event, then drains. `lead: "trough"` puts a dip in front.

**7. `shake` moves the ground group and adds a small camera shake.** Strength comes from the style bible with a hard limit, uses fixed noise by frame, and fades in and out. Captions sit outside the 3D canvas and stay still.

**8. New drawing files, shared noise.** `real/Terrain.tsx`, `real/Waters.tsx` and `real/Around.tsx` draw described places; `Woods`, `Grass`, `Sky`, `Rain`, bursts and things are reused through the ground function. Each vertex carries its surface weights, so one shader covers all materials. Mesh lines are denser near the stops and thin out with distance. Beyond the described size the ground runs on to hills or open sea and into haze, so no edge shows.

**9. How much a stop shows.** A stop gets an optional `across` in metres, which replaces the style bible's `most_m`. Moves longer than 40 m may take up to a new `travel_far_s`, so a trip from the sea to the coast does not blur.

**10. Hidden until approved.** `PLACES.land.ready` stays `false` until the owner approves the sample, as was done for the river. The roles' instructions are written before that and tested with stories that are not rendered.

**11. Draft first.** The sample is shown as a blockout, then as stills, then as the finished video. Story and camera problems are cheap to fix in the first, looks in the second.

## Risks / Trade-offs

- [Places look alike or plain] → Three unlike test places (tropical coast, snowy mountain lake, dry plain with a road) are judged in stills before the sample is rendered.
- [The big wave looks like a moving sheet] → Give it a steep front, foam, spray, dirt when it runs over land, and wreckage from `wash-away`; look at it close up early, in task 4.4.
- [Two ground paths to maintain] → Both sit behind the same functions, and the same tests run on both kinds.
- [Render time] → Measure after the first finished stills, not at the end.
- [A world-director makes an impossible place] → Errors give the ground height and water reach at the spot, so it can fix it without reading code.

## Migration Plan

Additive. Rolling back means setting `PLACES.land.ready` to `false`; river videos are not affected.
