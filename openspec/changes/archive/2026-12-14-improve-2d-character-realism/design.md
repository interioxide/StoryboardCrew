# Design

## Context

`Character2D3D.tsx`, `actor3d.ts`, `hoseLimb.ts`, and `alive.ts` already support 4-direction character views (`front`, `three-quarter`, `side`, `back`), staggered reaction blending (`headBlend`, `bodyBlend`), `emotionPhysics`, `microHabit`, and Rhubarb viseme inputs. See `proposal.md` for motivation. All improvements must remain pure TypeScript/Three.js, deterministic across parallel CPU render workers, and 100% compatible with existing `script.json` files.

## Goals / Non-Goals

**Goals:**
- Upgrade `hoseLimb.ts` and `Character2D3D.tsx` to render tapered limbs with joint creases/cuffs and hierarchical torso-socket anchoring, with breathing isolated to torso/shoulders.
- Upgrade `actor3d.ts` and `Character2D3D.tsx` to render distinct Rhubarb viseme shapes (`A`–`H`, `X`), emotion-preserving talking mouths, smooth `0..1` eyelid blinks, and curved 3-point eyebrows.
- Upgrade `actor3d.ts` locomotion and transition curves for grounded walk/sprint foot-roll + stride bob, anticipation/overshoot on high-energy actions, and eye-lead turn sequencing.

**Non-Goals:**
- Changing `script.json` schema, `config/rig.json` external contract, or `channels/<id>/style_bible.yaml` fields.
- Replacing the 2D billboarded character architecture with full 3D skeletal character meshes.
- Adding per-frame CanvasTexture allocations inside render loops (all reusable textures/geometries remain memoized/cached).

## Decisions

1. **Variable-width `ribbonOutline` in `hoseLimb.ts` over multi-mesh bone sprites**
   - Extending `ribbonOutline(pts, width, ...)` to accept `[widthStart, widthMid, widthEnd]` (or a width profile function) keeps each limb as a single extruded `THREE.Shape` with ink outline, avoiding Z-fighting at joints while giving natural upper-to-lower taper.
   - Alternative considered: two separate rigid capsules for upper/lower limb; rejected because capsule overlap creates visible seam artifacts when outlines are rendered.
   - Joint creases and sleeve/pant cuffs are rendered as thin secondary overlays (`Flat2DPart` / curved crease) at the elbow/knee midpoint and distal wrist/ankle.

2. **Torso-socket coordinates derived from `torsoShear` + `torsoTiltZ` instead of ad-hoc `shearK` multipliers**
   - Compute exact top-of-torso and shoulder socket offsets in one helper in `actor3d.ts` / `Character2D3D.tsx` and apply `breathScaleY` only to the torso group (with `shoulderLift` for arms and unscaled head group), so legs/feet stay planted at `y = 0` and head aspect ratio stays constant.

3. **Viseme + Emotion composition in `CurvedMouth2D` and `actor3d.ts`**
   - Keep `RHUBARB_MOUTH` keyed by `A`–`H`, `X`, adding a `shapeKind` (`"closed" | "parted" | "wide" | "round" | "dental" | "tongue"`) alongside `w`, `h`, `open`.
   - Preserve `fCurr.mouthMood` (`smile`, `frown`, `grit`, `neutral`) as a `cornerBias` during `talking === true` so emotional talking mouths keep upturned/downturned corners while opening.
   - Alternative considered: pre-rendered `CanvasTexture` mouth sprite sheet; rejected because vector `ShapeGeometry` / `Flat2DPart` scales cleanly at any camera zoom (`ECU` to `WIDE`) with crisp ink outlines.

4. **Continuous `blinkAmount` (`0..1`) replacing boolean `isActorBlinking`**
   - Add `actorBlinkAmount(frame, actorId)` in `actor3d.ts` (using the same deterministic schedule as `isActorBlinking`, returning `0..1` with a 2-frame close and 3-frame open ease) and keep `isActorBlinking` as `blinkAmount > 0.5` for backward compatibility with existing tests.

5. **Parametric stride bob + foot pitch + anticipation curve in `actor3d.ts`**
   - Compute `shoeLRotZ` / `shoeRRotZ` and double-frequency `strideBobY` inside `evaluateActorPose` from `state.stridePhase` and `state.moveMode`.
   - Apply a shaped `anticipateOvershootBlend(t)` curve selectively to high-energy actions (`jump`, `slam_desk`, `sword_swing`, `shrug`, `point_viewer`, `charge`) while keeping calm actions (`standing`, `listening`, `sit_idle`) on smooth cubic easing.

## Risks / Trade-offs

- **[Risk] Existing unit tests asserting exact `isActorBlinking` or `evaluateActorPose` numeric values may break** → Keep `isActorBlinking` boolean wrapper intact and update/add targeted assertions for new pose fields (`blinkAmount`, `shoeLRotZ`, `shoeRRotZ`, `visemeShape`).
- **[Risk] Tapered limb geometry regeneration per frame if `useMemo` keys miss** → Memoize `ShapeGeometry` cleanly on rounded/quantized joint angles or keep `segments = 10` lightweight so CPU frame time stays negligible.
- **[Risk] Emotion-preserving talking mouths colliding with mustaches/beards** → Keep mouth Z-layering (`z = 0.024`) and vertical bounds (`±0.06` around `y = 0.21`) consistent with existing facial hair clearance.
