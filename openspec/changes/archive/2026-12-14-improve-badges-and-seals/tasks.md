# Tasks

## 1. Schema Extensions & Pure Seal/Badge Metadata

- [x] 1.1 Extend `SetPiecePartSchema.sealMotif` in `src/script/scriptJson.ts` with `crown`, `cross-keys`, `shield`, `sun-rays`, `torch`, `anchor`, and `wax`, and add optional `badgeShape` (`round`, `shield`, `star`, `ribbon-medal`, `id-card`, `lapel-pin`) and `badgeMotif` (`star`, `eagle`, `scales`, `cross`, `sun`, `crown`, `stripes`, `press`, `medical`) to `CharacterAccessorySchema`; verify with `npm run typecheck` and schema tests.
- [x] 1.2 Export pure motif/shape registries (`SEAL_MOTIFS`, `BADGE_SHAPES`, `BADGE_MOTIFS`) and curved-legend auto-fitting math (`fitCurvedLegendMetrics`) from `remotion/three/sealTextures.ts` (or a pure helper imported by it); verify with unit tests in `tests/remotion/badges-seals.test.ts` confirming all motifs/shapes are registered and long titles never exceed safe arc bounds.

## 2. High-Detail Seal Textures, Embossed Bump Maps & 3D Bezel

- [x] 2.1 Upgrade `getSealTexture` in `remotion/three/sealTextures.ts` to `768×768` with anisotropic filtering, concentric guilloché/sunburst field detail, auto-fitted curved legend typography, and drawing routines for `crown`, `cross-keys`, `shield`, `sun-rays`, `torch`, `anchor`, and scalloped `wax` seals, plus add cached `getSealBumpTexture` generating the paired embossed height map; verify with `npm run typecheck` and `tests/remotion/badges-seals.test.ts`.
- [x] 2.2 Upgrade `part.shape === "seal"` in `remotion/three/SetPieces.tsx` to add sculpted 3D metallic torus bezel rings (omitted for `wax`) and render PBR-lit `meshPhysicalMaterial` with `bumpMap`, `clearcoat`, and wax/metallic presets in `"pbr"` mode while preserving flat `meshBasicMaterial` in `"toon"` mode; verify with `npm run typecheck`.

## 3. Multi-Silhouette Character Badges

- [x] 3.1 Upgrade `getBadgeTexture(primaryColor, accentColor, shape, motif)` in `remotion/three/sealTextures.ts` to `256×256` with transparent silhouette rendering for `round`, `shield`, `star`, `ribbon-medal`, `id-card`, and `lapel-pin`, plus crisp inner motifs (`star`, `eagle`, `scales`, `cross`, `sun`, `crown`, `stripes`, `press`, `medical`); verify with `npm run typecheck`.
- [x] 3.2 Update `case "badge"` in `remotion/three/CharacterAppearanceLayers.tsx` to render on aspect-matched `<planeGeometry>` with `alphaTest` and pass `acc.badgeShape` and `acc.badgeMotif` into `getBadgeTexture`; verify with `npm run typecheck` and `tests/remotion/character2d3d.test.ts`.

## 4. Agent Instructions, Docs & Final Verification

- [x] 4.1 Document the new `sealMotif` values and `badgeShape` / `badgeMotif` accessory fields in `.claude/agents/scene-director.md`, run `npm run sync-agents`, and update `docs/SCRIPT_SYNTAX.md`, `docs/CHARACTER_BIBLE.md`, and `README.md`; verify with `npx vitest run tests/agents/agent-files.test.ts`.
- [x] 4.2 Run `npm run typecheck` and `npm test` and confirm all test suites pass with zero errors.
