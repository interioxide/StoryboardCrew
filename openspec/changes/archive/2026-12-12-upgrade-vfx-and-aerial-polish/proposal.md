# Proposal

## Why

Three visual rough edges stand out in rendered scenes:
1. Core VFX in `Vfx3D.tsx` (smoke, particles, water drops/splashes, explosions, fire, sparks) still render as flat, unshaded low-poly spheres, cones, and boxes instead of sculpted illustrated effects.
2. Aerial street trees in `aerialLayout.ts` (`tz = -1.5`) can spawn directly on top of the main ground road (`z = -1.9`, width `4.0`) because tree placement does not check road corridors.
3. Parked vehicles rendered in `AerialInfrastructure` (`Environments.tsx`) still use a 2-box placeholder instead of the sculpted `SedanCar3D` model, looking boxy in aerial shots.

## What Changes

- **Illustrated VFX upgrades (`Vfx3D.tsx`):** Replace flat primitive balls, cones, and boxes with sculpted, shaded illustrated effects:
  - **Smoke & smoke trails:** Multi-lobed billowing cumulus puff clusters with shaded toon/core depth and smooth expansion/curl easing.
  - **Water drops & splashes:** Sculpted `LatheGeometry` teardrop droplets with glossy specular highlights aligned along parabolic flight arcs, a base splash crown, and twin concentric ripple rings.
  - **Explosions & fire:** Multi-stage illustrated explosions (hot white-yellow flash core, radial shockwave ring, billowing toon-shaded fiery cauliflower lobes, ash smoke puffs, and elongated velocity-aligned spark streaks) and sculpted teardrop flame tongues with 3-zone thermal color gradients.
  - **Sparks & particles:** Tapered velocity-aligned spark streaks, crisp faceted/teardrop/glint particle geometries, and smooth birth/death scaling.
- **Road-safe tree placement (`aerialLayout.ts`, `Environments.tsx`):** Pass `hasGroundRoad` into `aerialCommunityLayout` and enforce a strict road-corridor exclusion check for every tree (and building) against both aerial avenues and the ground road (`z = -1.9`, including curbs) so a tree can never spawn in the middle of a road.
- **Sculpted aerial vehicles (`Environments.tsx`):** Replace the 2-box aerial parked-car placeholder with the sculpted `SedanCar3D` model (`Vehicles3D.tsx`, scaled cleanly to avenue lane width) so aerial views show realistic cars with wheels, windshields, grilles, and headlights.

Existing videos would render differently if rendered again, with richer smoke/water/particle/explosion VFX, zero trees on roads, and realistic sculpted cars in aerial views. Scripts need no changes.

## Capabilities

### New Capabilities
- `vfx-illustrations`: Sculpted, shaded illustrated 3D VFX for smoke, water drops/splashes, explosions, fire, sparks, and particles.
- `road-clearance-and-aerial-vehicles`: Road-corridor clearance guaranteeing trees never spawn on roads, and sculpted vehicle rendering for aerial community scenes.

### Modified Capabilities

None.

## Impact

- **Code:** `remotion/three/Vfx3D.tsx`, `remotion/lib/aerialLayout.ts`, `remotion/three/Environments.tsx`.
- **Tests:** New and updated unit tests in `tests/remotion/aerial-layout.test.ts` (strict zero-tree-on-road invariant across all modes including `hasGroundRoad: true`) and `tests/remotion/vfx.test.ts`, plus visual contact-sheet verification (`npm run check-scenes -- <script.json> --sheet`).
- **Docs:** Update `docs/STYLE_GUIDE.md` if VFX or aerial staging notes apply.
- No new dependencies, no script schema changes, and fully CPU-only / offline.
