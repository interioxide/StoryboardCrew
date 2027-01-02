# Proposal

## Why

While 2D character anatomy, lip-sync, and 3D diorama environments have been upgraded, 2D character clothing still shows clear visual artifacts across camera angles: side views squash both blazer lapels onto the chest and keep skirts/hakama at full front width, back views hide almost all upper clothing, outerwear, and accessories, circular arm roots stamp black arcs across the shoulder socket, `short`/`wide`/`rolled` sleeve styles from `script.json` are ignored, scoop/V necklines draw flat gray pills instead of skin, and armor, gold trim, leather, and cotton all share the same flat plastic roughness (`0.78`). Upgrading 2D clothing geometry, multi-view accuracy, sleeve construction, and fabric/material shading across `front`, `three-quarter`, `left`/`right` side, and `back` views will make characters look tailored, historically faithful, and cohesive with the stylized-PBR 3D worlds.

## What Changes

- **Profile-accurate garments & accessories across all 4 views (`front`, `3/4`, `left`/`right` side, `back`):**
  - Hide far lapels/collar flaps in `side` view and foreshorten them in `three-quarter` view (`blazer`, `coat`, `uniform-jacket`, `lapel`, `y-wrap`).
  - Render dedicated `back`-view garment details in `DynamicUpperClothingLayer`, `DynamicOuterwearLayer`, and `DynamicAccessoriesLayer` (hoodie hood, jacket back seam/vent, kimono/hanfu rear obi bow, apron straps/tie, sash/bandolier rear wrap, scarf rear wrap/tail, epaulettes, satchel crossbody strap).
  - Pass `view` and `bodySX` into `DynamicLowerClothingLayer` so `back` view renders rear pockets/seams/pleats instead of a front fly, `side`/`three-quarter` views narrow lower garments to match torso depth with subtle stride flare, and `bahag` renders its rear hanging flap in `side`/`back` views.
  - Upgrade `filipiniana` butterfly sleeves to sculpted arched shapes visible across all views, replace straight necklace bars with curved U-chains, add crossbody straps to `satchel`, and render edge-on belt buckles in `side` view (omitted in `back` view).
- **Seamless shoulders, real sleeve styles, skin necklines & footwear layering:**
  - Blend arm shoulder roots seamlessly into the torso with a matching sleeve-cap overlay instead of an ink semicircle cutting across the shoulder.
  - Implement all 5 schema `upperClothing.sleeves` modes (`full`, `short`, `wide`, `rolled`, `sleeveless`) in `Character2D3D.tsx`.
  - Pass `skin` into `DynamicUpperClothingLayer` so `tunic`, `blouse`, and `dress` render true skin necklines.
  - Layer trouser hems over dress shoes/sneakers while tucking narrow leg cuffs behind `boots`/`combat-boots`/`greaves`.
- **Sculpted garment details, surface finishes & directional core-shadowing:**
  - Add a `finish?: "fabric" | "leather" | "metal" | "silk"` material hint to `Flat2DPart`/`Shape2DPart`/`OutlinePart` so metallic armor, buckles, and medallions catch PBR specular highlights while cloth stays matte.
  - Replace flat rectangular lapels/trim with sculpted shapes + under-layer fabric shadows, and add subtle directional torso core-shadowing and waist/armpit fold lines across all views.

### Impact on Existing Videos

**Yes — existing videos will re-render with upgraded 2D clothing across all profile views.** Every existing `script.json` remains 100% schema-compatible and requires no edits; characters that already specify `sleeves: "short" | "wide" | "rolled"` or turn into `side` / `back` views will automatically display the accurate clothing silhouettes and finishes.

## Capabilities

### New Capabilities

- `character-clothing-profiles`: Multi-view accurate upper clothing, outerwear, lower clothing, belts, and accessories across `front`, `three-quarter`, `left`/`right` side, and `back` views.
- `character-sleeves-and-seams`: Seamless shoulder-to-torso sleeve joins, full `sleeves` schema support (`full`, `short`, `wide`, `rolled`, `sleeveless`), skin-tone necklines, and trouser-to-footwear layering.
- `character-fabric-shading`: Per-garment PBR surface finishes (`fabric`, `leather`, `metal`, `silk`), sculpted lapels/collars with under-layer shadows, and directional torso core-shadowing and fabric folds.

### Modified Capabilities

<!-- No existing spec-level capability requirements change. -->

## Impact

- **Three.js character clothing & profile renderer:** `remotion/three/CharacterAppearanceLayers.tsx`, `remotion/three/Character2D3D.tsx`, `remotion/three/ProfileParts.tsx`, `remotion/lib/profileShapes.ts`, `remotion/lib/actor3d.ts`.
- **Tests:** `tests/remotion/side-views.test.ts`, `tests/remotion/character2d3d.test.ts`, and a new focused `tests/remotion/clothing.test.ts`.
- **Docs:** `docs/CHARACTER_BIBLE.md` (document multi-view clothing, sleeve styles, and fabric finishes).
- **Constraints:** 100% free/OSS, CPU-only render-friendly, deterministic, zero `script.json` schema breaking changes.
