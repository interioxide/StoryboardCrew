# Design

## Context

See proposal.md for motivation. What shapes the approach:

- **The carry exists.** `carryOverCharacters` in `src/script/carryOver.ts` attaches `carry` (action, expression, face effect, elapsed time) to plan-only characters. Validation calls the same code through `withCarriedState`.
- **Every walking leg stops.** `evaluateActor3dCore` runs `smoothstep` on each waypoint leg, so speed is zero at both ends. At the end of a scene it also switches to `stand`.
- **Scenes overlap.** A transition extends the outgoing scene under the incoming one (`sequenceSpans`). Progress clamps at 1 there, so a walker freezes for those frames.
- **The drawn spot isn't the scripted one.** `resolveCharacterObstacles`, `reactToPartners` and `meetPartners` adjust positions inside `Scene3D.tsx`. All are pure and already run in Node for checks.
- **Camera poses are built inside the `Scene3D` component** (`shotPose`, then the line rule, the swoop and others), so no other scene can ask for them.
- **Stride and cloth use the scene's own clock**, so both restart at each cut.
- **Only the sample video uses `continues`**, so it can safely do more.

## Goals / Non-Goals

**Goals:** movement and camera that stay continuous in value and speed at the join, as pure functions of the frame number.

**Non-Goals:**
- Carrying animals, crowds, vehicles or set pieces.
- Movement through scenes that aren't 3D, such as maps and charts; a character must be in both neighbouring scenes.
- Joining shots by default, or between different places.

## Decisions

### `continues` does more; no new character field
Position, travel, clothes and items all follow `continues`. *Alternative:* a switch per kind. Rejected: four fields to remember, and the scene's own values already override each one.

`x`, `z` and a waypoint at `atPct: 0` count as a position. So do `position: "left"` and `"right"`; `"center"` is the schema default, so it counts as not set.

### "Same place" is worked out, not declared
`samePlace(a, b)` compares ground, water, enclosure and backdrop. Lighting, weather and furniture may differ. *Alternative:* a location name on each scene. Rejected: one more thing to keep in step with the set. If two different rooms look identical, the scene sets a position.

### The plan works out how each scene ends
`buildPlan` resolves scene timing first, then walks scenes in order. For each, it evaluates the cast at the last frame through the same pure steps the renderer uses, shared as one `stageCast` function, including slow motion. The next scene's `carry` gains `{ x, z, facing, velocity, stride, entry }`, where `entry` is `same`, `new` or `none`. The renderer never looks at its neighbours for this.

Validation runs it too, with timings estimated from word positions.

### Speed is matched at the join
The first leg after a join starts at the carried velocity, and the last leg before one ends at its own average speed, marked `flowsOut` by the plan. Legs like these use a cubic curve with the tangent capped at three times the leg's average speed, which can't overshoot. Other legs keep `smoothstep`, so scripts without `continues` don't change.

Travel counts as ongoing when the last moving leg reaches the end of the scene, or a running character has no waypoints.

Past its last frame, a `flowsOut` scene keeps moving its character at the final velocity. That matches the incoming scene's first frames, so both pictures line up during a dissolve.

Stride phase gets the carried value as an offset. `clothSway` may ask for frames before 0; a carried character answers by stepping backward along the carried velocity.

### Entering a new place moves the group as one
The entry point comes from the opening camera pose: the visible half-width at the character's depth, with a margin, on the side opposite travel. Toward or away from the camera, the offset is in depth instead. All travelling characters get the same shift, based on the leader, so distances hold. *Alternative:* starting outside the frame. Rejected: the first frame would be empty.

### Clothes merge in the plan
`appearance` merges part by part; the older fields (`costume`, `hair`, `palette`, `build` and so on) and `prop` carry when not set. The merge uses the script's characters, before `giveDocumentToHolder` adds a document, so that one isn't carried. `weaponOrProp: none` also clears a carried older `prop`.

### A pure function gives the finished camera
The camera code moves out of `Scene3D.tsx` into `remotion/lib/sceneCamera.ts` as `sceneCameraPose(scene, frame, settings)`, with no change in output. A joined scene also receives the previous `ScenePlan`. It takes that scene's last pose, carries it forward at its last speed, and blends into its own with `blendCameraPoses` over about 0.8 s, limited to half the scene.

Blur and lens settings blend over the same frames. The plan drops the transition and whoosh at the join.

*Alternative:* baking poses into the plan. Rejected: they depend on style-bible and format settings the renderer holds.

## Risks / Trade-offs

- [Moving the camera code changes existing videos] → do it as its own step; check stills are pixel-identical across several camera moves before building on it.
- [A walker drifts out of frame] → the edge-of-stage warning; the scene-director guide says to set `followTarget` on long walks; the scene-reviewer checks the contact sheet.
- [A joined shot feels slow] → opt-in, with the pacing rules counting it as one shot.
- [Carried velocity is extreme] → capped at the normal sprint pace.
- [A character at the entry point lands in furniture] → the existing obstacle step still runs.
- [Validation's estimated times differ from the voiced ones] → position warnings use a tolerance; nothing about movement is an error.
