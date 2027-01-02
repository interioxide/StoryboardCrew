# Design

## Context

See `proposal.md` for motivation and scope.

StoryboardCrew renders 2D articulated characters in Three.js (`remotion/three/Character2D3D.tsx`) driven by pure TypeScript math in `remotion/lib/` (`actor3d.ts`, `storyActions.ts`, `hoseLimb.ts`, `handPose.ts`, `clothSway.ts`). Currently:
- Arm and leg poses are primarily angle-driven (forward kinematics), with a single private right-arm IK helper (`reachRight`) inside `remotion/lib/storyActions.ts`.
- Action timelines in `storyActions.ts` use a single smoothstep curve (`t * t * (3 - 2 * t)`), without reusable `outBack` / `outElastic` / `inOutCubic` keyframe tracks, phase-segmented `ActionSegment` clips, or joint-envelope guards.
- `hoseLimbPoints` always uses the FK elbow/knee as the quadratic Bézier control point, without an optional continuous pressure-tapered curve mode with downward midpoint sag.
- There is no automated frame-to-frame `maxJointStepRatio` or neck/shoulder seam attachment QA analyzer.

Hard constraints (`AGENTS.md`):
- Free, OSS, CPU-only, zero render-time network calls.
- All new math modules in `remotion/lib/` (`ik2d.ts`, `motionClip.ts`, `rigContinuity.ts`) must stay free of React and browser globals so both `src/` checks and Vitest tests can import them directly.
- Every function must be purely deterministic in `frame` (Remotion renders frames out of order).

## Goals / Non-Goals

**Goals:**
- Provide a unified, clamped 2-bone analytical IK solver (`remotion/lib/ik2d.ts`) shared by arms, grounded locomotion legs, `storyActions.ts`, and script-authored `handTargets`.
- Provide a composable keyframe & phase-segment motion engine (`remotion/lib/motionClip.ts`) with named easing curves, `kf(t, keys)`, `ActionSegment` clips, 5 calibrated arm poses (`rest`, `reach`, `offer`, `receive`, `retract`), and physical joint envelopes.
- Add optional continuous curved ink-path rendering (`inkPath: { mode: "continuous", sag }`) to `remotion/lib/hoseLimb.ts` and `Character2D3D.tsx`.
- Add automated frame-to-frame joint-step continuity (`maxJointStepRatio`) and neck/shoulder seam QA verification (`remotion/lib/rigContinuity.ts`).

**Non-Goals:**
- External raster cutout PNG character packages (`b6-puppet/1` RGBA sprite sheets + affine matrices) — StoryboardCrew keeps its 100% pure-code procedural character rig with dynamic clothing, hair, weapons, and 8-way profiles.
- Replacing `@remotion/three` / Three.js with `@napi-rs/canvas` or Python Pillow.
- Breaking changes to existing `script.json` files or existing action names.

## Decisions

### 1. Analytical 2-Bone IK Solver (`remotion/lib/ik2d.ts`)
Adopt the exact law-of-cosines analytical 2-bone IK formulation from `stickman-video-director/scripts/b-code-motion-kit.mjs`, adapted to StoryboardCrew's Y-up rig coordinate convention (`0` angle hangs straight down `-Y`, positive rotates counter-clockwise):
- `solveTwoBoneIK(root, target, len1, len2, bendDir)`:
  - Clamps `dist` into `[Math.abs(len1 - len2) + eps, len1 + len2 - eps]` (`eps = 0.004` rig units) so `Math.acos` / `Math.sqrt` never produce `NaN` and limbs never hyper-extend or detach.
  - Returns `{ root, mid, end, upperRot, lowerRot, foreAngle }` where `upperRot` and `lowerRot` directly plug into `hoseLimbPoints` and `Character2D3D` without conversion friction.
- **Grounded locomotion leg IK (`actor3d.ts`):** During `walk`, `sprint`, and `hop`, compute each foot's world/rig target `(fx, fy)` from `stridePhase` (flat ground contact `fy = 0` during stance phase, smooth lifted arc `fy = lift * sin(...)` during swing phase), then solve `(legRot, kneeRot)` via `solveTwoBoneIK` with `bendDir = -travelDir` (preserving backward knee bend in all 8 directions).
- **Unify `storyActions.ts`:** Route `reachRight` through `solveTwoBoneIK` so all story actions benefit from identical reach clamping.

### 2. Composable Keyframe & Phase-Segment Motion Engine (`remotion/lib/motionClip.ts`)
Adapt `kf(t, keys)` / `EASE` (from `b-code-motion-kit.mjs`) and `ArmSegment` + 5-pose `PoseLibrary` + `action_envelopes` (from `b6_actions.py` / `b6-puppet-api.md`):
- `EASE`: `linear`, `inCubic`, `outCubic`, `inOutCubic`, `outBack`, `outElastic`, `smooth`.
- `kf(t, keys)`: evaluates sorted `[time, value, easeName?]` tracks deterministically with end-value clamping.
- `ARM_POSE_LIBRARY`: 5 calibrated `[upperRot, elbowRot]` poses (`rest`, `reach`, `offer`, `receive`, `retract`) defined in canonical right-facing rig coordinates and mirrored cleanly for left/right arms and 8-way facing.
- `ActionSegment`: `{ arm: "left" | "right" | "both", pose: ArmPoseName, start: number, end: number, phaseStart?: number, phaseEnd?: number, ease?: EaseName }`. `sampleActionSegments(segments, pct)` resolves active segment, smooth hold before `start` / after `end`, and smooth blend between consecutive segments.
- `clampArmEnvelope(upperRot, elbowRot, envelope)`: enforces `upperAngleRange`, `elbowBendRange`, and optional `forbidElbowAboveRootWhenWristBelowRoot` guard.
- **Schema exposure (`src/script/scriptJson.ts`):** Add optional `motionSegments` (max 8 per character, refining `end > start`) and `handTargets` (max 6 timed `[x, y]` rig-space or partner-relative targets with `atPct`/`atWord`, `arm`, `durationPct`, `ease`) on `CharacterSpecSchema`.

### 3. Continuous Curved Ink-Path Limbs (`remotion/lib/hoseLimb.ts`)
Adapt `ink_path: { mode: "continuous", sag }` from `b6-puppet-api.md`:
- Extend `hoseLimbPoints` with an optional `inkPath?: { mode: "two-bone" | "continuous"; sag?: number }` parameter (default `"two-bone"` for 100% backward compatibility).
- In `"continuous"` mode, place the quadratic Bézier control point at the midpoint `((root + end) / 2) + [0, -clampedSag]` where `clampedSag = clamp(sag, 0, 0.25 * (upperLen + lowerLen))`. This draws one continuous pressure-tapered stroke from sleeve root to solved wrist without an angular elbow kink.
- Automatically enable gentle continuous `sag` during expressive open-arm `motionSegments` (`reach`, `offer`, `receive`), or allow explicit opt-in via `CharacterSpecSchema.inkPath`.

### 4. Automated Rig-Continuity & Seam QA (`remotion/lib/rigContinuity.ts`)
Adapt `max_joint_step_ratio` and `neck_attachment` / cuff bounds checks from `b6-puppet-api.md`:
- `checkJointContinuity(spec, durationFrames, fps, opts)`: evaluates `evaluateActor3d` + `evaluateActorPose` across frames `0..durationFrames-1`, computes forward-kinematic joint positions (`head`, `shoulderL/R`, `elbowL/R`, `wristL/R`, `hipL/R`, `kneeL/R`, `ankleL/R`), and flags any frame where `dist(joint_f, joint_{f-1}) / boneLen > maxJointStepRatio` (default `0.5`).
- `checkRigSeams(profile, body, pose)`: verifies head base sits within the neck-collar overlap band (no floating head gap on nods/shakes) and both shoulder sockets sit within the torso contour across all 8 directions.
- Expose as fast Vitest unit tests across all key actions, `motionSegments`, and 8-way turns, plus optional warning hook in `src/script/checks.ts` for scripts using `motionSegments`/`handTargets`.

## Risks / Trade-offs

- **[Risk] Grounded leg IK slightly changes leg angles on existing walking scenes** → Mitigation: Keep stride cadence, hip height, and backward knee-bend invariant (`tests/remotion/side-views.test.ts` knee-bend test must continue passing); clamp IK stride lift subtly so existing silhouettes stay recognizable and more grounded.
- **[Risk] `outElastic` or `outBack` easing could momentarily overshoot joint envelopes** → Mitigation: Always apply `clampArmEnvelope` *after* easing evaluation so elastic bounce feels lively without ever inverting an elbow or detaching a shoulder.
- **[Risk] `maxJointStepRatio` false positives on intentional instant cuts or teleport waypoints** → Mitigation: Ignore frames where `mode === "stand"` teleports a waypoint or during explicit scene cuts; focus continuity checks on active blends, reactions, `motionSegments`, and turns.

## Migration Plan

1. Fully backward-compatible: `motionSegments`, `handTargets`, and `inkPath` are all optional on `CharacterSpecSchema` with existing defaults preserved.
2. No external dependencies or asset migrations required; rollback is a clean git revert.

## Implementation Notes (decided while applying)

- **Walk bob inverted to a hip dip.** The old walk raised the whole body up to 0.06 at the spread-leg pose, where even a straight leg cannot reach the floor. Walk `y` is now `-(0.008 + 0.034·|sin φ|)`: the hips ride lowest at contact (as in a real walk), so `groundLocomotionLegs` can always plant the lower foot. The swing foot's lift above the planted foot is scaled ×3 (`WALK_SWING_GAIN`) for a readable step arc.
- **Gait ramp.** The continuity checker found sprint legs jumping from standing to full stride in one frame. Locomotion now eases in from a standstill and out to a stop over `GAIT_RAMP_SEC` (0.15 s); chained legs, carried-over motion and `flowsOut` keep full stride. Owner-approved.
- **Cartoon pops keep their timing.** Reaction changes use `actingBlend` (wind-up, ~0.14 s whip, overshoot), which peaks around 0.53 × arm length per frame. Owner chose to keep it: the checker allows `SNAPPY_POP_STEP_RATIO` (0.6) while a reaction is blending; authored segments, hand targets and locomotion are held to 0.5.
- **Authored arms skip the neighbour clamp.** `motionSegments` / `handTargets` run after the camera-space anti-collision clamp, like contact actions (`handshake`, `hand_over`), because offer/receive/reach are aimed at the other person.
- **`handTargets` space.** `point` is measured from the shoulder in rig units; `space: "partner"` (default) mirrors x by the reach direction, `"rig"` uses the character's own right. The hand eases on over 0.08 of the scene, holds `durationPct`, eases off.
