# Design

## Context

See `proposal.md` for motivation and scope. Currently:
- `remotion/three/sealTextures.ts` generates `512×512` `CanvasTexture`s for 6 `SealMotif` values (`bsp`, `eagle`, `scales`, `globe`, `star-wreath`, `bank`) and a single `128×128` round yellow-star `getBadgeTexture(primaryColor, accentColor)`.
- `remotion/three/SetPieces.tsx` (lines 611–634) renders `part.shape === "seal"` as an open cylinder (`meshStandardMaterial`) capped with two `circleGeometry` faces using unlit `meshBasicMaterial`.
- `remotion/three/CharacterAppearanceLayers.tsx` (lines 2398–2409) renders `case "badge"` as a fixed `circleGeometry(0.075, 28)` mapped with `getBadgeTexture`.

Constraints (per `AGENTS.md` and `channels/<id>/style_bible.yaml`):
- 100% procedural and offline (no external PNG/SVG asset files or network fonts).
- Deterministic per frame and cached in module-level `Map`s so textures generate once per unique parameter tuple.
- CPU-only friendly: keep canvas generation fast (`768×768` for seals, `256×256` for badges) and avoid high-poly sculpted meshes.

## Goals / Non-Goals

**Goals:**
- Make 3D seals react authentically to PBR lighting, shadows, and procedural PMREM reflections via embossed bump maps and a sculpted torus bezel.
- Cover common historical, civic, maritime, religious, and documentary motifs (`crown`, `cross-keys`, `shield`, `sun-rays`, `torch`, `anchor`, `wax`) without needing custom image assets.
- Give characters role-authentic badges (police shield, sheriff star, military ribbon medal, press/office ID card, lapel pin) that stay readable on 2D articulated torsos at both `MS` and `CU` distances.

**Non-Goals:**
- Full 3D extruded mesh geometry for every heraldic emblem inside a seal (a paired embossed `bumpMap` on `meshPhysicalMaterial` + 3D torus rim achieves strong metallic relief at a fraction of the CPU triangle budget).
- Replacing `FollowBadge.tsx` (the 2D outro subscribe pill) or `CalloutOverlay3D.tsx` HTML callouts.

## Decisions

### 1. Paired Color + Embossed Bump Canvas for Seals (`remotion/three/sealTextures.ts`)
- **Decision:** Add `getSealBumpTexture(motif, title, subtitle)` alongside `getSealTexture(...)`, rendering a grayscale height map at `512×512` (cached by `motif|title|subtitle`):
  - Dark background (`#404040`) for recessed enamel field, mid-high (`#B0B0B0`) for inner/outer metallic rings and guilloché grooves, and bright (`#F0F0F0`) for raised beaded rope border, laurel leaves, central heraldic motif, and curved legend lettering.
  - Upgrade `getSealTexture` to `768×768` with `tex.anisotropy = 8`, subtle concentric guilloché/sunburst lines in the central field, and dynamic font-size/arc-span fitting in `drawCurvedText` so titles up to 24+ characters never collide with the left/right flanking stars.
- **Why over alternatives:** Hand-authoring normal maps or 3D-extruding text/eagles would either bloat the repo with binary assets or add thousands of triangles per seal. A cached procedural grayscale `bumpMap` takes <4 ms once and immediately makes Three.js PBR lighting sculpt the relief!

### 2. Sculpted 3D Bezel & PBR Material for `shape: "seal"` (`remotion/three/SetPieces.tsx`)
- **Decision:**
  - In `SetPieces.tsx` (`part.shape === "seal"`), add a front and back `torusGeometry(w / 2, rimTube, 12, 64)` metallic bezel framing the circular faces so oblique camera angles show a true raised gold rim.
  - When `shadingMode === "pbr"`:
    - Standard metallic seals use `<meshPhysicalMaterial map={sealTex} bumpMap={sealBump} bumpScale={0.035} metalness={0.55} roughness={0.32} clearcoat={0.65} clearcoatRoughness={0.18} envMapIntensity={1.15} />`.
    - `sealMotif === "wax"` uses `<meshPhysicalMaterial map={sealTex} bumpMap={sealBump} bumpScale={0.05} metalness={0.04} roughness={0.48} clearcoat={0.28} clearcoatRoughness={0.35} envMapIntensity={0.65} />` for authentic stamped sealing wax (and omits the metallic gold torus rim in favor of an organic scalloped wax edge).
  - When `shadingMode === "toon"`, keep `<meshBasicMaterial map={sealTex} />` for full backward compatibility.

### 3. Multi-Silhouette Character Badges (`remotion/three/sealTextures.ts` & `CharacterAppearanceLayers.tsx`)
- **Decision:**
  - Extend `CharacterAccessorySchema` in `src/script/scriptJson.ts` with optional:
    - `badgeShape?: "round" | "shield" | "star" | "ribbon-medal" | "id-card" | "lapel-pin"` (default `"round"`)
    - `badgeMotif?: "star" | "eagle" | "scales" | "cross" | "sun" | "crown" | "stripes" | "press" | "medical"` (default `"star"`)
  - Upgrade `getBadgeTexture(primaryColor, accentColor, shape, motif)` to `256×256` with transparent background outside each silhouette (`round`, `shield`, `star`, `ribbon-medal`, `id-card`, `lapel-pin`) and crisp inner motifs.
  - In `CharacterAppearanceLayers.tsx`, render `case "badge"` on a `<planeGeometry>` sized to match the badge silhouette's aspect ratio (e.g. `[0.16, 0.16]` for `round`/`shield`/`star`, `[0.13, 0.19]` for `ribbon-medal`/`id-card`, `[0.10, 0.10]` for `lapel-pin`) with `alphaTest={0.08}` so non-circular silhouettes (shields, 6-point stars, ribbon medals, ID cards) have razor-sharp edges without circular clipping!
- **Why over alternatives:** Using `circleGeometry` clips shields, stars, and rectangular ID cards into circles. Switching to `planeGeometry` + transparent `256×256` silhouette texture supports every badge shape with 2 triangles and zero extra draw calls.

## Risks / Trade-offs

- **Dark scenes could make metallic PBR seals slightly darker than the old unlit `meshBasicMaterial`** → Mitigation: Set `metalness: 0.55` (rather than `0.95` which turns dark without bright reflections) and `envMapIntensity: 1.15` so seals stay brightly readable under our mood-aware PMREM IBL even in `night`/`noir` scenes.
- **Node unit tests importing `sealTextures.ts` without DOM `document.createElement("canvas")`** → Mitigation: Export pure metadata/helper functions (e.g., `SEAL_MOTIFS`, `BADGE_SHAPES`, `BADGE_MOTIFS`, `fitCurvedLegendMetrics`) so Node unit tests verify typography fitting, motif coverage, and schema validation without needing a browser canvas, and guard `document` gracefully in texture helpers.
