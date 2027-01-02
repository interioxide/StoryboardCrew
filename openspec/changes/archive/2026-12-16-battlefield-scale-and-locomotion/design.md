# Design

## Context

See `proposal.md` for motivation and observed bugs. In `remotion/lib/actor3d.ts`:
- Lines 1170–1182 currently auto-move only `running` and `run_panic` with constant linear velocity (`x = startX + fleeDir * speed * elapsedSec`), leaving all other locomotion actions (`walking`, `march`, `sneak`, `charge`, `cavalry_charge`, `ride_mount`, `swim_stroke`, `row`, `pulling`, `ride_moto`) frozen in place at `(startX, startZ)`.
- Coordinate bounds in `src/script/scriptJson.ts` (`±12` on characters/waypoints, `±20` on crowds) prevent staging opposing battlefield armies at realistic `1u ≈ 1m` standoff distances (18–50m).
- `remotion/lib/camera3d.ts` and `remotion/lib/sceneCamera.ts` support `followTarget` and `fly-between` (`flyTo: [x, z]`), but lack a subject-aware `focus-shift` camera that transfers focus and DoF between two named actors or opposing factions across large distances.

## Goals / Non-Goals

**Goals:**
- Make every 2D locomotion action physically travel from Point A to Point B with smooth, frame-deterministic acceleration from rest, cruise velocity, and deceleration settle.
- Support real-world battlefield separation (`12–60u`) between opposing `"ally"` and `"enemy"` armies without clipping into indoor walls or breaking small indoor scenes.
- Provide a dedicated `focus-shift` camera mode (`focusTo`) that smoothly transfers camera focus and DoF between distant subjects or opposing factions, even while subjects are moving.

**Non-Goals:**
- Full physics-engine collision simulation or dynamic pathfinding around arbitrary obstacles (we retain existing deterministic obstacle nudging in `remotion/lib/obstacles3d.ts`).
- Changing non-locomotion stationary actions (`standing`, `talking`, `pointing`, `bow_respect`, `sword_swing`, `block_shield`, etc.).

## Decisions

### 1. Unified Acceleration-Cruise-Deceleration Locomotion Solver (`remotion/lib/actor3d.ts`)
- **Decision:** Add a pure, frame-deterministic kinematic profile `trapezoidalDisplacement(elapsedSec, totalSec, cruiseSpeed, accelSec, decelSec)` (and normalized `pointToPointEase(u, accelFrac, decelFrac)`):
  - During `0 <= t < accelSec`: quadratic/smoothstep velocity ramp from `0` to `cruiseSpeed` (`d(t) = 0.5 * a * t^2`).
  - During `accelSec <= t <= totalSec - decelSec`: constant `cruiseSpeed`.
  - During `t > totalSec - decelSec`: smooth deceleration to `0` at `t = totalSec` (omitted when `spec.flowsOut` is true so continuous cross-scene travel keeps cruise speed at the cut).
- **Action speed & mode table (`LOCOMOTION_PROFILE`):**
  - `sneak`: `walk`, `0.9 u/s`, `accelSec: 0.45`
  - `walking`, `march`: `walk`, `1.55 u/s`, `accelSec: 0.40`
  - `pulling`, `row`, `swim_stroke`: `walk`/`swim`, `1.2 u/s`, `accelSec: 0.45`
  - `running`: `sprint`, `3.0 u/s`, `accelSec: 0.55`
  - `run_panic`, `charge`: `sprint`, `3.8 u/s`, `accelSec: 0.50`
  - `ride_mount`: `walk`, `2.8 u/s`, `accelSec: 0.55`
  - `cavalry_charge`, `ride_moto`: `sprint`, `5.8 u/s`, `accelSec: 0.65`
- **Travel direction & Point B:**
  - If `spec.choreography` is provided: use `pointToPointEase` on each leg so waypoint-to-waypoint movement has explicit acceleration from rest and deceleration at stops (preserving `flowsOut` / `carry` entry/exit velocity continuity).
  - Else if `spec.moveTo: [endX, endZ]` is provided: treat as a single Point A `(startX, startZ)` → Point B `(endX, endZ)` leg using `pointToPointEase` and auto-derive `facing` from `atan2(dx, dz)`.
  - Else if `action` is in `LOCOMOTION_PROFILE` (and not `carry` overridden): derive unit heading `(hx, hz)` from `spec.facing` (8-way heading vector, falling back to `flipX ? -1 : +1` along X), displace by `trapezoidalDisplacement(...)`, clamp to outdoor/indoor stage bounds (`±58` outdoors, `±11.5` indoors), and scale `gait` & sprint lean by `instantSpeed / cruiseSpeed`.
- **Alternative considered:** Only fixing `walking` and `march` with linear velocity. Rejected because linear velocity causes abrupt frame-0 teleport/foot-skating and leaves `charge`/`cavalry_charge`/`sneak` broken.

### 2. Real-World Battlefield Standoff Layout (`remotion/lib/battlefield.ts`, `src/script/scriptJson.ts`, `src/script/checks.ts`)
- **Decision:**
  - Expand `x`/`z` schema bounds to `[-60, 60]` on `CharacterSpecSchema`, `ActorChoreography3dBeatSchema`, `CrowdSchema.pos`/`lookAt`, and `Scene3dSchema.flyTo`.
  - Add optional `battlefield: { separation: number (12..60, default 24), axis: "x" | "z" (default "x") }` on `Scene3dSchema` and optional `faction: "ally" | "enemy"` on `CharacterSpecSchema` and `CrowdSchema`.
  - Create pure helper `applyBattlefieldStandoff(scene3d, characters)` in `remotion/lib/battlefield.ts`: when `scene3d.battlefield` is present, compute `"ally"` and `"enemy"` cluster centroids; if their separation along `axis` is less than `battlefield.separation`, symmetrically shift `"ally"` by `-halfShift` and `"enemy"` by `+halfShift` so both foreground actors and background crowds preserve their internal formation spacing while standing at real-world distance apart.
  - Ensure `Environments.tsx` extends outdoor ground plane and fog far-plane when `battlefield` or far `|x|/|z| > 18` coordinates are used so distant armies never float over a clipped floor or vanish into near fog.
  - In `src/script/checks.ts`, emit a non-blocking warning when a wide/establishing battle scene has both `"ally"` and `"enemy"` factions with centroids `< 12u` apart and no melee contact action.

### 3. Subject Focus-Shift Camera (`remotion/lib/camera3d.ts`, `remotion/lib/sceneCamera.ts`)
- **Decision:**
  - Add `"focus-shift"` to `Camera3dSchema` and optional `focusTo: z.union([z.string().min(1).max(32), z.tuple([z.number(), z.number(), z.number()])]).optional()` on `Scene3dSchema` and `Shot3dSchema`.
  - In `remotion/lib/sceneCamera.ts`, resolve `focusTo`:
    - If `focusTo === "ally"` or `"enemy"`: centroid of all characters/crowds matching that `faction`.
    - If `focusTo` matches a character `id` or `role`: that character's **live** evaluated `[x, y, z]` at the current frame.
    - If `focusTo` is a `[x, y, z]` tuple: use directly.
  - In `remotion/lib/camera3d.ts`, implement `case "focus-shift"`:
    - Ease progress `g = cinemaGlide(p)` from `targetPos` (Point A) to `secondaryPos` (resolved `focusTo`, Point B).
    - Compute travel distance `dist = hypot(bx - ax, bz - az)`. Scale mid-flight altitude lift (`Math.sin(p * Math.PI) * Math.min(6.5, dist * 0.14)`) and subtle roll banking (`-0.028 * Math.sin(p * Math.PI) * Math.sign(bx - ax || 1)`), while pulling back slightly mid-flight so the viewer sees the battlefield scale between the two armies before settling smoothly onto `focusTo` with matching `focusDistance`.
- **Alternative considered:** Reusing `fly-between` (`flyTo: [x, z]`). Rejected because `fly-between` only accepts static `[x, z]` coordinates (cannot track a moving character or faction centroid) and lacks DoF focus-distance coupling.

## Risks / Trade-offs

- **Existing tests expecting stationary `walking`/`march`/`charge` actors** → Audit `tests/remotion/` for any test that asserts `x === startX` for a locomotion action with no waypoints, and update or keep stationary actions (`standing`, `talking`, etc.) untouched.
- **Outdoor ground/fog clipping at `±60u`** → Dynamically scale ground radius and fog `far` distance in `Environments.tsx` when scene extent exceeds `18u`.
- **Indoor walls vs. `±60u` bounds** → Keep indoor enclosure clamping (`±11.5u` / `backWallZ`) unchanged for room/prison/interior enclosures; apply `±58u` only when `enclosure.type === "open"`.
