# Design

## Context

See `proposal.md` for motivation and scope.

In the current 2D-in-3D character rig (`remotion/lib/actor3d.ts` and `remotion/three/Character2D3D.tsx`):
- Standing hips sit at `HIP_Y = 0.92` in rig units (scaled by `body.height` from the `y = 0` ground plane), with `HoseLimb` leg segments `upperLen = 0.42` and `lowerLen = 0.42` (`limbEnd` puts standing ankles at `y = 0.08`, shoe soles on `y = 0`).
- `Character2D3D.tsx` clamps the upper-body hip anchor to `Math.max(0.64, 0.92 + pose.bodyOffsetY)` and uniformly squashes the leg group by `scaleY = Math.max(0.7, 1 + Math.min(0, pose.bodyOffsetY) * 0.95)` for non-seated actions.
- `kneel` currently sets `bodyOffsetY = -0.34` (clamped to `0.64` hips / `0.7` leg squash) and hardcoded, non-mirrored angles (`legLRot = 0.65, kneeLRot = -1.1, legRRot = -0.35, kneeRRot = -1.2`), placing the kneeling knee at `y ≈ 0.37` and the back foot at `y ≈ 0.36` — floating in mid-air.
- Chair-seated actions already solved the analogous front-view foreshortening and transition problem via pure helpers `sitAmount(state)` and `seatedLegLayout(bodyHeight, action, sit)` in `remotion/lib/actor3d.ts`, consumed by `Character2D3D.tsx` and verified in `tests/remotion/seatedlegs.test.ts`.
- Architectural constraint (`AGENTS.md`): `remotion/lib/` must stay React-free and browser-pure; `remotion/` may only use `import type` from `src/`.

## Goals / Non-Goals

**Goals:**
- Produce a physically grounded, readable one-knee kneel illustration in all four view modes (`front`, `three-quarter`, `side`, `back`) with zero floating knees or feet and zero underground clipping.
- Keep all kneel geometry math in pure, testable helpers in `remotion/lib/actor3d.ts` (mirroring `sitAmount` / `seatedLegLayout`).
- Ensure `body.height` scaling preserves `y = 0` floor contact automatically.
- Ensure smooth, pop-free transitions for `standing` ↔ `kneel` reactions and immediate full-kneel rendering when a scene starts in `kneel`.
- Keep lower garments (skirts, robes, hakama, sarongs, clerical/papal/royal robes) above `y = 0` while kneeling.

**Non-Goals:**
- Changing `crouch_inspect`, `work_tool`, or any seated/lying actions.
- Adding a second kneel action (e.g., two-knee kneel) or changing `src/script/scriptJson.ts` schema.
- Adding 3D mesh limbs or external assets.

## Decisions

### 1. Un-squashed kneeling leg group with lowered hip floor (`KNEEL_HIP_Y = 0.52`)
- **Decision:** Introduce `kneelAmount(state)` in `remotion/lib/actor3d.ts` (mirroring `sitAmount(state)`: `lerp(Number(prevAction === "kneel"), Number(action === "kneel"), clamp01(bodyBlend ?? 1))`). When `kneel > 0`, bypass the `0.7` vertical leg-group squash (`scaleY = 1`) and relax the upper-body hip Y floor from `0.64` to `lerp(0.64, KNEEL_HIP_Y, kneel)` with `KNEEL_HIP_Y = 0.52` (`bodyOffsetY = -0.40` in `postureForAction("kneel")`).
- **Rationale:** With `upperLen = 0.42`, `lowerLen = 0.42`, and `KNEEL_HIP_Y = 0.52`, exact forward kinematics place both the kneeling back knee (`y ≈ 0.10`, bottom edge with `0.15` limb width + ink outline kissing `y = 0`) and the planted front ankle (`y ≈ 0.062`, shoe sole on `y = 0`) cleanly on the floor without distorting shoe proportions or limb thickness. Because the character root scales from `y = 0` by `body.height`, `y = 0` contact holds identically for every character height.
- **Alternative considered:** Keeping the `0.64` hip clamp and compensating with longer legs or vertical squash. Rejected because vertical squash flattens shoes and knees unnaturally and still leaves the hip too high for a convincing kneel.

### 2. Direction-aware side & three-quarter kneel kinematics (`kneelSideLegs`)
- **Decision:** Add a pure helper `kneelSideLegs(dir: -1 | 1, kneel: number)` in `remotion/lib/actor3d.ts` returning hip root Y, front/back thigh and knee rotations, and back-shoe tuck rotation (`backShoeRotZ`), mirrored by `dir` (`+1` facing right, `-1` facing left):
  - **Front (planted) leg:** `upperRot = 1.48 * dir`, `lowerRot = -1.46 * dir` (thigh forward and nearly level to front knee at `y ≈ 0.48`; shin straight down to ankle at `y ≈ 0.062`; shoe flat at `rotZ = 0`).
  - **Back (kneeling) leg:** `upperRot = -0.14 * dir`, `lowerRot = -1.38 * dir` (thigh straight down/slightly back to kneeling knee at `y ≈ 0.10`; shin trailing horizontally back along the floor to ankle at `y ≈ 0.083`; back shoe tucked toes-down at `rotZ = 1.15 * dir`).
  - Disable far-leg culling (`profile.hideFarLeg`) whenever `kneel > 0` so both the planted front leg and kneeling back leg remain visible in side profile.
  - Layer the near leg in front of the far leg in Z using `profile.leftLegZ` / `profile.rightLegZ`.
- **Rationale:** Uses the existing `HoseLimb` renderer for side/3Q views so curved rubber-hose outlines, shading, and ink style stay 100% consistent with walking and standing, while fixing grounding, mirroring, and shoe orientation.
- **Alternative considered:** Drawing a bespoke static `OutlinePart` silhouette for side-kneel. Rejected because static polygons cannot smoothly interpolate from standing to kneeling during reactions.

### 3. Foreshortened front & back kneel layout (`kneelLegLayout`)
- **Decision:** Mirror `seatedLegLayout` with a pure `kneelLegLayout(kneel: number)` helper in `remotion/lib/actor3d.ts` used by `Character2D3D.tsx` when `kneel > 0 && (profile.mode === "front" || profile.isBack)`.
  - At `kneel = 0`, all coordinates match a standing leg (`hipY = 0.92`, `kneeY = 0.50`, `kneeZ = 0`, `shoeY = 0.08`, `shoeZ = 0`) so transitions from standing have zero jump.
  - At `kneel = 1`:
    - **Planted leg** (character's left side): foreshortened thigh angled forward in `+Z` from hip `(lx, 0.52, 0)` to knee `(lx, 0.48, 0.30)`, vertical shin from `(lx, 0.48, 0.30)` to `(lx, 0.08, 0.30)` with subtle under-knee fold shade, and flat shoe at `(lx, 0.075, 0.34)`.
    - **Kneeling leg** (character's right side): vertical thigh from hip `(rx, 0.52, 0)` down to grounded knee at `(rx, 0.10, 0.02)` with subtle knee shade, and trailing shin/tucked foot receding in `-Z` to `(rx, 0.085, -0.22)` so the tucked shoe peeks cleanly behind the leg in front view and displays its sole/heel in back view.
- **Rationale:** Matches the established `seatedLegLayout` architecture that already renders clean 3D-foreshortened 2D legs for front/back views, and guarantees smooth interpolation from `kneel = 0` to `kneel = 1`.
- **Alternative considered:** Reusing flat XY `HoseLimb` angles in front view. Rejected because a 2D XY-plane bend reads as a sideways lunge/split when facing the camera.

### 4. Lower-garment floor clearance while kneeling
- **Decision:** In `Character2D3D.tsx`, when `kneel > 0`, anchor lower garments (`ap?.lowerClothing` and clerical/papal/royal robes) to the kneeling hip height and apply a smooth vertical compression (`scaleY = lerp(1, 0.58, kneel)`) so hems settle gently above `y ≈ 0.06` rather than clipping below `y = 0`.
- **Rationale:** Standing `DynamicLowerClothingLayer` has `garmentH = 0.62` centered at `y = 0.58` (hem at `0.27`); dropping hips by `-0.40` without scaling would push the hem to `y = -0.13` underground. Smoothly scaling Y with `kneel` keeps hems grounded and continuous across transitions without modifying `CharacterAppearanceLayers.tsx` geometry shapes.

## Risks / Trade-offs

- **[Risk] Held props or arm positions colliding with the raised front knee in side/front views** → Keep `postureForAction("kneel")` arms slightly forward/up (`armL`, `armR`, `elbowL`, `elbowR` above the `y = 0.48` front knee) and verify visually on a contact sheet across all four facings.
- **[Risk] Transition discontinuity if a character reacts directly between `kneel` and `sit_idle`** → `sitAmount` and `kneelAmount` both blend via `bodyBlend`; ensure `useFrontSeatedLegs` takes precedence only when `sit > kneel` and hip Y interpolates smoothly between both states.
- **[Risk] Existing test assertions on `kneel` pose values** → Check `tests/remotion/character2d3d.test.ts` (line 265) and update or expand assertions cleanly without weakening existing coverage.
