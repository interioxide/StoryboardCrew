# Tasks

## 1. Analytical 2-Bone IK & Grounded Leg Locomotion

- [x] 1.1 Create `remotion/lib/ik2d.ts` with pure, React-free `solveTwoBoneIK(root, target, len1, len2, bendDir)` (reach-envelope clamping, finite angle/joint output, pole control) and unify `reachRight` in `remotion/lib/storyActions.ts` onto it; verify with unit tests in `tests/remotion/ik2d.test.ts` covering exact reachable targets, out-of-reach clamping, zero-distance targets, and pole flipping.
- [x] 1.2 Wire grounded 2-bone IK foot-plant arcs for `walk`, `sprint`, and `hop` legs in `remotion/lib/actor3d.ts` (preserving backward knee bend across all 8 directions); verify with unit tests in `tests/remotion/ik2d.test.ts` and `tests/remotion/side-views.test.ts` confirming stance foot grounding, constant bone lengths, and backward knee bend.

## 2. Keyframe Curves, Phase-Segmented Action Clips & Joint Envelopes

- [x] 2.1 Create `remotion/lib/motionClip.ts` implementing `EASE` (`linear`, `inCubic`, `outCubic`, `inOutCubic`, `outBack`, `outElastic`, `smooth`), `kf(t, keys)`, calibrated 5-pose `ARM_POSE_LIBRARY` (`rest`, `reach`, `offer`, `receive`, `retract`), `sampleActionSegments`, and `clampArmEnvelope` (including `forbidElbowAboveRootWhenWristBelowRoot`); verify with unit tests in `tests/remotion/motion-clip.test.ts` covering easing boundaries, end holds, out-of-order determinism, and envelope clamping.
- [x] 2.2 Extend `CharacterSpecSchema` in `src/script/scriptJson.ts` with optional `motionSegments`, `handTargets`, and `inkPath` (`{ mode: "two-bone" | "continuous", sag?: number }`) and resolve `atWord` timing in `src/render/plan.ts`; verify with schema validation tests in `tests/script/motion-clips.test.ts` covering valid inputs and rejection of `end <= start` or out-of-range phases.

## 3. Continuous Curved Ink-Path Limbs & 3D Character Rig Integration

- [x] 3.1 Extend `hoseLimbPoints` in `remotion/lib/hoseLimb.ts` with optional `inkPath: { mode: "two-bone" | "continuous", sag?: number }` (clamping `sag` to `[0, 0.25 * totalLen]`); verify with unit tests in `tests/remotion/hoselimb.test.ts` confirming exact root/wrist endpoints and bounded midpoint sag.
- [x] 3.2 Wire `motionSegments`, `handTargets` (2-bone IK arm solving), joint envelope clamping, and `inkPath` into `evaluateActorPose` (`remotion/lib/actor3d.ts`) and `remotion/three/Character2D3D.tsx`; verify with unit tests in `tests/remotion/motion-clip.test.ts` covering arm target reach, chained `ActionSegment` blending, and compatibility across all 8 directions.

## 4. Automated Rig-Continuity & Seam QA

- [x] 4.1 Create `remotion/lib/rigContinuity.ts` implementing `checkJointContinuity` (`maxJointStepRatio` frame-to-frame limb/head step analyzer) and `checkRigSeams` (neck-to-head overlap and 8-way shoulder-socket containment), and hook optional continuity warnings into `src/script/checks.ts`; verify with unit tests in `tests/remotion/rig-continuity.test.ts` confirming smooth clips pass and synthetic single-frame teleports or detached necks are flagged.

## 5. Agent Instructions & Documentation

- [x] 5.1 Document `motionSegments`, `handTargets`, and `inkPath` in `.claude/agents/scene-director.md` and run `npm run sync-agents`; verify `tests/agents/agent-files.test.ts` passes with no stale agent copies.
- [x] 5.2 Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and `README.md` to document analytical 2-bone IK, `motionSegments`, `handTargets`, `inkPath`, and rig-continuity QA; verify referenced file paths pass `tests/agents/architecture-doc.test.ts`.

## 6. Final Verification

- [x] 6.1 Run `npm run typecheck` and `npm test` and confirm all unit tests, schema checks, continuity tests, and agent sync checks pass with zero errors.
