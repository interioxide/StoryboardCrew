# Tasks

## 1. Surface Finishes & Sculpted Garment Primitives

- [x] 1.1 Add `GarmentFinish` (`"fabric" | "leather" | "metal" | "silk"`) presets and optional `finish` prop to `Flat2DPart`, `Shape2DPart`, and `OutlinePart` (`remotion/three/CharacterAppearanceLayers.tsx`, `remotion/three/ProfileParts.tsx`), and add unit tests in `tests/remotion/clothing.test.ts` verifying roughness/metalness per finish.
- [x] 1.2 Add directional torso core-shadowing and soft waist/armpit fabric crease accents to `Torso2DPart` and `SideTorsoPart` driven by scene key-light direction (`remotion/three/CharacterAppearanceLayers.tsx`, `remotion/three/ProfileParts.tsx`, `remotion/three/Character2D3D.tsx`); verify with `tests/remotion/clothing.test.ts`.

## 2. Profile-Accurate Upper Clothing, Outerwear, Belts & Accessories

- [x] 2.1 Upgrade `DynamicUpperClothingLayer` (`remotion/three/CharacterAppearanceLayers.tsx`) to accept `view` and `skin`: render true skin necklines (`tunic`, `blouse`, `dress`), single leading-edge lapels/collars in `side` view and foreshortened far lapels in `three-quarter` view, sculpted notched lapels and `filipiniana` butterfly sleeves, edge-on side belt buckles, under-layer shadows, and dedicated `back`-view details (`hoodie` hood, `blazer`/`coat` center seam & vent, `kimono`/`hanfu` rear obi bow, `samurai-do` rear plates, `filipiniana` rear butterfly sleeves); verify in `tests/remotion/clothing.test.ts`.
- [x] 2.2 Upgrade `DynamicOuterwearLayer` and `DynamicAccessoriesLayer` (`remotion/three/CharacterAppearanceLayers.tsx`) for `front`, `three-quarter`, `side`, and `back` views: render `apron` crossed back straps/tie, `sash`/`bandolier` rear diagonal wrap, curved U-chain `necklace`/`pendant`/`rosary`/`medallion`, `satchel` crossbody strap across all views, and `scarf`/`epaulettes` in `back` view, applying `metal`/`leather` finishes to buckles, badges, pauldrons, and medallions; verify in `tests/remotion/clothing.test.ts`.
- [x] 2.3 Wire `DynamicUpperClothingLayer`, `DynamicOuterwearLayer`, and `DynamicAccessoriesLayer` to render with `view` (including `"back"`) and `skin` in `remotion/three/Character2D3D.tsx`, replacing the generic back-view yoke fallback when `ap?.upperClothing` is set; verify with `tests/remotion/side-views.test.ts`.

## 3. Profile-Accurate Lower Clothing, Sleeves & Footwear Layering

- [x] 3.1 Upgrade `DynamicLowerClothingLayer` (`remotion/three/CharacterAppearanceLayers.tsx`) with `view`, `widthScale`, and `strideFlare`: narrow skirts/hakama/robes/sarongs/shorts/breeches in `three-quarter` and `side` views with subtle stride flare, replace front fly seams with rear pockets/seams/pleats in `back` view, and add the rear hanging `bahag` flap in `side` and `back` views; verify in `tests/remotion/clothing.test.ts`.
- [x] 3.2 Upgrade `HoseLimb` and arm rendering in `remotion/three/Character2D3D.tsx` to blend shoulder roots seamlessly into the torso (no circular shoulder ink seam), implement all 5 `upperClothing.sleeves` styles (`full`, `short`, `wide`, `rolled`, `sleeveless`) via proximal/distal sleeve splitting and flared wide widths, and layer trouser hems over `shoes`/`sneakers` while tucking narrow cuffs behind `boots`/`combat-boots`/`greaves`; verify in `tests/remotion/character2d3d.test.ts` and `tests/remotion/clothing.test.ts`.

## 4. Docs & Full Verification

- [x] 4.1 Update `docs/CHARACTER_BIBLE.md` to document multi-view clothing (`front`/`3/4`/`side`/`back`), sleeve style rendering (`full`/`short`/`wide`/`rolled`/`sleeveless`), and 2D garment material finishes.
- [x] 4.2 Run `npm run typecheck` and `npm test` and confirm all checks pass with zero regressions.
