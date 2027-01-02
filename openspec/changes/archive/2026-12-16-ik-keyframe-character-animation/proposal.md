# Proposal

## Why

2D character limbs in StoryboardCrew are currently driven primarily by forward-kinematic angle formulas (`armL`, `elbowL`, `legL`, `kneeL`) with a private right-arm helper in `storyActions.ts`, which makes grounded foot contact, accurate hand-to-prop/partner targeting, multi-beat gesture pacing, and automated joint-snap detection harder to keep consistently smooth. Adopting the proven 2D animation techniques from `doorlessai/stickman-video-director`—analytical 2-bone IK, composable eased keyframe/phase-segment motion clips with joint envelopes, continuous curved ink-path limbs, and automated joint-continuity/seam QA—will make 2D character motion noticeably smoother, more grounded, and less prone to single-frame snaps or unnatural elbow silhouettes.

## What Changes

- Add a pure, frame-deterministic **analytical 2-bone Inverse Kinematics solver** (`remotion/lib/ik2d.ts`) with reach-envelope clamping and configurable bend poles, wired into grounded locomotion foot-plant arcs (`walk`, `sprint`, `hop`), optional rig/world hand targets (`handTargets`), and `storyActions.ts` (replacing ad-hoc `reachRight`).
- Add a **composable keyframe & phase-segment motion engine** (`remotion/lib/motionClip.ts`) providing:
  - Named easing curves (`linear`, `inCubic`, `outCubic`, `inOutCubic`, `outBack`, `outElastic`, `smooth`) and a `kf(t, keys)` multi-keyframe track evaluator.
  - Phase-segmented `ActionSegment` clips (`{ action, start, end, phaseStart, phaseEnd }`) with end holds and calibrated 5-pose arm primitives (`rest`, `reach`, `offer`, `receive`, `retract`) bounded by physical joint angle envelopes (`upperAngleRange`, `elbowBendRange`, and optional hanging-hand elbow guard).
  - Optional `motionSegments` and `handTargets` fields on `CharacterSpecSchema` (`src/script/scriptJson.ts`) so `scene-director` can author smooth multi-beat gesture sequences and exact target reaches in `script.json`.
- Add an optional **continuous curved ink-path limb mode** (`inkPath: { mode: "continuous", sag }`) in `remotion/lib/hoseLimb.ts` and `Character2D3D.tsx` for smooth pressure-tapered arm curves with bounded downward midpoint sag (`[0, 0.25 * totalLen]`) during expressive gestures.
- Add **automated rig-continuity & seam QA checks** (`remotion/lib/rigContinuity.ts`, integrated into `src/script/checks.ts` / unit tests) verifying frame-to-frame joint continuity (`maxJointStepRatio`), neck-to-head overlap bounds across nods/tilts, and shoulder-socket containment across all 8 directions.
- Update `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and `README.md`.

### Impact on Existing Videos
- **Existing scripts without `motionSegments` or `handTargets`:** Character silhouettes, blocking, and timing stay compatible, while **walking/sprinting legs** gain subtly cleaner grounded foot-plant IK arcs (eliminating foot-skate/hyper-extension) and `storyActions` arm reaches route through the clamped 2-bone IK solver so limbs never stretch or detach.
- **New or updated scripts using `motionSegments`, `handTargets`, or `inkPath`:** Gain smooth eased multi-beat arm performances, exact target reaches, and continuous curved ink-path arms.

## Capabilities

### New Capabilities
- `character-ik-and-motion-clips`: Analytical 2-bone IK for arms and legs, composable eased keyframe/phase-segment motion clips with calibrated 5-pose arm vocabulary and joint envelopes, optional `motionSegments`/`handTargets` script authoring, and continuous curved ink-path limbs.
- `character-rig-continuity-qa`: Automated frame-to-frame joint-step continuity (`maxJointStepRatio`) and neck/shoulder seam attachment verification across action blends, keyframe clips, and 8-way turns.

### Modified Capabilities
- None (existing `character-limb-articulation` and `character-cinematic-animation` requirements remain satisfied and unchanged).

## Impact

- **Pure math (`remotion/lib/`, Node-safe):** New `remotion/lib/ik2d.ts`, `remotion/lib/motionClip.ts`, `remotion/lib/rigContinuity.ts`; updates to `remotion/lib/hoseLimb.ts`, `remotion/lib/actor3d.ts`, `remotion/lib/storyActions.ts`.
- **Schema & checks:** `src/script/scriptJson.ts`, `src/script/checks.ts`.
- **Rendering:** `remotion/three/Character2D3D.tsx`.
- **Dependencies:** Zero new external packages; 100% free, OSS, CPU-only pure TypeScript + existing Three.js.
- **Agents, docs & tests:** `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`, and unit tests in `tests/remotion/` and `tests/script/`.
