# Design

## Context

See `proposal.md` for motivation and scope, and `specs/*/spec.md` for behavioral contracts.

- **VFX (`remotion/three/Vfx3D.tsx`):** Currently `explosion`, `splash`, `smoke`, `smoke-trails`, `fire`, `sparks`, and `particles` use plain `meshBasicMaterial` primitive spheres, cones, and boxes with no sculpted teardrop/flame geometry, no toon depth, and no velocity-aligned streak shapes.
- **Road tree collision (`remotion/lib/aerialLayout.ts`, `remotion/three/Environments.tsx`):** `Environment3D` places `groundSpec.road` at `z = -1.9` with surface width `4.0` and curbs at `z = -1.9 ± 2.12` (corridor `z ∈ [-4.26, +0.46]`). `aerialCommunityLayout` previously placed street trees at `tz = -1.5` without checking road corridors, putting trees directly in the middle of the road.
- **Boxy aerial cars (`remotion/three/Environments.tsx`):** `AerialInfrastructure` renders `plan.parkedCars` with two `InkBox` blocks and two cylinders instead of reusing `SedanCar3D` from `remotion/three/Vehicles3D.tsx`.
- **Constraints (`AGENTS.md`):** Free, offline, CPU-only; share cached geometries at module level so VFX and aerial cars stay fast on CPU renders.

## Goals / Non-Goals

**Goals:**
- Upgrade `Vfx3D.tsx` smoke, water drops/splashes, explosions, fire, sparks, and particles with cached sculpted geometries (`LatheGeometry` teardrops & curved flames, multi-lobe shaded smoke clusters, velocity-aligned tapered streaks, shockwave rings) that match the studio's toon-shaded aesthetic.
- Enforce a pure, unit-tested `isOnAnyRoad(x, z, clearance, roads, hasGroundRoad)` check in `remotion/lib/aerialLayout.ts` so neither trees nor buildings can ever land on an aerial avenue or the ground road.
- Replace the 2-box aerial car stub in `Environments.tsx` with `<SedanCar3D color={c.color} />` scaled cleanly to avenue lane proportions (`scale={0.34}`).

**Non-Goals:**
- Adding particle physics simulation or GPU compute shaders.
- Changing script schema (`VfxSpecSchema`) or audio SFX triggers.

## Decisions

### 1. Cached sculpted VFX geometries (`Vfx3D.tsx`)
- **Decision:** Add module-level lazy-cached `BufferGeometry` helpers in `remotion/three/Vfx3D.tsx`:
  - `getTeardropGeo()` (`THREE.LatheGeometry`): bulbous smooth droplet base tapering to a crisp pointed tail (`height ≈ 0.34`, `radius ≈ 0.11`) used by `splash` water droplets (oriented along the parabolic velocity tangent!) and water/drop `particles`, paired with a tiny glossy white specular glint sphere near the bulbous cheek.
  - `getFlameTongueGeo()` (`THREE.LatheGeometry`): organic S-tapered curved flame silhouette used for 3-zone thermal `fire` (inner white-yellow core, mid-amber body, outer deep-orange tongues) and fiery explosion lobes.
  - `getStreakGeo()` (`THREE.ConeGeometry` / double-tapered diamond): velocity-aligned elongated spark/ember streaks for `sparks` and `explosion`.
  - **Multi-lobe toon smoke:** Render each `smoke` and `smoke-trails` puff as a 3-lobe cluster (main shaded toon sphere + 2 offset smaller secondary lobes + subtle darker underside core) with smooth quadratic birth-in and cubic fade-out opacity (`sin(sp * Math.PI)` / `(1 - sp)`) so puffs look genuinely billowing and volumetric instead of single flat circles.
  - **Multi-stage explosion:** Layer (1) intense white-yellow expanding flash core, (2) flat horizontal/tilted expanding shockwave ring, (3) 7 toon-shaded fiery orange-crimson cauliflower lobes, (4) 8 billowing charcoal/ash multi-lobe smoke puffs, and (5) 12 velocity-aligned elongated golden spark streaks.
- **Rationale:** `LatheGeometry` and shared module-level caches cost ~0ms per frame on CPU while dramatically improving silhouette realism over primitive spheres/cones.

### 2. Strict road-corridor clearance in `aerialLayout.ts`
- **Decision:** Export `GROUND_ROAD_Z = -1.9`, `GROUND_ROAD_HALF_W = 2.4` (covers the `4.0` road + `0.28` curbs + tree-trunk margin), and `isInsideRoadCorridor(x, z, margin, roads, hasGroundRoad)` in `remotion/lib/aerialLayout.ts`.
  - Pass `hasGroundRoad: Boolean(groundSpec?.road)` from `Environment3D` into `AerialInfrastructure` → `aerialCommunityLayout`.
  - Filter EVERY `trees` candidate and `buildings` candidate through `isInsideRoadCorridor` so zero trees or buildings ever touch a road or curb, and nudge urban inner-avenue tree `tz` coordinates safely onto sidewalk/yard strips (e.g., `[-14.2, -6.2, 2.6, 7.6]`) while still filtering dynamically.
- **Rationale:** A single pure predicate tested across every layout mode guarantees that even future layout tweaks can never put a tree in the middle of a road.

### 3. Reuse `SedanCar3D` for aerial parked vehicles
- **Decision:** Import `SedanCar3D` from `./Vehicles3D` in `remotion/three/Environments.tsx` and render `plan.parkedCars` as `<group position={[c.x, 0, c.z]} rotation={[0, c.rotY, 0]} scale={0.34}><SedanCar3D color={c.color} /></group>` (wrapping `SedanCar3D` at scale `0.34` gives length `~1.58`, width `~0.76`, fitting cleanly inside the `3.0`-wide avenue curb lane with zero overlap!).
- **Rationale:** Zero duplicated car geometry, instant visual consistency between street-level and aerial views, and `SedanCar3D` already caches all extruded body/glass/frame geometries at module level.

## Risks / Trade-offs

- **[Risk] Rendering 6 `SedanCar3D` instances in aerial shots adds draw calls** → All extruded body/glass/frame geometries are module-cached and aerial shots cap `parkedCars` at 6 roadside cars, keeping CPU render time fast.
- **[Risk] Transparent toon/layered smoke sorting artifacts** → Keep `depthWrite={false}` on outer transparent smoke/ripple layers and `depthWrite={true}` on opaque inner fire cores.
