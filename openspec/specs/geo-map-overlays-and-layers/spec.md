# geo-map-overlays-and-layers Specification

## Purpose

Defines high-resolution offline coastlines, curated physical geography layers (oceans and major rivers), editorial cartographic widgets (legend, scale bar, year ticker, auto-distance, pin flags), and host picture-in-picture overlays on `geoMap` scenes.

## Requirements

### Requirement: High-resolution offline coastlines for close-up maps
The map explainer SHALL support `detail: "high"` on `geoMap` (default `"standard"`), loading offline 10m Natural Earth country borders from `world-atlas/countries-10m.json` instead of 50m borders for crisp close-up coastlines without any network call.

#### Scenario: High detail selects 10m offline borders
- **WHEN** a `geoMap` scene sets `detail: "high"`
- **THEN** the renderer SHALL project country borders from the bundled 10m dataset while keeping standard 50m borders when `detail` is omitted or `"standard"`

### Requirement: Curated offline physical geography layers
The map explainer SHALL support optional boolean flags `showOceans` and `showRivers` on `geoMap`, rendering curated offline ocean/sea labels in italic cartographic typography and major world river polylines projected through the active map projection.

#### Scenario: Enabling showOceans and showRivers draws physical labels and rivers
- **WHEN** a `geoMap` scene sets `showOceans: true` and `showRivers: true`
- **THEN** the renderer SHALL draw projected river paths for visible major rivers and italic ocean/sea labels that stay inside viewport safe margins without overlapping pins

### Requirement: Editorial cartographic widgets
The map explainer SHALL support an optional `widgets` object on `geoMap` (`legend`, `scaleBar`, `yearTicker`), an optional `showDistance` flag on routes, and an optional `flag` code on pins, all rendered deterministically from the frame number and current map projection inside safe zones.

#### Scenario: Legend auto-populates from factions and territories
- **WHEN** a `geoMap` scene sets `widgets: { legend: true }` and defines labeled `factions` or `territories`
- **THEN** the renderer SHALL draw a compact legend card listing each labeled faction and territory with its matching swatch color

#### Scenario: Scale bar computes real-world kilometers at current zoom and latitude
- **WHEN** a `geoMap` scene sets `widgets: { scaleBar: true }`
- **THEN** the renderer SHALL compute a rounded kilometer distance (e.g. `100 km`, `500 km`, `1,000 km`) matching the projected pixel width at the camera's latitude and zoom

#### Scenario: Year ticker interpolates cleanly over scene progress
- **WHEN** a `geoMap` scene sets `widgets: { yearTicker: { from: 1939, to: 1945 } }`
- **THEN** the renderer SHALL display `1939` at scene start, smoothly step through intermediate years, and display `1945` by scene end

#### Scenario: Route showDistance formats great-circle kilometers automatically
- **WHEN** a route sets `showDistance: true` without an explicit `label`
- **THEN** the renderer SHALL compute the total great-circle distance along its waypoints and display a formatted kilometer label (e.g. `"570 km"`) on the route pill

#### Scenario: Pin flag renders a mini flag badge
- **WHEN** a pin sets `flag: "PH"` (or another supported ISO-2 country code)
- **THEN** the renderer SHALL draw a crisp mini SVG flag icon beside the pin's label text

### Requirement: Host picture-in-picture overlay on geoMap scenes
The video renderer SHALL support an optional `hostOverlay` config on `geoMap` (`{ corner: "bottom-left" | "bottom-right", size?: "sm" | "md" }`), mounting the scene's `CharacterCast` inside a framed picture-in-picture badge over the map with full lip-sync and head-accent animation, positioned clear of bottom captions.

#### Scenario: Host overlay renders character cast over the map
- **WHEN** a `geoMap` scene includes at least one character in `scene.characters` and sets `geoMap.hostOverlay: { corner: "bottom-left", size: "sm" }`
- **THEN** the composition SHALL render the `GeoMap` background and overlay the framed `CharacterCast` in the bottom-left safe area above the caption region

#### Scenario: Omitting hostOverlay leaves geoMap scenes without a character overlay
- **WHEN** a `geoMap` scene omits `geoMap.hostOverlay`
- **THEN** the composition SHALL render only the `GeoMap` without mounting `CharacterCast`
