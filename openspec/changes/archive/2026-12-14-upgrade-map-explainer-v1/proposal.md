# Proposal

## Why

Our offline `geoMap` renderer currently supports only single-color country highlights, one 2-point great-circle route, and fixed-percentage reveal timing. History and geopolitics explainers frequently need rival factions or historical empires, multi-stop or multi-prong routes with moving markers, and map events that land on the exact spoken word with matching audio cues.

## What Changes

- **Multi-color factions, custom territories & animated spread:**
  - Add optional `factions` (named/colored groups of countries with optional `atWord` and `spread` animation) alongside existing `highlightCountries`.
  - Add optional `territories` (custom closed `[lon, lat]` GeoJSON-style polygons with fill color, border, label, and `atWord` reveal) for historical empires, frontlines, or disputed zones not represented by modern 50m country borders.
- **Multiple multi-waypoint routes with moving icons:**
  - Add optional `routes` array (up to 6 routes per scene) supporting 2+ `[lon, lat]` waypoints, custom color, label, optional `atWord` start, and an optional moving `marker` icon (`arrow`, `ship`, `plane`, `army`, `train`, `dot`).
  - Keep existing singular `route` fully supported as a shorthand.
- **Word-synced map beats & map SFX:**
  - Add optional `atWord` timing on `pins`, `zones`, `routes`, `factions`, and `territories`, resolved to exact scene-local frames in `src/render/plan.ts` (`plannedGeoMap`) rather than inside Remotion components.
  - Emit automatic map SFX cues in `src/render/plan.ts` (fly-in glide, pin pop, route draw scratch/swish, zone ping) using deterministic offline FFmpeg `lavfi` recipes in `src/render/sfx.ts`.
- **Validation, docs & agent instructions:**
  - Validate faction country names, territory polygon vertices, route waypoints, and `atWord` bounds in `src/script/checks.ts`.
  - Update `.claude/agents/scene-director.md`, run `npm run sync-agents`, and update `README.md` / `docs/ARCHITECTURE.md` / `docs/SCRIPT_SYNTAX.md`.
- **Backward compatibility (existing videos):**
  - Visually, existing `script.json` files render identically because all new `geoMap` fields are optional and default behavior matches current `evaluateGeoMapTimeline`.
  - Audibly, existing `geoMap` scenes gain subtle automatic map SFX (fly-in glide, pin pop, route draw, zone ping) on re-render unless `geoMap.sfx === false`.

## Capabilities

### New Capabilities
- `geo-map-explainer`: Multi-color factions, custom historical/regional territory polygons with animated reveal, multi-waypoint routes with moving travel markers, word-synced (`atWord`) map beat scheduling, and automatic offline map SFX.

### Modified Capabilities
<!-- No existing specs in openspec/specs/ cover geoMap. -->

## Impact

- **Schema & validation:** `src/script/scriptJson.ts`, `src/script/checks.ts`, `src/script/geoCountries.ts`.
- **Render planning & audio:** `src/render/types.ts`, `src/render/plan.ts`, `src/render/sfx.ts`.
- **Map math & rendering:** `remotion/lib/geoMap.ts`, `remotion/maps/GeoMap.tsx`, `remotion/Short.tsx`.
- **Tests:** `tests/remotion/geomap.test.ts` (plus plan/SFX/validation assertions).
- **Agent roles & docs:** `.claude/agents/scene-director.md` (and synced copies via `npm run sync-agents`), `docs/ARCHITECTURE.md`, `docs/SCRIPT_SYNTAX.md`, `README.md`.
- **Zero new paid dependencies or network calls:** All geometry, SVG icons, and FFmpeg `lavfi` SFX remain 100% offline, free, and CPU-only.
