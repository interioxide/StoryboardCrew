# Design

## Context

See `proposal.md` for motivation and scope. `battlefield-scale-and-locomotion` already expanded characters, crowds, and projectiles to `±60u` and added `pointToPointEase()` in `remotion/lib/actor3d.ts`, plus `applyBattlefieldStandoff()` in `remotion/lib/battlefield.ts`. This design closes the remaining gaps so large-scale historical war scenes can stage props, fortifications, marching/retreating crowd formations, and battlefield dust/ember atmosphere anywhere across a `±60u` battlefield while staying 100% CPU-friendly and frame-deterministic.

## Goals / Non-Goals

**Goals:**
- Allow props, set pieces, dressing, and VFX across `[-60, 60]` XZ with higher per-scene `props` (`16`) and `vfx` (`14`) caps.
- Animate `scene3d.crowd` blocks smoothly from `pos` to `moveTo` with trapezoidal ease-in/cruise/ease-out and optional auto-heading, working identically for both procedural `Crowd3D` and rigged `AnimatedGlbCrowdBlock`.
- Add `"dust-cloud"` and `"ember-haze"` sustained battlefield VFX in `Vfx3D.tsx` using low-poly shared geometries.

**Non-Goals:**
- No GPU particle shaders, cloth physics, or third-party assets.
- No changes to existing scenes that omit `moveTo` or stay within `±16u`.
- No video-specific logic inside the engine (all historical storytelling lives in each video's `script.json`).

## Decisions

1. **Pure helper `evaluateCrowdOrigin(spec, frame, durationFrames)` in `remotion/lib/crowd3d.ts`:**
   - Reuses `pointToPointEase(pct)` (from `remotion/lib/actor3d.ts`) to interpolate `[x, z]` from `spec.pos` to `spec.moveTo` over `frame / Math.max(1, durationFrames - 1)`.
   - Computes `rotY = spec.rotY ?? Math.atan2(dx, dz)` when `moveTo` is present and `Math.hypot(dx, dz) > 0.05` so advancing formations face their march direction automatically (matching Three.js `+Z` forward convention for crowd blocks).
   - **Alternative considered:** Animating individual members in world space instead of translating the block `<group>`. Translating the block `<group>` in both `Crowd3D.tsx` and `AnimatedGlbCrowd.tsx` guarantees zero formation drift, works identically for both render paths, and adds zero per-member CPU overhead.

2. **Uniform `±60u` bounds across all world-positioned scene elements:**
   - Expand `Prop3dSchema.x/z`, `SetPieceSchema.pos[0]/[2]`, `Vfx3dSchema.pos[0]/[2]`, and `DressingItemSchema.pos[0]/[2]` to `[-60, 60]` in `src/script/scriptJson.ts`.
   - Bump `scene3d.props` max `12 → 16` and `scene3d.vfx` max `10 → 14` so epic battlefields can layer banners, drums, fortifications, fire, dust, and ember haze cleanly.
   - Update `applyBattlefieldStandoff()` in `remotion/lib/battlefield.ts` to shift `crowd.moveTo` by the same faction delta as `crowd.pos`.

3. **CPU-friendly `"dust-cloud"` and `"ember-haze"` VFX in `remotion/three/Vfx3D.tsx`:**
   - Register both in `SUSTAINED_KINDS` (`defaultDurationPct = 1.0`) so they stay alive throughout a battle shot unless explicitly bounded by `durationPct`.
   - `"dust-cloud"`: 10 low-poly `sphereGeometry(0.45, 10, 8)` lobes hugging `y = 0.15..1.4` that cycle deterministically with `pct`, expanding and drifting sideways with warm earth-tan toon shading and soft opacity falloff (`0.18..0.48`).
   - `"ember-haze"`: 14 rising velocity-tilted glowing ember streaks (`getStreakGeo()`) in warm amber/orange (`#F97316` / `#FDE68A`) paired with 5 wide, low-opacity warm smoke haze puffs (`opacity <= 0.22`) drifting across the scene.

## Risks / Trade-offs

- **[Risk] Existing unit tests asserting `Prop3dSchema`/`SetPieceSchema`/`Vfx3dSchema` max coordinates or array limits** → Run full `npm test` and update only tests whose bounds intentionally test the out-of-range threshold (e.g., `±80` instead of `±25`).
- **[Risk] Heavy `dust-cloud` / `ember-haze` opacity obscuring characters** → Keep haze puff opacity `≤ 0.22`, disable `depthWrite`, and keep dust puffs low (`y ≤ 1.4`) so character silhouettes and faces remain sharp.
