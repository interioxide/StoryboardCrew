# Design

## Context

- `remotion/Short.tsx` gives every scene its own `Sequence` and its own 3D canvas. A world can't live inside a scene, or it would restart with each one.
- `src/render/plan.ts` is the only place where words become frames. `remotion/` works everything out from the frame number.
- `remotion/lib/model/aim.ts` already solves a camera pose that puts a subject in the clear part of the frame (`aimAt`, `eyeOf`, `project`).
- `remotion/` may only `import type` from `src/`; `src/` may import pure code from `remotion/lib/`.
- Realistic views keep their pure maths in `remotion/lib/` and drawing in `remotion/three/`. This follows the same split.

## Goals / Non-Goals

**Goals:** pure, tested world and camera maths that later changes keep; drawing that is quick to replace.

**Non-Goals:** good-looking materials, water shaders, debris, the worker, new sound files, other places than a river, physics.

## Decisions

### 1. The world sits at the top of the script and is drawn once
`Short` draws one `WorldView` under all scene sequences, using the video's frame. `SceneView` draws only captions and watermark when the plan has a world.
*Instead of:* joining scenes with `continuesShot`, which carries only the camera over.

### 2. State is worked out from the frame alone
`worldAt(plan, frame)` applies every event that has started, in start order, each at its own progress from 0 to 1. A finished event is simply at progress 1, which is what makes changes last.
*Instead of:* stepping forward from the previous frame, which breaks out-of-order rendering.

### 3. Script shape

```json
"world": {
  "place": { "kind": "river", "width": 14, "depth": 3, "soil": 5 },
  "things": [{ "id": "log", "kind": "log", "size": [18, 0.6, 0.6], "at": [0, 0.3, 0] }],
  "events": [{ "scene": "s1", "atWord": 0, "do": "drop", "thing": "log" }],
  "stops": [{ "scene": "s1", "atWord": 0, "look": "log", "view": "act" }]
}
```

- Metres. x runs along the bridge, y is up from the bank, z points toward the viewer; the slice is at z = 0. The river bed is at `-depth`, the rock at `-(depth + soil)`.
- `things[].at` is where it ends up. Arrivals decide how it gets there. `standing: true` means it is there from the first frame.
- `events[].seconds` is optional.
- `stops[].look` is a thing's id, or one of `river`, `bed`, `site`.

### 4. Names

| What | Values |
|---|---|
| Thing kinds | `log`, `beam`, `stones`, `wall-box`, `footing`, `pier`, `deck`, `girder`, `cart`, `truck`, `person`, `bench`, `crane` |
| Arrive | `drop`, `crane-in`, `stack`, `pour` |
| Ground | `dig`, `scour`, `fill` |
| Water | `water` (`level` in metres from normal, `speed` as a multiple), `pump-out` (inside a `wall-box`) |
| Fail | `bend`, `crack`, `collapse`, `wash-away` |
| Show | `slice`, `close-slice`, `arrow`, `gauge` |
| World | `daylight` (`hour`), `rain` (`amount` 0–1) |
| Use | `cross` (`over` names what it crosses), `remove` |
| Views | `act`, `result`, `slice`, `reveal`, `detail` |

`fill` and `remove` are additions to the approved list: rebuilding needs broken pieces cleared and holes closed.

### 5. The camera is a smooth curve through solved poses
Each stop is solved with `aimAt`, then gives two knots: arrival, and leaving after a small drift. A monotone cubic runs through target, azimuth, elevation and log distance, so speed is continuous and nothing overshoots. A `cut` stop starts a new curve.
*Instead of:* `ease` between poses, whose speed jumps at each join when the distances differ.

Ground clearance lifts the eye gently rather than clamping it. Solid things are checked at plan time by sampling the path; a hit is a validation error that names the stop.

### 6. The slice moves the front edge of the ground
Terrain and water are drawn from the far side up to a front edge with a visible face. `slice` brings that edge back to z = 0, and things are clipped at the same plane. This shows soil and rock without solid-cutting maths.

### 7. Looks and limits come from the style bible
A new `world:` block holds blockout colours, default seconds for each action, lens, drift, view angles, the longest still stretch (3 s) and the most cuts (5; raised from 2 by `camera-style-choice`).

### 8. The blockout reuses existing sounds
Arrivals and failures use `impact`, `stamp_thud`, `whoosh` or `riser` as stand-ins. New sounds belong to the finishing change.

### 9. Thumbnail
The thumbnail draws the world at the last `reveal` stop, or the last frame when there is none.

## Risks / Trade-offs

- [Plain shapes may hide problems that only show with detail] → the blockout is judged for story, camera and rhythm only
- [A path can feel seasick] → smooth curve, and a test caps turning speed at stops the planner picks
- [The bridge story is not researched yet] → the fixture is marked as a draft; the real video goes through `/make-video`
- [River-only place] → place, actions and camera are separate files, so another place adds a file

## Migration Plan

Purely additive. Removing `world` from a script restores the old behaviour.

## Results of the bridge blockout (2026-12-30)

Measured on `tests/fixtures/living-world`, rendered at 1080x1920. Movement is the mean change between frames 0.2 s apart (36x64 grey, top 42 rows, 0 to 255).

| | Bridge blockout | Our older videos | Reference |
|---|---|---|---|
| Median change | 9.2 | 4 to 5 | 23 to 37 |
| Longest stretch with a change under 2 | 1.2 s | | |
| Speaking rate | 3.1 words/s | 2.5 to 3.0 | 3.1 and 3.6 |
| Length | 40.0 s | | |

- A 720p draft takes about 45 to 65 s to make on this machine.
- **Length is short of the 50 to 65 s aim.** The channel allows at most 125 words, and `measure-hook` counted 51.1 s for them, but trimming the pauses brings the video to 40 s. At this pace 50 s needs about 155 words, so the owner has to choose: a higher word limit for this format, a slower voice, or 40 s videos.
- Plain colours change little as the camera moves, so the median should rise with real surfaces. The target of 12 applies to that later change.
- Decisions that changed while building: the lens is 50 degrees, not longer, because a long lens stood the camera 80 m away; holds drift 4 degrees and 2.5% a second, because less counted as frozen in QA, and slow towards a limit on long holds (QA still counts 5.2% of frames as frozen, limit 5%); a crossing can go over several things end to end.
