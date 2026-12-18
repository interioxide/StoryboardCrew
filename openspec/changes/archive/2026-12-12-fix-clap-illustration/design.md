# Design

## Context

See `proposal.md` for motivation and scope.

In the current 2D-in-3D character rig (`remotion/lib/actor3d.ts` and `remotion/three/Character2D3D.tsx`):
- `postureForAction("clap")` uses fixed shoulder-independent angles (`armL: -0.78 + strike * 0.82`, `elbowL: 2.68 - strike * 0.42`, mirrored for `armR`/`elbowR`) driven by `clapPulse(tSec)` (~2.6 claps/sec).
- Arms use `HoseLimb` with `upperLen = 0.34`, `lowerLen = 0.38`, and shoulder anchor `y = 0.82 + pose.shoulderLift`. Shoulder X varies by both `bodyProportions` (`child`, `slim`, `average`, `stocky`, `broad`) and `resolveCharacterProfileLayout` (`front`, `three-quarter`, `side`, `back`).
- `CartoonHand2D` renders `shape = "open"` (flat 5-finger palm facing the camera) for `clap`.
- The clap-impact radial burst in `Character2D3D.tsx` renders at a hardcoded `[0, 0.76 + pose.shoulderLift, 0.135]`, regardless of facing view or actual hand coordinates.
- Existing tests in `tests/remotion/character2d3d.test.ts` assert `clapPulse` timing, `pose.handR === "open"`, front-view hand contact at `tStrike = 0.23 / 2.6`, and hand separation `> 0.42` at `tOpen = 0.85 / 2.6`.
- Architectural constraint (`AGENTS.md`): `remotion/lib/` must stay React-free and browser-pure; `remotion/` may only use `import type` from `src/`.

## Goals / Non-Goals

**Goals:**
- Solve clapping arm angles via a pure, width- and facing-aware 2-bone IK helper in `remotion/lib/actor3d.ts` so hands meet cleanly without crossing or gaps across all body builds (`child`, `slim`, `average`, `stocky`, `broad`) and stay smoothly bent (`|elbowRot| <= 2.2 rad`).
- Make `left` and `right` (three-quarter and side) clapping extend both arms forward in front of the chest with a natural open/close clapping arc instead of crossing behind/across the torso.
- Add a dedicated `"clap"` edge-on clapping palm shape to `CartoonHand2D` in `remotion/three/Character2D3D.tsx`.
- Anchor the synchronized radial impact burst to the exact midpoint of the two clapping hands and layer it behind the torso when `profile.isBack` is true.
- Keep `clapPulse(tSec)` timing and existing `tests/remotion/character2d3d.test.ts` contracts passing.

**Non-Goals:**
- Changing `Crowd3D.tsx` background crowd clapping or other two-hand actions (`pray`, `arms_crossed`, `beg_plead`).
- Adding new script fields or changing `clapPulse` cadence.
- Adding new audio SFX or external assets.

## Decisions

### 1. Pure 2-bone arm IK helper for clapping (`clapArmKinematics`)
- **Decision:** Add a pure helper `clapArmKinematics(opts)` in `remotion/lib/actor3d.ts` that takes `{ strike, leftShoulderX, rightShoulderX, shoulderY, facingDir, isProfile }` and solves exact 2-bone arm angles (`armLRot`, `elbowLRot`, `armRRot`, `elbowRRot`) plus the hand midpoint (`impactX`, `impactY`) using `ARM_UPPER_LEN = 0.34`, `ARM_LOWER_LEN = 0.38`:
  - **Front / back mode (`!isProfile`):**
    - Strike target (`strike = 1`): left hand at `(-0.025, shoulderY - 0.14)`, right hand at `(+0.025, shoulderY - 0.14)` so the two edge-on palms kiss cleanly at `x = 0` regardless of shoulder width (`child` through `broad`).
    - Open target (`strike = 0`): left hand at `(-Math.max(0.27, Math.abs(leftShoulderX) * 0.78), shoulderY - 0.12)`, right hand at `(+Math.max(0.27, Math.abs(rightShoulderX) * 0.78), shoulderY - 0.12)` — giving `>= 0.54` separation while keeping elbows bent downward/outward in a smooth range (`|elbowRot| <= 2.15 rad`, eliminating the `2.68 rad` hairpin kink).
  - **Side / three-quarter mode (`isProfile`, `facingDir ∈ {-1, +1}`):**
    - Strike target (`strike = 1`): both hands meet forward of the chest at `(facingDir * 0.42, shoulderY - 0.14)` (tiny `±0.015` vertical offset between palms so both outlines read cleanly).
    - Open target (`strike = 0`): hands separate in a natural diagonal-vertical clapping arc in front of the chest — near hand opens to `(facingDir * 0.36, shoulderY + 0.02)` and far hand opens to `(facingDir * 0.40, shoulderY - 0.28)` — with both elbows hanging naturally below the forearms (`sign(elbowRot) === facingDir`), never swinging behind the torso or crossing in an X.
  - Also update `postureForAction("clap")` in `remotion/lib/actor3d.ts` to call `clapArmKinematics` with default front shoulders (`±0.36, 0.82`) so standalone `evaluateActorPose` callers (including existing tests) immediately get the improved kink-free front kinematics, while `Character2D3D.tsx` applies `clapArmKinematics` with the character's actual `leftShoulderX`, `rightShoulderX`, and profile mode (blended smoothly by `clapAmount` during reactions).
- **Rationale:** Exact 2-bone IK guarantees zero wrist crossing on `child`/`slim` builds, zero palm gap on `stocky`/`broad` builds, and clean forward-of-chest clapping in side/3Q views in ~35 lines of pure math.
- **Alternative considered:** Hand-tuning separate angle tables per body build × view mode. Rejected because 5 builds × 4 views = 20 brittle magic-number tables that drift whenever shoulder offsets change.

### 2. Dedicated `"clap"` edge-on palm shape in `CartoonHand2D`
- **Decision:** Add `"clap"` to `HandTexShape` in `remotion/three/Character2D3D.tsx` and render it when `state.action === "clap"` (and no held prop grips that hand), while keeping `pose.handR = "open"` in `actor3d.ts` for semantic compatibility.
  - Draw `"clap"` as a sleek, bold-ink side-edge palm: a tapered vertical-rounded hand blade (four fingers held together in a slight stacked silhouette) with a clear opposable thumb tucked along the upper/inner edge and subtle palm-edge shading, mirrored cleanly by `side` (`left` vs `right`) so the palms face inward toward each other.
  - Keep wrist rotation aligned with the forearm (`arm + elbow`) plus a gentle palm-vertical bias near `strike = 1` so the two blades meet nearly flush at impact.
- **Rationale:** Reuses the existing LRU-cached `cartoonHandTexture` canvas pipeline (zero render-time overhead) and immediately fixes the "jazz hands facing the camera" artifact.
- **Alternative considered:** Squashing the `"open"` hand horizontally (`scaleX = 0.5`). Rejected because squashing a flat front-facing palm distorts the bold ink outline width unevenly and still shows splayed fingers.

### 3. Midpoint-anchored, depth-aware impact burst
- **Decision:** In `Character2D3D.tsx`, position the radial clap-impact burst at `[impactX, impactY + 0.04, profile.isBack ? -0.068 : 0.135]` using the exact midpoint of the computed left and right clapping hands (or `limbEnd` of both arms), so it tracks the palms in front, three-quarter, and side views and stays layered behind the torso in `back` view.
- **Rationale:** Eliminates floating chest/neck bursts in side views and prevents the burst from drawing on top of a character's back.

## Risks / Trade-offs

- **[Risk] Held props during `clap`** → When a character holds a prop (`hasRightGrip` / `hasLeftGrip`), keep existing grip hand rendering so props don't lose their grip; only switch unobstructed hands to `"clap"`.
- **[Risk] Reaction blending into/out of `clap`** → Introduce `clapAmount(state)` (mirroring `sitAmount` / `kneelAmount`) so `Character2D3D.tsx` blends smoothly between `pose.arm*Rot` and the width/profile-aware `clapArmKinematics` angles during `standing` ↔ `clap` transitions with zero pop.
- **[Risk] Existing `character2d3d.test.ts` clap test assertions** → The front-view default shoulders (`±0.36`) in `postureForAction("clap")` keep `|lx| < 0.08`, `|rx| < 0.08` at `tStrike = 0.23 / 2.6`, `rx - lx > 0.42` at `tOpen = 0.85 / 2.6`, and `handR === "open"`, so existing tests stay green without weakening any assertions.
