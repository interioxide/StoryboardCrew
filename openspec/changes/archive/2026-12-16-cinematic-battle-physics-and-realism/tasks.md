# Implementation Tasks

## 1. 3D Watercraft Physics & Oar Geometry
- [x] 1.1 Update `remotion/lib/vehicleScale.ts`: add `roofEnclosed?: boolean` to `VehicleScaleSpec`, mark `turtle-ship` as `roofEnclosed: true` with `deckHalfX: 0, deckHalfZ: 0` (permanent non-walkable fixed spiked roof), and inset `panokseon` / `atakebune` walkable `deckHalfX`/`deckHalfZ` safely inside their gunwale bulwarks.
- [x] 1.2 Update `remotion/three/Watercraft3D.tsx`: replace fixed oar offsets on `turtle-ship`, `panokseon`, and `atakebune` with exact endpoint-computed oar geometry (`zIn = hullZ - 0.45` to `zOut = hullZ + 2.55`) so every oar pierces flush into the tapered hull wall with zero gap.
- [x] 1.3 Update `remotion/lib/worldPlacement.ts`: add `SolidVolume` to `WorldZones`, register permanent exclusion volumes for `turtle-ship` fixed sloped roof, `atakebune` *yagura* castle, and `panokseon` *jangdae* pavilion in `worldZonesFor`, and export `solidVolumeAt(zones, x, y, z, charHeight?)`.

## 2. Hard-Fail Physics, Opposing-Army & Cinematography Validators
- [x] 2.1 Update `src/script/checks.ts`: add hard-fail solid-volume collision checks calling `solidVolumeAt` for every character and every computed `crowd` member position `(wx, wy, wz)`.
- [x] 2.2 Update `src/script/checks.ts`: add hard-fail rotated deck-boundary overhang check for every character and every `crowd` member over water (`zones.isPointInWater(x, z)` must have `deckSupportAt(zones, x, z) !== undefined`).
- [x] 2.3 Update `src/script/checks.ts`: add hard-fail opposing & allied army density check for non-`CU`/`ECU` battle scenes (requiring both `"ally"` and `"enemy"` `crowd` blocks and named combatants, plus combat `vfx` and `projectiles` on standoff battlefields).
- [x] 2.4 Update `src/script/checks.ts`: add hard-fail cinematography gates blocking 3+ consecutive flat broadside outdoor scenes without 3/4 diagonal/raking/orbit/tracking camera variety, and blocking `presentation: "cinematic"` videos (≥6 body scenes) with zero lighting mood arc.

## 3. Automated Tests
- [x] 3.1 Extend `tests/remotion/vehicle-scale.test.ts` to verify `turtle-ship` has `roofEnclosed: true` and non-walkable roof geometry.
- [x] 3.2 Extend `tests/script/historical-realism.test.ts` with unit tests covering:
  - character/crowd clipping the permanent `turtle-ship` sloped roof (hard-fail),
  - character/crowd overhanging a ship hull edge over open water (hard-fail),
  - battle scene missing `"enemy"` crowd/combatants (hard-fail) vs. dual-faction battle (pass),
  - 3+ consecutive flat broadside outdoor scenes (hard-fail) vs. 3/4 diagonal variety (pass),
  - multi-scene cinematic video with single flat lighting mood (hard-fail) vs. lighting arc (pass).
- [x] 3.3 Run `npm run typecheck` and `npm test` and confirm 100% pass (updating any existing fixtures only if needed).

## 4. 16-Way Character Directions
- [x] 4.1 Update `src/script/scriptJson.ts`: expand `CharacterFacingSchema` to all 16 canonical 22.5° facing strings (preserving full backward compatibility with the 8 existing values).
- [x] 4.2 Update `remotion/lib/actor3d.ts`: expand `ActorFacing`, `CHARACTER_FACINGS`, `facingToWorldYaw`, `worldYawToFacing`, `facingHorizontalSign`, `viewWhileTurning`, and travel auto-facing quantization to 16 equal `22.5°` sectors, and export `facingVisualYawDeg(facing)` for parametric profile interpolation.
- [x] 4.3 Update `remotion/three/Character2D3D.tsx`, `remotion/three/ProfileParts.tsx`, and `remotion/lib/profileShapes.ts`: drive smooth parametric torso taper, facial feature X-shift, ear/cheek visibility, and limb depth layering from the 16-sector yaw angle (`0°`, `22.5°`, `45°`, `67.5°`, `90°`, `112.5°`, `135°`, `157.5°`, `180°`).
- [x] 4.4 Update `tests/remotion/eight-way-directions.test.ts` (and add 16-way test cases in `tests/script/eight-way-facing.test.ts`): verify all 16 schema values, 360° camera orbit stepping through all 16 views, 22.5° travel quantization, shortest-path 16-sector turns, and left/right mirror symmetry.

## 5. Agent Role Upgrades & Documentation
- [x] 5.1 Update `.claude/agents/scene-director.md`, `.claude/agents/art-director.md`, `.claude/agents/visual-auditor.md`, and `.claude/agents/scene-reviewer.md` with the dual-faction army density rule, permanent fixed-roof physics rule, deck-boundary overhang rule, movie-like cinematography/lighting-arc rules, and 16-way character facing options.
- [x] 5.2 Run `npm run sync-agents` and verify `tests/agents/agent-files.test.ts` and `tests/agents/agent-mirrors.test.ts` pass.
- [x] 5.3 Update `docs/ARCHITECTURE.md` to reference `solidVolumeAt` / `SolidVolume` in `remotion/lib/worldPlacement.ts` and 16-way directions in `remotion/lib/actor3d.ts`.
