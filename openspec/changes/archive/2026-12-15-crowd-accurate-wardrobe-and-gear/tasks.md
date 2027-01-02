# Tasks

## 1. Schema & Era Validation (`CrowdWardrobeSchema`)

- [x] 1.1 Add optional `CrowdWardrobeSchema` (`clothing`, `headwear`, `cape`, `capeColor`, `footwear`, `gear`, `shield`, `shieldColor`, `accessories`, `trimColor`) to `CrowdSchema` in `src/script/scriptJson.ts` and verify existing crowd schema tests in `tests/script/scene3d.test.ts` pass alongside new wardrobe parsing cases.
- [x] 1.2 Add crowd wardrobe/gear era-anachronism checks in `src/script/era.ts` (rejecting modern `rifle`/`phone`/`helmet-modern` in pre-modern eras and `musket` in ancient eras) and verify unit tests in `tests/script/era.test.ts` pass.

## 2. Deterministic Crowd Wardrobe Resolution (`remotion/lib/crowd3d.ts`)

- [x] 2.1 Implement pure `resolveCrowdMemberWardrobe(memberIndex, spec, era, traits)` and refined bone-region vertex coloring (`classifyHumanBoneRegion`) in `remotion/lib/crowd3d.ts` covering explicit wardrobe overrides, era/behavior defaults, and `commander-only` cape selection. Verify determinism and era-mapping assertions in `tests/remotion/crowd3d.test.ts`.
- [x] 2.2 Implement pure `crowdCapeSwayAngle(tSec, phase, behavior)` in `remotion/lib/crowd3d.ts` for deterministic cape wind/stride sway across `Idle`, `Walk`, and `Run` clips, and verify unit tests in `tests/remotion/crowd3d.test.ts`.

## 3. Sculpted 3D Bone-Attached Geometry Library (`remotion/three/crowdGearGeo.ts`)

- [x] 3.1 Create `remotion/three/crowdGearGeo.ts` with module-cached, low-poly sculpted geometries (in metre units) for:
  - **Headwear:** `helmet-chinese` (dome + lamellar neck guard + brow crest/plume), `helmet-roman` (galea + crest), `helmet-medieval` (kettle/great helm), `helmet-modern`, `conical-hat`, `turban`, `headscarf`/`hood`, `cap`, `fedora`, `beret`.
  - **Clothing & capes:** tapered sculpted cape mesh, lamellar/cuirass chestplate, shoulder pauldrons, diagonal robe wrap, pleated skirt/tassets, belt + embossed waist plaque, hanging sash ribbons.
  - **Footwear:** cuffed boots, armored shin greaves, sandals, shoes.
  - **Gear, shields & accessories:** leaf-bladed spear with tassel, halberd, cross-guarded sword, recurve bow + back quiver, musket/rifle, banner flag, torch, sign, phone, umbrella, tool, round/kite/scutum/buckler shields with boss & rim, scabbard, backpack, glasses.
  Verify `npm run typecheck` passes with zero errors.

## 4. Wire Sculpted Wardrobe & Gear into `AnimatedGlbCrowd.tsx`

- [x] 4.1 Refactor `remotion/three/AnimatedGlbCrowd.tsx` to use a single metre-scaled bone anchor pivot per skeleton bone (`Head`, `Spine`, `Spine1`, `Spine2`, `Hips`, `Left/RightShoulder`, `RightHand`, `LeftForeArm`, `Left/RightLeg`, `Left/RightFoot`), shared `(color, finish)` material cache, and `resolveCrowdMemberWardrobe` so every crowd member renders accurate sculpted clothes, headwear, swaying capes, footwear, gear, shields, and accessories.
- [x] 4.2 Verify `AnimatedGlbCrowd.tsx` preserves `MAX_GLB_CROWD_MEMBERS = 18` CPU budget and graceful fallback to instanced `CrowdBlock` when `human-animated.glb` is unavailable.

## 5. Documentation, Agent Sync & Final Verification

- [x] 5.1 Document `scene3d.crowd[].wardrobe` fields and era defaults in `docs/ARCHITECTURE.md`, `README.md` (if user-facing), and `.claude/agents/scene-director.md`, then run `npm run sync-agents` and verify `tests/agents/agent-files.test.ts` passes.
- [x] 5.2 Run `npm run typecheck` and `npm test` and confirm all test suites pass cleanly.
