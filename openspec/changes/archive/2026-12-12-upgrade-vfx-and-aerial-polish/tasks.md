# Tasks

## 1. Road-Safe Aerial Trees & Sculpted Aerial Vehicles

- [x] 1.1 Add `GROUND_ROAD_Z`, `GROUND_ROAD_HALF_W`, and `isInsideRoadCorridor(x, z, margin, roads, hasGroundRoad)` in `remotion/lib/aerialLayout.ts`, accept `hasGroundRoad` in `aerialCommunityLayout`, and filter every generated tree and building against all aerial roads and the ground road; update `tests/remotion/aerial-layout.test.ts` to assert zero trees or buildings overlap any road corridor (both with `hasGroundRoad: true` and `false`) across all community modes.
- [x] 1.2 Pass `hasGroundRoad={Boolean(groundSpec?.road)}` into `AerialInfrastructure` in `remotion/three/Environments.tsx` and replace the 2-box `plan.parkedCars` placeholder with `<SedanCar3D color={c.color} />` (`scale={0.34}`) grounded on `y = 0`; verify with `npm run typecheck` and `npx vitest run tests/remotion/aerial-layout.test.ts tests/remotion/vehicles.test.ts`.

## 2. Illustrated VFX Upgrades (`remotion/three/Vfx3D.tsx`)

- [x] 2.1 Add module-level cached `getTeardropGeo()`, `getFlameTongueGeo()`, and `getStreakGeo()` helpers in `remotion/three/Vfx3D.tsx` and upgrade `splash` (velocity-aligned glossy teardrop droplets with highlight glints, base splash crown, twin concentric ripple rings), `smoke` / `smoke-trails` (multi-lobe toon-shaded billowing puff clusters with core depth), `explosion` (hot flash core, shockwave ring, fiery cauliflower lobes, ash smoke puffs, elongated spark streaks), `fire` (3-zone curved teardrop flame tongues + embers), and `sparks` / `particles` (tapered velocity-aligned streaks and crisp glossy/faceted shapes).
- [x] 2.2 Add unit tests in `tests/remotion/vfx.test.ts` covering VFX geometry/easing helpers and render a multi-scene visual contact sheet (`npm run check-scenes -- <scratch-vfx-aerial.json> --sheet`) showing smoke, water drops/splash, explosion, fire/sparks, and an aerial city view confirming zero trees on roads and sculpted aerial cars.

## 3. Final Verification

- [x] 3.1 Run `npm run typecheck` and `npm test` across the full repository and confirm all checks pass with zero errors.
