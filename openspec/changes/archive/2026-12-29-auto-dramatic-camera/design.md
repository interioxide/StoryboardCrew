# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `Scene3dSchema` applies `.default("dolly-in")`, so after parsing nothing can tell "left out" from "chose `dolly-in`".
- Scripts are parsed separately in `checks.ts` (twice), `video.ts`, `check-scenes.ts`, `bench-set-pieces.ts` and `benchFrames.ts`. `checks.ts` applies `withCarriedState` first, because a `continues` character takes its action and expression from the scene before.
- `buildPlan` later adds object close-ups (`injectAutoObjectZoom`), copying the opening camera into the first shot. The camera must be settled before that.
- Existing checks already define what suits a set: indoor and aerial limits, orbit spacing, hook rules, the flat-camera gate and `max_move_kinds_per_video`.
- `sceneWarnings` warns about every impact move, even on a real blast.

## Goals / Non-Goals

**Goals:** one deterministic function that decides, used by every loader; choices that produce no new validation findings.

**Non-Goals:** choosing cameras or cut times inside `shots[]`; adding camera moves or changing `camera3dPose`; reading mood from narration text; changing 2D `scene.camera` or map cameras.

## Decisions

### 1. `"auto"` is a real schema value and the default
`scene3d.camera` becomes the existing moves plus `"auto"`, defaulting to `"auto"`. `Shot3dSchema` keeps the plain list. `Scene3dSpec` keeps the resolved camera type, so TypeScript rejects an unresolved script passed to the planner or renderer.

*Alternatives:* an optional field spreads `undefined` checks through the renderer. Scanning the raw JSON before parsing repeats work the schema does and is easy to forget in one loader.

### 2. Resolve once per load, for the whole script
A pure `resolveAutoCameras(script, cameraRules)` in `src/script/autoCamera.ts` returns the resolved script and a list of `{ sceneId, camera, reason }`. It reads mood through `withCarriedState` but writes only camera fields to the original script. `cameraRules` holds `impact_moves` and `max_move_kinds_per_video` from the style bible, with the existing `DEFAULT_CAMERA_RULES` as fallback.

It runs right after parsing, not in `buildPlan`: validation needs the result, and variety needs all scenes. It never sees audio timing, so previews and renders agree. Impacts given by `atWord` count as opening the scene at word 0 or 1; by `atPct`, up to 0.1, the same limits the hook check uses.

### 3. Ordered rules, each with a list of candidates
The first matching rule supplies candidates in order of preference:

| Order | Signal | Candidates |
|---|---|---|
| 1 | `continuesShot` | previous scene's final camera, else `dolly-in` |
| 2 | Blast VFX as the scene opens, none used yet | `impact-shake`, `crash-zoom` |
| 3 | Hook | `close-up-push`, `low-angle-push`, `follow-actor` |
| 4 | Outro | `dolly-out`, `crane-up` (outdoors) |
| 5 | Large crowd or monumental vehicle, outdoors | `drone-reveal`, `diagonal-sweep`, `raking-bow` |
| 5 | `battlefield`, outdoors (drone shots add buildings where the armies stand) | `diagonal-sweep`, `raking-bow` |
| 6 | Main character travels | `side-track`, `follow-actor`, `front-follow` |
| 7 | Grief, fear or longing (emotional transition, then expression) | `close-up-push`, `dolly-arc-settle`, `high-angle` |
| 8 | Triumph or hope | `low-angle-push`, `hero-reveal`, `crane-up` (outdoors) |
| 9 | Anger, or two people facing off | `over-the-shoulder`, `dolly-arc-settle`, `low-angle-push` |
| 10 | Dark or tense lighting | `arc-push`, `dolly-arc-settle`, `close-up-push` |
| 11 | Nothing matched | `dolly-arc-settle`, `orbit-left`, `dolly-in` |

The main character is the scene's `followTarget`, else the one `speaking`, else the first in the scene. If a chosen camera needs a target and none is set, `followTarget` is filled in. `shot` is never filled in; each move has its own default framing. A scripted cut without its own target inherits the scene's, so when a scene has one, `followTarget` is left alone.

On a `battlefield` the target is filled in for every camera: the armies stand so far apart that a camera on the whole cast shows only the ground between them (seen in preview stills).

*Alternative:* weighted scoring. Ordered rules are easier to read, test and explain in one reason line.

### 4. Filter, then vary
Candidates that break a set rule are dropped, using the same constants as `checks.ts`, moved to a shared module so the two can't drift apart. Then the first one wins that:

1. differs from the previous scene's opening camera,
2. fits the limit on different moves, counting every scripted camera in the video first, and
3. doesn't complete a run of three flat outdoor scenes.

If none passes all three, use a move already in the video that suits the set, then allow a repeat, then `dolly-in`. A rule whose cameras all fail the set filter gives way to the next matching rule. The flat-camera gate is a hard failure, so it outranks the limit on moves, which is a warning.

### 5. Impact warning
The "kept for real impacts" warning is skipped for a camera that rule 2 chose. Scripted impact moves are still warned about, as today.

### 6. Engineering scenes
Scenes with `machine` or `model` resolve to `dolly-in` before any rule runs, because those views read camera names as their own flights.

## Risks / Trade-offs

- [A loader forgets to resolve] → the resolved type makes it a compile error; a test also checks that no plan contains `"auto"`.
- [A script that omitted `camera` looks different when rendered again] → documented; `"camera": "dolly-in"` restores it.
- [A chosen camera is blocked by furniture] → the renderer's existing sightline avoidance applies, and validation's blocked-view warnings run on the chosen camera.
- [Rules pick a dull or wrong move] → `validate` prints the reason, and setting `camera` overrides it.
- [Agents stop directing] → the `scene-director` guide still requires explicit cameras for the hook, reveals, object beats and payoff.
