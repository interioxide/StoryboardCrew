# Proposal

## Why

3D object placement checks are currently incomplete and mostly advisory: the existing watercraft warning in `src/script/checks.ts` does nothing when `water.layout` is `"none"` (allowing ships to sit on grass, streets, or inside rooms), omits `fishing-boat`, marine animals, and watercraft set pieces/GLBs, and never catches the inverse problem—land vehicles, buildings, trees, indoor furniture, wall frames, or characters placed in open water or floating with no supporting surface. Adding a single shared real-world spatial domain model across validation, deterministic rendering, and AI storyboarding ensures every 3D object sits in a physically logical place (ships on the sea, cars on land/roads, sailors on decks, posters on walls) without silently producing broken visuals.

## What Changes

- **Shared spatial-domain & world-zone module (`remotion/lib/worldPlacement.ts`):** Define one pure TypeScript source of truth shared by `src/` validation and `remotion/` rendering that computes exact scene zones (`waterZone`, `landZone`, `roomWalls`, `roadBand`, `decks` for ships/boats/islands) matching `Environments.tsx` geometry, and classifies every prop, dressing item, animal species, and catalog `.glb` model into its real-world habitat domain (`water-surface`, `underwater`, `airborne`, `space`, `land-vehicle`, `outdoor-land`, `indoor-floor`, `wall-mounted`, `surface-supported`, `island`, `land-actor`).
- **Blocking real-world placement validation (`src/script/checks.ts`):** Promote physically impossible placements to blocking errors in `checkScriptJson` with actionable fix hints (e.g., watercraft without water or on the land side of a shoreline; land vehicles, buildings, trees, or unsupported characters inside water; underwater/space-only objects in mismatched worlds; wall-mounted dressing with no wall), and keep soft warnings for unusual-but-possible placements (e.g., indoor furniture outdoors).
- **Creative escape hatch (`placement: "free"`):** Add an optional `placement: "free"` field on `Scene3dSchema` (and/or individual props/dressing/setPieces) in `src/script/scriptJson.ts` so intentionally surreal or metaphorical scenes can bypass habitat checks explicitly.
- **Deterministic render-time grounding (`remotion/lib/stageCast.ts` & `remotion/three/Scene3D.tsx`):** Automatically snap watercraft `y` to the active water layout's exact waterline, lift characters and deck cargo placed within a ship/boat/island footprint onto `deckY`, and keep wall-mounted dressing flush with room walls when indoors.
- **AI storyboarding & visual review guidance:** Add a concise real-world placement cheat sheet (shoreline Z-bounds, wall bounds, deck boarding) to `.claude/agents/scene-director.md` and a physical habitat check to `.claude/agents/scene-reviewer.md`, then sync agent copies via `npm run sync-agents`.

### Impact on Existing Videos

**Yes — existing videos with valid scenes may shift vertically by small amounts where watercraft snap cleanly to the waterline or sailors snap onto ship decks, and existing `script.json` files with physically invalid placements (such as a ship on land with `water.layout: "none"`, or a car in water) will now fail `npm run validate` until fixed or marked `placement: "free"`.** All valid scripts remain schema-compatible with zero required edits.

## Capabilities

### New Capabilities
- `world-placement-logic`: Real-world habitat and spatial-zone validation, deterministic waterline/deck/wall grounding, creative `placement: "free"` override, and AI storyboarding/review alignment for 3D objects and characters.

### Modified Capabilities
<!-- No existing main spec requirements are changing. -->

## Impact

- **Shared placement math:** New `remotion/lib/worldPlacement.ts` (browser- and Node-pure, per `docs/ARCHITECTURE.md`), plus updates in `remotion/lib/stageCast.ts` and `remotion/lib/dressing.ts`.
- **Schema & validation:** `src/script/scriptJson.ts`, `src/script/checks.ts`, `src/assets/modelCatalog.ts` / `assets/models/catalog.json` (optional `domain` metadata).
- **3D renderer:** `remotion/three/Scene3D.tsx`, `remotion/three/Props3D.tsx`, `remotion/three/Environments.tsx` (share shoreline/waterline constants).
- **Agent roles & docs:** `.claude/agents/scene-director.md`, `.claude/agents/scene-reviewer.md` (synced via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`.
- **Constraints:** Follows `AGENTS.md` and `channels/<id>/style_bible.yaml` — deterministic per frame, offline, free/OSS, and CPU-only friendly.
