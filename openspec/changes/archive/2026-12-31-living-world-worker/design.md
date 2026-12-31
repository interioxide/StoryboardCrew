# Design

## Context

See proposal.md for why. What exists and shapes the approach:

- `worldAt(plan, frame)` in `remotion/lib/world/state.ts` rebuilds the whole world for a frame by applying events in order. It has no memory between frames, so a pose must be worked out the same way.
- A `person` is five boxes and a ball in `Things.tsx`. Legs swing by `sin(travelled)`, so feet slide.
- `cross` moves things along a straight line with an eased start and end, at the height given by `footing`.
- `remotion/lib/ik2d.ts` has a tested two-bone solver, but only in a plane. The illustrated characters in `actor3d.ts` are flat cut-outs, so their drawing cannot be reused.
- `remotion/` may only `import type` from `src/`. Numbers a channel may want to change live in the style bible.

## Goals / Non-Goals

**Goals:** a figure that does not look stiff; poses that are pure functions of the plan and frame; one figure for all people in all worlds.

**Non-Goals:** a general animation system, facial acting, finger movement, cloth simulation. Surfaces are matte colours here and get their realistic finish in the next change.

## Decisions

**1. Built in code, not a downloaded model.** A rounded body from tapered capsules and smooth lathe shapes, with a sphere at each joint in the colour of the cloth over it. No free model with a suitable rig has been chosen, one would bring licence and look limits, and the design must be our own. Alternative: a rigged GLB with motion clips. Better cloth and hands, but clips cannot meet an exact spot or uneven ground without the same limb solving on top. If the stills (task 2.3) are not good enough, this is the point to reconsider.

**2. `person` stays the only kind.** It gets the new drawing and an optional `wear: { clothes, trousers, skin, hair, hat }` of hex colours. A second kind would leave two sorts of people in one world. Default look, my choice for the owner to judge: mustard work jacket with a pale band, dark teal trousers, brown boots and gloves, white hard hat, clean-shaven, simple eyes and nose, no moving mouth.

**3. Height comes from `size[1]`; proportions are fixed.** Scaling width separately would stretch the figure.

**4. Walking is planned as footfalls (`gait.ts`).** `footfalls(distance, height)` divides a crossing into a whole number of equal steps, near 0.42 × height each, with a half step first and last. Each foot has a list of places on the line. For the distance walked so far, the carrying foot is at its place and the other travels to its next one in an arc. Because it depends on distance and not on time, easing in and out needs nothing special and a planted foot cannot slide. Height under each foot comes from `footing`, so it follows banks, decks and sag. The hips drop slightly at each step and the arms swing opposite the legs.
A crossing taken over by another starts new footfalls from the feet's present places.

**5. Limbs are solved to a target (`limbs.ts`).** `reach3d(root, target, upper, lower, pole)` puts `solveTwoBoneIK` in the plane of the target and a pole direction, so knees bend forward and elbows down and out. Feet, tools and carried things give the targets. A target beyond reach straightens the limb and never stretches it.

**6. Jobs are cycles (`jobs.ts`).** `jobPose(job, p, seconds, height)` returns body lean, look direction, hand targets, tool place and contact times. Dig and hammer repeat a cycle a whole number of times (about 1.3 s and 0.7 s); point, look-up and wipe happen once and hold. The first and last 0.25 s ease from and to standing. Hands are placed from the tool's grip points, so they cannot leave the handle.
`work` changes only the person. A hole still comes from `dig` on the same word, so the two can be timed separately and `dig` keeps its present meaning.

**7. Script form.**

```json
{ "scene": "s2", "atWord": 3, "do": "work", "thing": "ana", "job": "hammer", "at": [2, 0.9, 0], "seconds": 2.1 }
{ "scene": "s3", "atWord": 0, "do": "cross", "thing": "ana", "end": [6, 0, 0], "carry": "plank" }
```

`at` is required for dig, hammer and point. A carried thing must be `standing`, within reach of the start, at most 2.4 m across the way they walk and 0.6 m deep and high. It is never turned, so long things are laid across that way. Its `at` is where it is set down, so it also needs `from`, the place it starts; both are in metres, like everything else.
Pick-up and set-down take the first and last 0.85 s of the crossing, during which the person stays put.

**8. State.** `ThingState` gains `feet`, `job` and `holds`. They are filled in `worldAt` only for people, so other things cost nothing more.

**9. Style bible.** `world.worker: { walk_m_per_s_max: 2.2, colours: {...} }`; how far a person reaches follows from their body, so it is not a setting, and `world.seconds.work`. Changed together in the types, the fallback and both channels, as the last change required.

**10. The bridge draft's walkers.** The first walks 23 m in 3.4 s and the last 21 m in 6 s; at 2.2 m/s they can cover about 7 m and 13 m. The first now starts on the far bank, steps out on the log and backs off when the cart comes; the last stops part of the way over. Words, other events and camera stops stay the same.

**11. Camera.** `work` gets an `act` stop and no `result` stop, since nothing is left to show from higher up. The camera already follows a thing that travels.

**12. People are never hurt.** Arrivals and failures on a person are rejected. Workers leave a deck before it falls.

## Risks / Trade-offs

- [Still looks stiff or toy-like] → The owner sees stills before any movement is built, then a clip before the bridge uses it. Lean, hip drop, head turn and arm lag are in from the start.
- [Gaps or hard edges at shoulders and hips when bending] → Overlapping joint spheres, and a still of every job from four sides.
- [Slower frames with several people] → Shared geometry, one set for all; measured in task 6.2 against the frame time before this change.
- [The figure looks more finished than the plain world] → Expected until the next change. The video stays marked as a blockout.
- [Small on a phone] → At bridge distances the worker mostly gives scale. Jobs need an `act` or `detail` view.

## Measurements

Time per frame of `tests/fixtures/living-world/` before this change: 67 ms at frames 60, 900 and 1300 (one tab, full size, best of three runs of 25 frames).

After this change: 66–67 ms at the same frames. The browser may hold frames to its own refresh rate, so a small slowdown could be hidden.
