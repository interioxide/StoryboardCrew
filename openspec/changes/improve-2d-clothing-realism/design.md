# Design

## Context

`CharacterAppearanceLayers.tsx`, `Character2D3D.tsx`, `ProfileParts.tsx`, and `profileShapes.ts` currently draw modular clothing using `Flat2DPart`, `Shape2DPart`, `OutlinePart`, and `FitContext` (`fitToTorso`). See `proposal.md` for motivation. All upgrades must remain pure TypeScript/Three.js, deterministic across parallel CPU render workers, and 100% compatible with existing `script.json` files.

## Goals / Non-Goals

**Goals:**
- Make upper clothing, outerwear, lower clothing, belts, and accessories accurate across `front`, `three-quarter`, `left`/`right` side, and `back` views.
- Implement seamless shoulder-to-torso sleeve joins, all 5 schema `sleeves` modes (`full`, `short`, `wide`, `rolled`, `sleeveless`), true skin necklines, and trouser-to-footwear layering.
- Add lightweight per-garment PBR finish presets (`fabric`, `leather`, `metal`, `silk`), sculpted lapels/collars/butterfly sleeves, and directional torso core-shadowing + fold lines.

**Non-Goals:**
- Modifying `script.json` schema (`upperClothing.sleeves` and all clothing styles already exist in `src/script/scriptJson.ts`).
- Adding external texture files or paid/network assets.
- Changing character bounding boxes, collision footprints, or timing/locomotion logic.

## Decisions

1. **Unified `view` & `skin` props across clothing layers**
   - Pass `view: "front" | "three-quarter" | "side" | "back"` (derived from `profile`) and `skin: string` into `DynamicUpperClothingLayer`, `DynamicOuterwearLayer`, `DynamicLowerClothingLayer`, and `DynamicAccessoriesLayer`.
   - Render `DynamicUpperClothingLayer`, `DynamicOuterwearLayer`, and `DynamicAccessoriesLayer` in `back` view as well (removing the blanket `profile.showFrontTorsoDetails` guard for those layers, while each layer switches cleanly on `view === "back"` vs `"side"` vs `"front"`/`"three-quarter"`).
   - Alternative considered: duplicating back-view garments inside `Character2D3D.tsx`; rejected because keeping front/3/4/side/back logic co-located per garment style in `CharacterAppearanceLayers.tsx` prevents drift.

2. **Two-zone `HoseLimb` rendering for `short` and `rolled` sleeves + seamless shoulder blend**
   - Add an optional `sleeveSplit?: { splitAt: number; distalColor: string; bandColor?: string; bandWidth?: number }` and `blendShoulder?: boolean` to `HoseLimb` in `Character2D3D.tsx`.
   - For `"short"` (`splitAt = 0.42`) and `"rolled"` (`splitAt = 0.62`), render the proximal sleeve segment in `sleeveColor` with a hem/rolled cuff band and the distal forearm segment in `skin` along the same Bézier centreline so the elbow bends smoothly with zero gap.
   - For `"wide"` sleeves, pass flared ribbon widths `[0.165, 0.21, 0.27]`.
   - For `blendShoulder`, place a small un-outlined `Flat2DPart` shoulder-cap fill in `sleeveColor` at the shoulder root (in front of the arm's root ink arc) so the sleeve merges into the torso cleanly.

3. **Lightweight `GarmentFinish` material mapping on `Flat2DPart` / `Shape2DPart` / `OutlinePart`**
   - Define `GARMENT_FINISHES = { fabric: { roughness: 0.9, metalness: 0.0 }, leather: { roughness: 0.55, metalness: 0.04 }, metal: { roughness: 0.28, metalness: 0.78 }, silk: { roughness: 0.42, metalness: 0.06 } }` (defaulting to `"fabric"` or legacy `0.78 / 0.02` when unset).
   - Reuse the existing `ShadingContext` emissive tint while letting metallic armor, buckles, medallions, and crowns respond naturally to `RoomEnvironment` IBL.

4. **Side/3/4 lower-garment width scaling & stride flare**
   - Pass `widthScale` (`bodySX` in `three-quarter`, `0.62` in `side`, `1` in `front`/`back`) and `strideFlare` (`Math.abs(strideSwing) * 0.35`) into `DynamicLowerClothingLayer` so skirts, hakama, robes, and sarongs match turned torso depth and widen slightly during mid-stride.

5. **Directional torso core-shadow**
   - Derive `shadowSide = rim.side` (already computed in `Character2D3D.tsx` from `moodFor(lighting).keyPos[0]`) and render a soft low-opacity (`0.09`) core-shadow strip along the opposite torso flank plus 2 subtle waist/armpit crease lines inside `Torso2DPart` / `SideTorsoPart`.

## Risks / Trade-offs

- **[Risk] Back-view garments overlapping `DynamicCustomAccentsLayer` at `anchor="back"`** → Keep back-view clothing trim at `z = 0.012..0.024` and custom `back` accents at `z = 0.028+` so custom back accents stay visible on top.
- **[Risk] Metallic 2D armor looking too dark in `noir`/`night` moods** → `ShadingContext` emissive tint already lifts character luminance in dark moods; cap metalness at `0.78` and roughness at `0.28` so armor keeps clear silhouette readability in night scenes.
- **[Risk] Existing `side-views.test.ts` or `character2d3d.test.ts` expectations** → Keep all existing exported signatures backward-compatible (all new props optional with safe defaults) and add dedicated unit tests in `tests/remotion/clothing.test.ts`.
