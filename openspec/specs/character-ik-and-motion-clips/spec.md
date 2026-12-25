# character-ik-and-motion-clips Specification

## Purpose

Provides analytical 2-bone Inverse Kinematics for 2D character arms and legs, composable eased keyframe and phase-segmented motion clips with physical joint envelopes, and continuous curved ink-path limbs for smooth, grounded 2D animation.

## Requirements

### Requirement: Analytical 2-bone Inverse Kinematics with reach clamping
The renderer's limb math library SHALL provide a pure, frame-deterministic 2-bone analytical IK solver that computes the root, mid-joint (elbow or knee), end-effector (wrist or ankle), and segment angles from a root point, target point, two bone lengths, and a bend-direction pole, clamping targets inside the reachable envelope so limbs never detach, collapse to NaN, or hyper-extend.

#### Scenario: Reachable target solves exact joint geometry
- **WHEN** a 2-bone arm with lengths `L1 = 0.34` and `L2 = 0.38` solves for a target at distance `0.55` from the shoulder with pole `+1`
- **THEN** the solved upper bone length equals `0.34`, the forearm length equals `0.38`, the wrist lands on the exact target coordinates, and the elbow bends to the `+1` pole side

#### Scenario: Out-of-reach or zero-distance target clamps safely
- **WHEN** a target lies farther than `L1 + L2` or closer than `|L1 - L2|` from the root
- **THEN** the solver clamps the target inside the valid reach envelope and returns finite joint coordinates and angles with preserved bone lengths

### Requirement: Grounded 2-bone IK foot-plant locomotion
During `walk`, `sprint`, and `hop` locomotion cycles, character legs SHALL solve knee and hip joints through the 2-bone IK solver from grounded foot-arc targets so feet contact the ground cleanly on stance phase and lift smoothly on swing phase without knee inversion or limb stretching.

#### Scenario: Walking cycle maintains grounded stance and backward knee bend
- **WHEN** a character walks left or right across a scene
- **THEN** the stance foot remains at ground level (`y ≈ 0`) while the swing foot follows a smooth lift arc, bone lengths stay constant, and knees bend backward relative to travel direction

### Requirement: Eased keyframe track evaluator
The animation math library SHALL provide a reusable easing table (`linear`, `inCubic`, `outCubic`, `inOutCubic`, `outBack`, `outElastic`, `smooth`) and a multi-keyframe track evaluator `kf(t, keys)` that interpolates deterministically across sorted `[time, value, ease?]` keyframes with pre-start and post-end clamping.

#### Scenario: Multi-keyframe curve evaluates with per-segment easing
- **WHEN** `kf(t, [[0, 0], [0.5, 1, "outBack"], [1, 0.2, "inOutCubic"]])` is sampled at `t = 0`, `0.25`, `0.5`, `1`, and `1.5`
- **THEN** `t = 0` returns `0`, `t = 0.5` returns `1`, `t = 1` and `t = 1.5` clamp to `0.2`, and intermediate values follow the specified easing curves purely from `t`

### Requirement: Phase-segmented arm action clips and calibrated pose library
The animation engine SHALL support calibrated 5-pose arm primitives (`rest`, `reach`, `offer`, `receive`, `retract`) and phase-segmented `ActionSegment` clips (`start`, `end`, `phaseStart`, `phaseEnd`, `arm`, `pose`, optional `ease`) that interpolate smoothly across the segment interval with clean holds before `start` and after `end`.

#### Scenario: Chained arm segments transition smoothly with end holds
- **WHEN** a character defines an `ActionSegment` for `right` arm `reach` from `0.1` to `0.4` followed by `retract` from `0.6` to `0.9`
- **THEN** the arm eases from `rest` to `reach` over `0.1..0.4`, holds at `reach` during `0.4..0.6`, and eases back to `retract` over `0.6..0.9`, deterministically for any frame order

### Requirement: Physical joint angle envelopes and silhouette guards
Arm pose and IK evaluators SHALL enforce configurable physical joint envelopes (`upperAngleRange`, `elbowBendRange`) and an optional hanging-hand guard (`forbidElbowAboveRootWhenWristBelowRoot`) so animated arms stay within anatomical limits and avoid broken silhouettes.

#### Scenario: Clamping out-of-envelope arm angles
- **WHEN** an authored or blended arm pose exceeds its configured `upperAngleRange` or `elbowBendRange`
- **THEN** the evaluator clamps the angles smoothly within the envelope bounds

### Requirement: Optional motionSegments and handTargets in script schema
`CharacterSpecSchema` SHALL accept optional `motionSegments` (phase-segmented arm/gesture clips) and `handTargets` (timed rig-local or partner-relative hand IK targets) so scripts can direct smooth multi-beat performances and exact reaches without modifying existing scenes.

#### Scenario: Validating a character with motionSegments and handTargets
- **WHEN** a `script.json` includes valid `motionSegments` and `handTargets` on a character
- **THEN** schema validation succeeds and the renderer applies those clips and IK targets at the specified scene fractions

#### Scenario: Rejecting malformed motionSegments
- **WHEN** a `motionSegment` specifies `end <= start` or out-of-range phase values outside `[0, 1]`
- **THEN** schema validation fails with a clear error message

### Requirement: Continuous curved ink-path limb mode
The rubber-hose limb geometry builder SHALL support an optional `inkPath` configuration (`{ mode: "continuous", sag }`) that generates a single smooth continuous curve from root to wrist with a bounded actor-local downward midpoint sag (`0 <= sag <= 0.25 * totalLength`) instead of a sharp elbow kink.

#### Scenario: Continuous ink path with bounded midpoint sag
- **WHEN** a limb renders with `inkPath: { mode: "continuous", sag: 0.12 }`
- **THEN** the generated curve starts at the exact shoulder root, ends at the exact solved wrist, deflects smoothly downward by `sag` (clamped to `0.25 * totalLength`), and keeps uniform ribbon width taper
