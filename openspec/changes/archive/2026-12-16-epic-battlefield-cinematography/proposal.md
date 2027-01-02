# Proposal

## Why

Epic historical battle scenes currently have three engine bottlenecks that keep them from feeling like real war movies: (1) 3D props, set pieces, dressing, and VFX are still clamped to `±16..20u` even though opposing armies now stand `20–60u` apart, preventing banners, fortifications, war drums, and smoke/fire from being placed on the far army's side; (2) 3D army crowd blocks (`scene3d.crowd`) march or panic in place rather than advancing or retreating across the battlefield; and (3) there is no dedicated low-lying cavalry dust-plume or battlefield ember-haze VFX for gritty war atmosphere.

## What Changes

- **Full-battlefield `±60u` world bounds for staging elements:** Expand XZ coordinate bounds on `Prop3dSchema`, `SetPieceSchema`, `Vfx3dSchema`, and `DressingItemSchema` to `[-60, 60]` (matching characters, crowds, and projectiles), and raise `scene3d.props` max from `12` to `16` and `scene3d.vfx` max from `10` to `14`.
- **Advancing/retreating 3D army formations (`crowd[].moveTo`):** Add optional `moveTo: [x, z]` on `CrowdSchema` so 3D crowd blocks physically travel from `pos` to `moveTo` over the scene with smooth acceleration/deceleration (`pointToPointEase`), keeping formation spacing intact and shifting `moveTo` alongside `pos` in `applyBattlefieldStandoff`.
- **Battlefield atmospheric VFX (`dust-cloud` & `ember-haze`):** Add `"dust-cloud"` (billowing ground-level cavalry/marching dust plumes) and `"ember-haze"` (drifting glowing war cinders + warm battlefield smoke veil) to `VFX_3D_KINDS` and `Vfx3D.tsx` using CPU-friendly low-poly procedural meshes.
- **Docs & director guidance:** Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and `.claude/agents/scene-director.md` (followed by `npm run sync-agents`).

## Capabilities

### New Capabilities
- None (all additions extend existing capabilities cleanly).

### Modified Capabilities
- `battle-scene-density`: Expand `Prop3dSchema`, `SetPieceSchema`, `Vfx3dSchema`, and `DressingItemSchema` XZ bounds to `±60u`, raise `props`/`vfx` scene caps (`16`/`14`), and shift `crowd[].moveTo` in `applyBattlefieldStandoff`.
- `crowd-illustrations`: Support optional `moveTo: [x, z]` on `CrowdSchema` for deterministic point-to-point advancing/retreating crowd formations with smooth acceleration and travel-heading orientation.
- `vfx-illustrations`: Add `"dust-cloud"` and `"ember-haze"` battlefield atmospheric VFX kinds to `VFX_3D_KINDS` and `Vfx3D.tsx`.

## Impact

- **Existing videos:** Zero visual change for existing videos — all new fields (`crowd[].moveTo`), expanded bounds, and new VFX kinds (`dust-cloud`, `ember-haze`) are strictly opt-in and backwards-compatible.
- **Affected code:** `src/script/scriptJson.ts`, `remotion/lib/battlefield.ts`, `remotion/lib/crowd3d.ts`, `remotion/three/Crowd3D.tsx`, `remotion/three/AnimatedGlbCrowd.tsx`, `remotion/three/Vfx3D.tsx`, `.claude/agents/scene-director.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and unit tests.
- **Performance & constraints:** 100% free/OSS, CPU-only procedural Three.js meshes, zero render-time network calls.
