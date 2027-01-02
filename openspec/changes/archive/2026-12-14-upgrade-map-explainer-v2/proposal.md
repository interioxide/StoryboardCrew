# Proposal

## Why

With v1 (`upgrade-map-explainer-v1`) covering multi-color factions, custom territories, multi-waypoint routes with markers, word-synced beats, and map SFX, our map explainer still renders strictly flat 2D Mercator scenes with hard cuts between consecutive maps, coarse 50m coastlines on close-ups, no physical/editorial cartography chrome, and no way to keep the host on screen over a map. Adding 3D globe/tilted flyovers, seamless multi-scene map continuity, physical layers, editorial widgets, and host picture-in-picture completes a full documentary-grade offline map studio.

## What Changes

- **3D Globe, 2.5D Tilted Flyovers & Map `continuesShot`:**
  - Add `geoMap.projection` (`"mercator"` | `"globe"`, default `"mercator"`). `"globe"` uses offline `d3.geoOrthographic` with 3D sphere shading, atmosphere rim, and front-hemisphere clipping.
  - Add optional `pitch` (`0..45` deg) and `bearing` (`-45..45` deg) on `geoMap.from` and `geoMap.to` for smooth 2.5D tilted Mercator flyovers.
  - Extend `continuesShot` (in `src/script/carryOver.ts` and `remotion/Short.tsx`) so consecutive `geoMap` scenes with matching projection and theme flow continuously from the previous scene's final camera state without a cut or whoosh.
- **High-Res Coastlines & Physical Geography Layers:**
  - Add `geoMap.detail` (`"standard"` | `"high"`, default `"standard"`) to render `world-atlas/countries-10m.json` (already installed) when crisp close-up coastlines are needed.
  - Add offline curated physical layers: `geoMap.showOceans` (subtle italic ocean & sea labels) and `geoMap.showRivers` (major world river polylines).
- **Editorial Cartographic Widgets:**
  - Add `geoMap.widgets`: optional `legend` (auto-built from `factions` and `territories`), `scaleBar` (accurate dynamic km bar from current latitude/scale), and `yearTicker` (`{ from, to?, era? }` animated year counter).
  - Add optional `showDistance: true` on routes (auto-computes great-circle km via `d3.geoDistance`) and optional `flag` badge on pins (inline SVG mini-flag).
- **Host / Character Picture-in-Picture on `geoMap`:**
  - Add optional `geoMap.hostOverlay` (`{ corner: "bottom-left" | "bottom-right", size?: "sm" | "md" }`) so `remotion/Short.tsx` mounts the existing lip-synced `CharacterCast` inside a framed PiP card over the map, clear of bottom captions.
- **Backward compatibility (existing videos):**
  - Existing `script.json` files render identically (both visually and audibly) because all v2 fields are optional and default to current flat Mercator, 50m borders, no widgets, and no host overlay.

## Capabilities

### New Capabilities
- `geo-map-camera-and-projection`: 3D orthographic globe mode, 2.5D Mercator pitch/bearing camera tilt, and seamless `continuesShot` camera continuity across consecutive `geoMap` scenes.
- `geo-map-overlays-and-layers`: High-resolution 10m coastlines, curated offline ocean/river physical layers, editorial cartographic widgets (legend, scale bar, year ticker, auto-distance, pin flags), and host picture-in-picture overlay on `geoMap` scenes.

### Modified Capabilities
<!-- No existing specs in openspec/specs/ are modified. -->

## Impact

- **Schema & validation:** `src/script/scriptJson.ts`, `src/script/carryOver.ts`, `src/script/checks.ts`.
- **Map math, physical data & renderer:** `remotion/lib/geoMap.ts`, `remotion/lib/geoPhysical.ts` (new), `remotion/maps/GeoMap.tsx`, `remotion/Short.tsx`.
- **Tests:** `tests/remotion/geomap.test.ts` (plus `continuesShot` validation tests).
- **Agent roles & docs:** `.claude/agents/scene-director.md` (and synced copies via `npm run sync-agents`), `README.md`, `docs/ARCHITECTURE.md`, `docs/SCRIPT_SYNTAX.md`.
- **Zero new dependencies or network calls:** Uses already-installed `d3-geo` (`geoOrthographic`, `geoDistance`) and `world-atlas/countries-10m.json`, plus inline SVG and bundled static coordinates.
