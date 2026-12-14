# Proposal

## Why

3D official seals (`shape: "seal"` in `SetPieces.tsx`) currently render their front and back faces with unlit `meshBasicMaterial` on flat discs, so they look like glowing paper stickers that ignore 3D directional lighting, shadows, and PMREM reflections, and they only offer 6 heraldic motifs (`bsp`, `eagle`, `scales`, `globe`, `star-wreath`, `bank`). Meanwhile, every character lapel/chest badge (`accessories: [{ style: "badge" }]`) renders the exact same `128×128` round yellow-star circle regardless of whether the character is a police officer, general, diplomat, doctor, or journalist. Upgrading seal lighting/relief/motifs and introducing distinct badge silhouettes and motifs will make official emblems, uniforms, and close-up seal reveals look crisp, metallic, and historically authentic while staying 100% procedural, offline, and CPU-friendly.

## What Changes

- **PBR-lit 3D relief seals (`remotion/three/SetPieces.tsx` & `remotion/three/sealTextures.ts`):**
  - Replace unlit `meshBasicMaterial` on seal faces in PBR mode with `meshPhysicalMaterial` (`metalness`, `roughness`, `clearcoat`, `envMapIntensity`) paired with a procedural embossed height/bump canvas (`getSealBumpTexture`) so raised borders, laurel wreaths, emblems, and legends physically catch 3D lights and PMREM reflections (keeping legacy flat shading in `"toon"` mode).
  - Add a sculpted 3D metallic torus bezel rim around seal faces so oblique camera angles read real physical thickness and rim highlights.
  - Upgrade seal canvas resolution to `768×768` with anisotropic filtering, concentric guilloché/sunburst background engraving, and auto-fitted curved legend typography so long institution names never crowd flanking stars.
- **Expanded seal motifs & wax-seal finish (`src/script/scriptJson.ts` & `remotion/three/sealTextures.ts`):**
  - Extend `sealMotif` with `crown`, `cross-keys`, `shield`, `sun-rays`, `torch`, `anchor`, and `wax` (organic scalloped crimson/gold wax stamp look for treaties, royal decrees, and historical letters).
- **Role-authentic character badges (`src/script/scriptJson.ts`, `remotion/three/sealTextures.ts`, `remotion/three/CharacterAppearanceLayers.tsx`):**
  - Add optional `badgeShape` (`"round" | "shield" | "star" | "ribbon-medal" | "id-card" | "lapel-pin"`, default `"round"`) and `badgeMotif` (`"star" | "eagle" | "scales" | "cross" | "sun" | "crown" | "stripes" | "press" | "medical"`, default `"star"`) on character `accessories` items.
  - Render crisp `256×256` deterministic badge textures with real silhouette shapes (police heraldic shield, sheriff 6-point star, military ribbon bar + hanging medal, rectangular press/office ID card, metallic lapel pin) and beveled enamel/metallic highlights.
- **Agent & doc alignment:** Document the new seal motifs and badge shapes/motifs in `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, and `docs/CHARACTER_BIBLE.md`.

### Impact on Existing Videos

**Yes — existing videos using `shape: "seal"` or character `badge` accessories will render with richer lighting, sculpted bezels, higher-resolution textures, and embossed metallic relief in `"pbr"` mode.** Every existing `script.json` remains 100% schema-compatible with zero edits required (`badgeShape` defaults to `"round"` and `badgeMotif` defaults to `"star"`), and `"toon"` mode preserves flat cel-shaded seal faces.

## Capabilities

### New Capabilities
- `badges-and-seals`: Physically lit embossed 3D seals with sculpted rims, expanded heraldic/wax motifs, and multi-silhouette character badges controlled via `script.json`.

### Modified Capabilities
<!-- No existing main spec requirements are changing. -->

## Impact

- **Schema:** `src/script/scriptJson.ts` (`SetPiecePartSchema.sealMotif`, `CharacterAccessorySchema` optional `badgeShape` / `badgeMotif`).
- **Three.js renderer:** `remotion/three/sealTextures.ts`, `remotion/three/SetPieces.tsx`, `remotion/three/CharacterAppearanceLayers.tsx`.
- **Tests:** New unit tests in `tests/remotion/badges-seals.test.ts` verifying deterministic caching, embossed bump-map generation, expanded motifs, and badge shape/motif presets.
- **Agents & docs:** `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/CHARACTER_BIBLE.md`.
- **Constraints:** Follows `AGENTS.md` and `channels/<id>/style_bible.yaml` — 100% procedural, offline, free/OSS, deterministic per frame, and CPU-only friendly.
