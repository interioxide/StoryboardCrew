# Proposal

## Why

Foods, utensils, cookware, and small tabletop objects (such as fruit, rice, bread, sauces, plates, pots, spoons, forks, knives, bottles, and laboratory vessels) are currently approximated out of raw `box`, `cylinder`, `capsule`, and `sphere` primitives with generic `matte`, `wood`, or `ceramic` materials. In close-up (`CU` and `ECU`) shots, this causes foods to read like plastic pills or spheres, utensils to lack recognizable curved silhouettes, and small tabletop items to lack realistic surface texture or sit misaligned on tables.

## What Changes

- **Dedicated small-object, food, and utensil 3D kit (`small-objects-and-food-props`):** Introduce reusable, deterministic, multi-part procedural 3D shapes for common foods (curved fruit/bananas, mounded rice/grains, sliced/whole bread & pastries, plated meals, sauces), utensils & tools (spoon, fork, knife, ladle, mortar & pestle, chopsticks, dropper/pipette), and tableware/cookware (rimmed plate, handled mug/cup, lidded clay/metal pot, labeled bottle with internal liquid & flush cap, woven tray/basket), all built with grounded `y = 0` bases and optional semantic CC0 `.glb` auto-upgrade.
- **Expanded parametric lathe & organic geometry presets (`parametric-3d-shapes`):** Add culinary and tabletop silhouettes to `LATHE_PRESETS` (`plate`, `cup`, `jar`, `pot`, `flask`, `mortar`, `pestle`) and `ORGANIC_PRESETS` (`fruit-curved`, `food-mound`, `loaf`, `pastry`) so scenes can compose accurate small objects without bulky manual part arrays.
- **Culinary & small-object procedural PBR texture bundles (`procedural-pbr-textures`):** Add high-frequency, deterministic PBR surface kinds (`terracotta`, `ceramic-glazed`, `wicker`, `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, `brushed-metal`) with paired albedo variation, tangent-space normal, roughness, and clearcoat/specular tuning for close-up readability on CPU-only renders.
- **Automatic tabletop grounding & schema/agent guidance:** Ensure tabletop `setPieces` rest flush on supporting tables/benches/shelves without submerging, add `validate` checks for new presets/shapes, and update `.claude/agents/scene-director.md` and `.claude/agents/art-director.md` (plus `npm run sync-agents`) and `docs/` so agents use the new kit.

## Capabilities

### New Capabilities
- `small-objects-and-food-props`: Reusable multi-part procedural 3D foods, utensils, cookware, and small tabletop objects with grounded bases, close-up silhouette detail, automatic tabletop surface seating, and semantic CC0 `.glb` catalog fallback.

### Modified Capabilities
- `parametric-3d-shapes`: Expand cached lathe and organic geometry presets with culinary, vessel, and organic food silhouettes.
- `procedural-pbr-textures`: Add food, ceramic, terracotta, woven-wicker, and brushed-metal procedural PBR surface kinds tuned for micro-scale close-up rendering.

## Impact

- **Affected code:** `src/script/scriptJson.ts`, `src/script/checks.ts`, `remotion/lib/geo/latheProfiles.ts`, `remotion/lib/geo/organic.ts`, `remotion/lib/materials.ts`, `remotion/lib/setPieceGround.ts`, `remotion/lib/modelMatch.ts`, `remotion/three/textures.ts`, `remotion/three/SetPieces.tsx`, and new procedural builders under `remotion/three/` (e.g. `SmallObjects3D.tsx`).
- **Affected agents & docs:** `.claude/agents/art-director.md`, `.claude/agents/scene-director.md` (regenerated via `npm run sync-agents`), `docs/ARCHITECTURE.md`, and `README.md`.
- **Effect on existing videos:** Existing videos that only use existing shapes and materials will render identically, **except** that any previously submerged tabletop `setPieces` (such as centered `lathe` bottles/bowls placed at tabletop height) will now automatically sit flush on top of their supporting table/bench surface. Opt-in new food/utensil shapes, presets, and material kinds only affect scenes that reference them.
- **Constraints:** 100% free, open-source, deterministic, CPU-only rendering with zero render-time network calls (see `AGENTS.md` and `channels/<id>/style_bible.yaml`).
