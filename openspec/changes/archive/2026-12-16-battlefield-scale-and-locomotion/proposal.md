# Proposal

## Why

Two issues currently limit realism in StoryboardCrew 3D scenes, especially in historical battles:
1. **Cramped battlefields & distant-subject camera focus:** Opposing armies and crowds are forced into tight `[-12..12]` / `[-20..20]` stage bounds, causing rival generals and formations to stand arm's length apart rather than at realistic battlefield standoff distances (`1u ≈ 1m`, e.g., 18–50m apart), and the camera lacks a dedicated focus-transfer move for sweeping cleanly between two widely separated subjects/armies.
2. **Treadmill locomotion bug:** In `remotion/lib/actor3d.ts`, characters given moving actions (`walking`, `march`, `sneak`, `charge`, `cavalry_charge`, `ride_mount`, `swim_stroke`, etc.) without explicit `choreography` waypoints stay frozen at their starting `(x, z)` coordinates, and even `running`/`run_panic` use constant linear velocity with no physical acceleration from rest.

**Impact on existing videos:**
- **Locomotion fix (intentional behavior change):** Existing videos that use locomotion actions (`walking`, `march`, `charge`, `cavalry_charge`, `sneak`, `running`, `run_panic`, etc.) without `choreography` waypoints will now physically accelerate and travel along their facing direction instead of moving in place; scenes with explicit `choreography` keep their exact start/end positions with smoother acceleration/deceleration.
- **Battlefield distance & camera focus-shift (opt-in):** Strictly opt-in (`battlefield`, `faction`, `focus-shift`, `focusTo`, `moveTo`); existing videos that omit them render identically aside from the locomotion fix above.

## What Changes

- **Real-World Battlefield Army Distance & Faction Staging**:
  - Expand outdoor world coordinate bounds on `CharacterSpecSchema`, `ActorChoreography3dBeatSchema`, `CrowdSchema`, and `Scene3dSchema.flyTo` from `±12`/`±20` to `±60` (`1u ≈ 1m`).
  - Add optional `battlefield: { separation, axis }` on `Scene3dSchema` and optional `faction: "ally" | "enemy"` on `CharacterSpecSchema` and `CrowdSchema` so opposing armies stage at realistic standoff distances (`12–60u`, default `24u`) without overlapping spear tips.
  - Add a non-blocking validator warning in `src/script/checks.ts` when opposing factions in a wide/establishing battle scene are staged closer than `12u` apart.
- **Camera Subject Focus Transfer (`focus-shift`)**:
  - Add `camera: "focus-shift"` and optional `focusTo` (character id, faction `"ally" | "enemy"`, or world `[x, y, z]`) to `Camera3dSchema`, `Scene3dSchema`, and `Shot3dSchema`.
  - Smoothly transfer camera aim, position, altitude arc, banking, and DoF `focusDistance` across large battlefield distances from the opening subject (`followTarget`) to `focusTo`, tracking live moving targets as they accelerate.
- **Fix 2D Character Point-A-to-Point-B Locomotion & Realistic Acceleration**:
  - Fix `evaluateActor3dCore` in `remotion/lib/actor3d.ts` so **every** locomotion action (`walking`, `march`, `sneak`, `running`, `run_panic`, `charge`, `cavalry_charge`, `ride_mount`, `swim_stroke`, `row`, `pulling`, `ride_moto`) physically translates the character from Point A to Point B instead of staying stuck at `(startX, startZ)`.
  - Replace linear auto-run velocity with a deterministic **acceleration → cruise → deceleration** kinematics profile (coupled to instantaneous stride phase and forward lean) for both implicit heading travel, explicit `moveTo: [x, z]` shorthand, and `choreography` waypoint legs.

## Capabilities

### New Capabilities
*(None — all requirements extend existing cohesive capabilities.)*

### Modified Capabilities
- `battle-scene-density`: Add real-world battlefield standoff distance (`battlefield`, `faction`), expanded `±60u` world bounds, and a validator warning when opposing armies in wide/establishing battle scenes are staged unrealistically close (`< 12u`).
- `cinematic-camera-physics`: Add `focus-shift` camera move and `focusTo` target resolution to smoothly transfer camera focus and DoF between widely separated subjects or opposing armies, while tracking accelerating characters across `±60u` battlefields.
- `character-locomotion-and-timing`: Fix all locomotion actions so 2D characters physically move from Point A to Point B with deterministic acceleration ramp-in, cruise speed, deceleration settle, and optional `moveTo` target shorthand.

## Impact

- **Schema & Checks**: `src/script/scriptJson.ts`, `src/script/checks.ts`.
- **Remotion Math & Rendering**: `remotion/lib/actor3d.ts`, `remotion/lib/battlefield.ts` (new pure helper), `remotion/lib/camera3d.ts`, `remotion/lib/sceneCamera.ts`, `remotion/three/Scene3D.tsx`, `remotion/three/Environments.tsx` (ground/fog scale for `±60u` battlefields).
- **Roles & Docs**: `.claude/agents/scene-director.md` (plus `npm run sync-agents`), `README.md`, `docs/ARCHITECTURE.md`, `docs/SCRIPT_SYNTAX.md`.
- **Tests**: Unit tests in `tests/remotion/` and `tests/script/` covering Point-A-to-Point-B acceleration for every locomotion action, `moveTo`, battlefield standoff placement/warnings, and `focus-shift` camera tracking.
