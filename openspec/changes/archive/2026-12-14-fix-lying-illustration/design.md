# Design

## Context

See `proposal.md` for motivation and scope. Currently:
- `remotion/three/Character2D3D.tsx` treats `lying`, `sleeping`, and `carried` identically in layout: it applies a fixed `rotation.z = +Math.PI / 2` and a hardcoded `position.x = +1.15` at `poseY = baseElevation + 0.34`, regardless of `facing`, `body.height`, or whether the character sits on a `bed`.
- `remotion/three/Scene3D.tsx` only computes `lieHeight = surfaceHeightAt(scene3d.dressing ?? [], x, z)` when `active.camera === "top-down"`, passing `0` in all eye-level, medium, and close-up shots.
- `remotion/lib/obstacles3d.ts` exempts `SEATED_ACTIONS` from `SEAT_OR_DESK_OBSTACLE_RE`, but has no equivalent exemption for `lying` / `sleeping` on resting furniture (`bed`, `daybed`, `sofa`, etc.), so `resolveCharacterObstacles` shoves lying characters off their beds and `src/script/checks.ts` emits false `stands inside set piece "bed"` warnings.
- `remotion/lib/actor3d.ts` shares one static `postureForAction` return value between `carried` and `lying` and hardcodes `HORIZONTAL_HEAD_DX = -1.35` in `headPoint()`, ignoring facing direction and bed elevation.
- `remotion/three/dressing/furniture.tsx` draws `Bed` with its mattress top at `y = 0.80` and blanket top at `y = 0.88` (`DRESSING_FOOTPRINT.bed` height is `0.9`).

All math used by both `src/` checks and `remotion/` rendering must live in React-free `remotion/lib/` modules (`remotion/` may only `import type` from `src/`).

## Goals / Non-Goals

**Goals:**
- Provide a single, deterministic pure-math helper (`lyingBodyLayout` + `lyingAmount`) in `remotion/lib/actor3d.ts` shared by rendering (`Character2D3D.tsx`, `Scene3D.tsx`) and camera framing (`headHeight`, `headPoint`).
- Ensure `lying` and `sleeping` characters automatically elevate onto underlying `bed` dressing surfaces in all camera modes when `spec.y` is omitted, while respecting explicit `spec.y` overrides.
- Exempt `lying` and `sleeping` from resting-furniture obstacle push-out in `remotion/lib/obstacles3d.ts` (and therefore in `src/script/checks.ts` warnings).
- Center the reclined body around `(state.x, state.z)` across all `body.height` values, mirror head/feet cleanly with `facing`, articulate a relaxed lying posture (distinct from `carried`), cast an elongated contact shadow, and blend smoothly via `bodyBlend`.

**Non-Goals:**
- Changing the `carried` action's carry-offset (`+1.12` height, `+0.14` Z) or carrier-pair alignment.
- Replacing the 3D `Bed` model geometry or changing `DRESSING_FOOTPRINT.bed` dimensions.
- Adding new `ActorAction` enum values or changing `script.json` schema fields.
- Adding blanket/quilt cloth simulation over characters.

## Decisions

### 1. Pure-math lying layout helper in `remotion/lib/actor3d.ts`
Add `lyingAmount(state)` (mirroring `kneelAmount` and `sitAmount`) and `lyingBodyLayout({ facing, bodyHeight, surfaceY, lying })`:
- **Centering:** A standing rig spans `y ∈ [0, 2.55 * bodyHeight]` with visual torso-hip center near `LYING_CENTER_Y = 1.22`. Rotating around Z by `rotZ = dir * (Math.PI / 2)` maps `(0, y)` to `(-dir * y, 0)`, so setting `offsetX = dir * LYING_CENTER_Y * bodyHeight * lying` centers the horizontal body symmetrically on `state.x` for every `body.height` (child, short, average, tall).
- **Facing direction:** For `facing === "left"`, `dir = -1` (head toward `+X`, feet toward `-X`, with horizontal flip handled cleanly so the face stays right-side up in screen space rather than inverted). For `facing === "right"` or `"front"` (default), `dir = +1` (head toward `-X`, feet toward `+X`).
- **Surface elevation:** `restY = surfaceY + LYING_BODY_RADIUS` where `LYING_BODY_RADIUS = 0.26` places the back/side outline of the 2D character cleanly on top of the floor (`y = 0`) or bed mattress (`y ≈ 0.88–0.90`).
- **Alternative considered:** Rotating the 2D character `-90°` around X (flat on the XZ plane like `top-down` `lieFlat`) in eye-level shots. **Rejected** because a flat-on-XZ 2D paper cutout becomes paper-thin and unreadable from eye-level MS/CU cameras; billboarded vertical-plane horizontal lying preserves full 2D character readability while resting cleanly on the mattress top.

### 2. Surface elevation in all camera modes (`Scene3D.tsx` & `camera3d` / `headHeight`)
- In `remotion/three/Scene3D.tsx`, compute `restingSurfaceY = spec.y !== undefined ? spec.y : (isLyingAction(st.action) ? surfaceHeightAt(scene3d.dressing ?? [], st.x, st.z) : 0)` for all camera modes (not only `top-down`).
- Pass `restingSurfaceY` both to `Character2D3D` (as `lieHeight`) and to `headPoint()` / `headHeight()` (via an optional `surfaceY` parameter so existing 2-argument callers keep working).
- **Alternative considered:** Requiring authors/agents to always hardcode `y: 0.9` on lying characters. **Rejected** because `src/script/checks.ts:975` already treats `bed` dressing as providing the surface height automatically, and beds can be scaled (`scale != 1`).

### 3. Resting-furniture obstacle exemption (`remotion/lib/obstacles3d.ts`)
- Add `LYING_ACTIONS = new Set(["lying", "sleeping"])` and `LYING_SURFACE_OBSTACLE_RE = /(bed|sofa|couch|bench|cot|mat|daybed|stretcher|sarcophagus|mattress|futon|bunk)/i`.
- In `resolveCharacterObstacles`, when `LYING_ACTIONS.has(st.action)`, filter out obstacles matching `LYING_SURFACE_OBSTACLE_RE` (identical pattern to `SEATED_ACTIONS` + `SEAT_OR_DESK_OBSTACLE_RE`).
- Also include `LYING_ACTIONS` in the `shifting` transition check so characters transitioning between standing and lying ease smoothly between beside-the-bed and on-the-bed positions.
- **Alternative considered:** Skipping obstacle resolution completely for `lying`. **Rejected** because lying characters should still not clip through solid walls, pillars, or unrelated props.

### 4. Relaxed `lying` posture & elongated shadow (`actor3d.ts` & `Character2D3D.tsx`)
- Split `case "lying":` from `case "carried":` in `postureForAction`:
  - Living `lying`: gentle rhythmic breathing (`bodyOffsetY`, `torsoTiltZ` micro-oscillation), relaxed arms resting softly alongside the body / across the abdomen (`armL: -0.22, elbowL: 0.48, armR: 0.28, elbowR: 0.55`), slight head rest (`headTilt: -0.08`), and a subtle relaxed knee bend (`legL`/`legR` slight bend in `Character2D3D.tsx` when lying) so the figure reads as naturally reclined instead of a stiff rotated board.
  - `expression === "dead"` + `lying`: zero breathing/sway (`breath = 0`), limp resting arms and still head.
- Contact shadow: when `lying > 0.5` (and not `carried`), render an elongated ellipse (`scale={[2.1 * body.height, 0.72, 1]}`) anchored at `y = restingSurfaceY + 0.012` instead of a small `0.85` circle at `y = 0.012`, so the shadow sits directly on the mattress or floor beneath the full body length.

## Risks / Trade-offs

- **Existing unit test (`tests/remotion/headheight.test.ts`):** Currently asserts `lying[0] === -1.35` and `headHeight === 0.84` (from the old hardcoded `0.34` and `-1.35` offsets). → Update the test to verify the new centered, facing-aware, and surface-aware values, and add coverage for `facing: "left"`, `facing: "right"`, bed elevation, and `bodyBlend` interpolation.
- **Visual shift in previously rendered videos:** Scenes with `lying` or `sleeping` characters will shift onto the bed top and center on `(x, z)` if re-rendered. → Documented in `proposal.md`; strictly an improvement over buried/pushed-off characters.
- **Facing-left horizontal flip:** Rotating `-Math.PI / 2` around Z without mirroring X would turn the head upside down. → Keep face/torso right-side up by combining `scaleX = -1` (mirror) with `+Math.PI / 2` rotation (or `-Math.PI / 2` with matching mirror), and verify mathematically in unit tests that the head-top vector points toward `+Y` (upward) in world space for both `facing: "left"` and `facing: "right"`.
