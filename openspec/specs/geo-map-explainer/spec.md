# geo-map-explainer Specification

## Purpose

Defines offline geographic map explainer capabilities for multi-color factions, custom territory polygons, multi-waypoint routes with moving travel markers, word-synced map beat timing, and automatic offline map sound effects.

## Requirements

### Requirement: Multi-color country factions with optional spread
The map explainer SHALL support an optional `factions` list on `geoMap`, where each faction specifies a list of countries, a color, an optional label, an optional `atWord` reveal trigger, and an optional `spread` mode (`simultaneous` or `sequential`) that animates countries lighting up in order.

#### Scenario: Two rival factions render in distinct colors
- **WHEN** a `geoMap` scene defines two `factions` with different colors and non-overlapping country lists
- **THEN** each faction's countries SHALL render with that faction's fill color and glow rather than the single theme highlight color

#### Scenario: Sequential spread reveals countries in order
- **WHEN** a faction sets `spread: "sequential"` with three countries
- **THEN** the countries SHALL reveal progressively in authored order from the faction's start frame rather than all at once

#### Scenario: Unknown country in a faction fails validation
- **WHEN** `npm run validate` checks a `geoMap` scene containing a faction country name that matches no Natural Earth country or alias
- **THEN** validation SHALL report an error naming the scene and unknown country

### Requirement: Custom territory polygons for historical or regional areas
The map explainer SHALL support an optional `territories` list on `geoMap`, where each territory defines a closed ring of geographic `[lon, lat]` coordinates, a fill color, an optional border color, an optional label, and an optional `atWord` reveal trigger.

#### Scenario: Custom polygon renders and clips cleanly on Mercator projection
- **WHEN** a `geoMap` scene defines a territory polygon with at least 3 geographic vertices
- **THEN** the renderer SHALL project the polygon through the active map projection, draw its animated fill and border, and place its label at the projected centroid when large enough to be legible

#### Scenario: Degenerate territory polygon fails validation
- **WHEN** `npm run validate` checks a territory with fewer than 3 vertices or out-of-range latitude/longitude coordinates
- **THEN** validation SHALL reject the script with a clear error

### Requirement: Multiple multi-waypoint routes with moving travel markers
The map explainer SHALL support an optional `routes` array on `geoMap` (up to 6 routes per scene), where each route defines 2 or more `[lon, lat]` waypoints, optional color, optional label, optional `atWord` start, and an optional `marker` icon (`arrow`, `ship`, `plane`, `army`, `train`, or `dot`) that moves along the route head while preserving backward compatibility with the singular `route` field.

#### Scenario: Multi-waypoint route follows intermediate stops without antimeridian artifacts
- **WHEN** a route specifies 3 or more waypoints including segments crossing the antimeridian
- **THEN** the renderer SHALL sample great-circle arcs between consecutive waypoints, split antimeridian jumps into separate subpaths, and draw the route progressively from start to end

#### Scenario: Custom marker tracks the animated route head
- **WHEN** a route specifies `marker: "ship"` or `marker: "plane"`
- **THEN** the renderer SHALL draw the corresponding SVG icon at the current route head oriented along the local path tangent

#### Scenario: Legacy singular route remains supported
- **WHEN** a `geoMap` scene uses only the existing singular `route` field
- **THEN** the renderer SHALL draw it identically to previous behavior

### Requirement: Word-synced map beat scheduling in the render plan
All `atWord` triggers on `geoMap` pins, zones, routes, factions, and territories SHALL be resolved to exact scene-local frame numbers during render plan generation, falling back to the existing percentage-based timeline when `atWord` is omitted.

#### Scenario: Pin or route with atWord starts on the spoken word
- **WHEN** a `geoMap` pin or route sets `atWord: 4` and word 4 begins at 1500 ms (frame 45 at 30 fps)
- **THEN** the render plan SHALL record frame 45 as that item's start frame and the renderer SHALL keep the item hidden before frame 45

#### Scenario: Omitting atWord preserves default camera-synced timing
- **WHEN** a `geoMap` scene omits `atWord` on all items
- **THEN** the render plan and renderer SHALL use the existing camera-landing timeline without changing visual output

### Requirement: Automatic offline map sound effects
The render planner SHALL schedule deterministic, offline-generated sound effects for `geoMap` camera fly-ins, pin drops, route draws, and zone reveals, unless the scene explicitly sets `geoMap.sfx: false`.

#### Scenario: Map scene emits synchronized SFX cues
- **WHEN** `buildPlan` plans a `geoMap` scene with `from`, at least one pin, a route, and a zone
- **THEN** the plan's `sfx` track SHALL include cues aligned to the fly-in start, each pin's pop frame, the route draw start frame, and the zone reveal frame using offline `lavfi` SFX recipes

#### Scenario: Disabling map SFX suppresses automatic cues
- **WHEN** a `geoMap` scene sets `sfx: false`
- **THEN** `buildPlan` SHALL NOT emit automatic map SFX cues for that scene
