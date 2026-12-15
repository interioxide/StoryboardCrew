# Proposal

## Why

Background 3D crowds now render on the rigged Quaternius `human-animated.glb` skeleton, but their clothing, headwear, capes, footwear, weapons, shields, and accessories are currently limited to flat bone-weighted vertex colors and a few boxy placeholder primitives with no way for `script.json` to specify era- or faction-accurate outfits and battle gear. Adding a structured, reusable 3D crowd wardrobe and gear system ensures background armies, civilians, and historical/modern crowds visually match the foreground 2D cast without manual 3D modeling or paid assets.

## What Changes

- **Schema extension (`CrowdSchema`):** Add an optional, backwards-compatible `wardrobe` object to `scene3d.crowd[]` supporting `clothing`, `headwear`, `cape`, `capeColor`, `footwear`, `gear`, `shield`, `shieldColor`, `accessories`, and `trimColor`. Existing crowd specs without `wardrobe` continue to validate and automatically resolve era- and behavior-appropriate defaults.
- **Sculpted 3D bone-attached wardrobe & gear library:** Replace boxy placeholder attachments in `AnimatedGlbCrowd.tsx` with cached, low-poly sculpted Three.js geometries mounted on exact humanoid skeleton bones (`Head`, `Spine`/`Spine1`/`Spine2`, `Hips`, `Left/RightShoulder`, `RightHand`, `LeftForeArm`, `Left/RightLeg`, `Left/RightFoot`):
  - **Clothes & armor:** Layered cuirass/lamellar chestplates, diagonal wrapped robes, jackets/vests, pleated skirts/tassets, and detailed bone-weighted vertex color zones (collar, tunic, belt, trousers, sleeves, footwear).
  - **Headwear:** Period-accurate helmets (`helmet-chinese`, `helmet-roman`, `helmet-medieval`, `helmet-modern`), conical straw hats, turbans, headscarves/hoods, fedoras, berets, and caps.
  - **Capes:** Tapered, shoulder-clasped 3D capes (`short`, `long`, `commander-only`) with deterministic wind/stride sway synchronized to walk/run cycles.
  - **Footwear:** Sculpted boots, armored shin greaves, sandals, and shoes.
  - **Gear, shields & accessories:** Leaf-bladed spears with tassels, halberds, swords, recurve bows + back quivers, muskets/rifles, banners/flags, torches, round/kite/scutum/buckler shields with metal bosses & rim trim, pauldrons, waist plaques, hanging sashes, scabbards, backpacks, and eyeglasses.
- **Era validation:** Extend `src/script/era.ts` to catch anachronistic crowd wardrobe/gear combinations (e.g., modern rifles, helmets, or phones in pre-modern eras).
- **Documentation & agent guidance:** Document the new `crowd[].wardrobe` fields in `docs/ARCHITECTURE.md` and `.claude/agents/scene-director.md`, and run `npm run sync-agents`.

## Capabilities

### New Capabilities
<!-- None; this extends the existing `crowd-illustrations` capability. -->

### Modified Capabilities
- `crowd-illustrations`: Expand 3D crowd wardrobe, headwear, cape, footwear, handheld gear, shield, and accessory requirements to support schema-driven and era-defaulted bone-attached sculpted 3D attachments on rigged crowd humans, plus era-anachronism checks.

## Impact

- **Existing videos:** Existing videos that use `scene3d.crowd` **will render with upgraded visual quality** (sculpted helmets, armor, capes, shields, boots, and weapons replacing boxy placeholder geometry on `human-animated.glb`), while remaining 100% schema-compatible and preserving existing positions, timings, palettes, and behaviors.
- **Affected code:** `src/script/scriptJson.ts`, `src/script/era.ts`, `remotion/lib/crowd3d.ts`, `remotion/three/AnimatedGlbCrowd.tsx`, `remotion/three/Crowd3D.tsx`, `tests/remotion/crowd3d.test.ts`, `tests/script/era.test.ts`, `docs/ARCHITECTURE.md`, `.claude/agents/scene-director.md` (and synced agent copies).
- **Performance & constraints:** 100% free/OSS and CPU-only; all sculpted attachment geometries and shared materials are cached once at module scope and capped to `MAX_GLB_CROWD_MEMBERS` (`18`) skeletal humans per crowd block.
