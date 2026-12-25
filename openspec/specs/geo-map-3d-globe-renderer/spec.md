# geo-map-3d-globe-renderer Specification

## Purpose

Provides an opt-in WebGL renderer for `geoMap` scenes that draws the world as a lit 3D paper-relief globe with depth-banded seas, a zoom-adaptive graticule, a globe-to-region camera dive and the existing map overlays on its surface, fully offline and deterministic.

## Requirements

### Requirement: Renderer selection on geoMap
`geoMap` SHALL accept an optional `renderer` of `"svg"` or `"globe3d"`, defaulting to `"svg"`. Omitting it SHALL render exactly as before this change.

#### Scenario: Omitted renderer keeps the SVG map
- **WHEN** a `geoMap` scene omits `renderer`
- **THEN** the scene SHALL render with the existing SVG map, unchanged

#### Scenario: globe3d renders the WebGL globe
- **WHEN** a `geoMap` scene sets `renderer: "globe3d"`
- **THEN** the scene SHALL render as a 3D globe in WebGL instead of the SVG map

#### Scenario: Unknown renderer fails validation
- **WHEN** a `geoMap` sets `renderer: "mapbox"`
- **THEN** schema validation SHALL reject the script

### Requirement: Renderer compatibility rules
Validation SHALL report an error when `renderer: "globe3d"` is combined with `projection: "mercator"`, and when a `continuesShot` `geoMap` scene uses a different `renderer` from the scene before it. A `globe3d` scene with no `projection` SHALL be treated as a globe.

#### Scenario: globe3d with mercator is rejected
- **WHEN** a `geoMap` sets `renderer: "globe3d"` and `projection: "mercator"`
- **THEN** `npm run validate` SHALL report an error naming the conflicting fields

#### Scenario: continuesShot across renderers is rejected
- **WHEN** scene `s2` sets `continuesShot: true` with `renderer: "globe3d"` after an `s1` `geoMap` that uses the SVG renderer
- **THEN** validation SHALL report a `continuesShot` mismatch error

### Requirement: Paper-relief globe surface
The globe3d renderer SHALL draw land from the bundled offline Natural Earth data as raised relief on a sphere, lit from the side, with an engraved paper texture, inked country borders and pale coastlines. The same input SHALL produce identical pixels on every render.

#### Scenario: Land reads as raised relief
- **WHEN** a globe3d scene frames Europe at globe zoom
- **THEN** the land SHALL show side-lit shading and visible coastlines and borders against the sea

#### Scenario: Deterministic texture and relief
- **WHEN** the same scene frame renders twice
- **THEN** both renders SHALL produce identical output, with no random or time-based variation

### Requirement: Depth-banded sea
The globe3d renderer SHALL draw the sea as bands that step from a light shelf colour at the coastline into a deep sea colour further offshore, including around islands.

#### Scenario: Shelf bands follow the coast
- **WHEN** a globe3d scene frames the Persian Gulf at regional zoom
- **THEN** the water next to every coastline and island SHALL be lighter than open water and SHALL deepen in visible steps away from the shore

### Requirement: Zoom-adaptive graticule
The globe3d renderer SHALL draw latitude/longitude lines that switch to finer steps as the camera zooms in, stay hairline-thin at every zoom and sit below the overlays.

#### Scenario: Graticule refines with zoom
- **WHEN** the camera dives from globe zoom to regional zoom in one scene
- **THEN** the spacing between graticule lines SHALL shrink in steps and each line SHALL stay about one pixel wide

### Requirement: Globe-to-region camera dive
The globe3d camera SHALL follow the scene's `from` → `to` motion, `followRoute` and `continuesShot`. It SHALL change distance on a log scale so the dive feels even and end at the requested `pitch` and `bearing`, centred on the target.

#### Scenario: Dive lands on the target
- **WHEN** a globe3d scene sets `from: { lat: 20, lon: 40, zoom: 1 }` and `to: { lat: 26.6, lon: 56.4, zoom: 8, pitch: 35, bearing: -10 }`
- **THEN** the final frame SHALL be centred on (26.6, 56.4), tilted 35° and banked -10°, and the zoom SHALL change smoothly with no sudden jumps in apparent scale

#### Scenario: continuesShot joins two globe3d scenes
- **WHEN** two consecutive globe3d scenes are joined with `continuesShot: true`
- **THEN** the second scene's first frame SHALL match the first scene's last camera pose

### Requirement: Map overlays on the 3D surface
The globe3d renderer SHALL draw `highlightCountries`, `factions`, `territories`, `zones`, route lines and `pins` on the globe surface with the same `atWord` reveal timing as the SVG renderer. Anything on the far side of the globe SHALL be hidden.

#### Scenario: Factions and route reveal on word timing
- **WHEN** a globe3d scene has a faction and a route, each with an `atWord`
- **THEN** each SHALL appear on the globe when its word is spoken, and the route line SHALL draw progressively along the surface

#### Scenario: Back-side pin is hidden
- **WHEN** a globe3d scene centred on Europe has a pin in Australia
- **THEN** the Australian pin and its label SHALL NOT be drawn

### Requirement: Screen-projected labels
Pin labels and country labels in globe3d SHALL be placed on screen at the projected position of their anchor point, keep the existing label styling and collision avoidance, and stay inside the channel's caption-safe zone.

#### Scenario: Label tracks its pin during the dive
- **WHEN** the camera dives while a pin is visible
- **THEN** the pin's label SHALL stay attached to the pin on screen on every frame and SHALL NOT overlap other labels

### Requirement: Paper-atlas map theme
`geoMap.theme` SHALL accept `"paper-atlas"`: ochre paper land, slate sea, gold / cyan / vermilion accents and cream labels. It SHALL work with both renderers, and globe3d SHALL also accept the existing themes.

#### Scenario: Paper-atlas theme on globe3d
- **WHEN** a globe3d scene sets `theme: "paper-atlas"`
- **THEN** the land SHALL render in the theme's paper colour and the sea in its slate colours

#### Scenario: Existing theme on globe3d
- **WHEN** a globe3d scene sets `theme: "satellite-dark"`
- **THEN** the globe SHALL use the `satellite-dark` land, sea and accent colours

### Requirement: Offline CPU-safe rendering
The globe3d renderer SHALL make no network requests while rendering, need no GPU-only features beyond Chromium's ANGLE WebGL, and render each frame using only that frame's inputs.

#### Scenario: Render without network
- **WHEN** a video with a globe3d scene renders with network access disabled
- **THEN** the render SHALL finish and the globe SHALL look the same as when network access is available
