# geo-map-camera-and-projection Specification

## Purpose

Defines 3D orthographic globe rendering, 2.5D tilted Mercator flyover camera motion, and seamless camera continuity across consecutive `geoMap` scenes.

## Requirements

### Requirement: 3D orthographic globe projection mode
The map explainer SHALL support `projection: "globe"` on `geoMap`, rendering Earth as a shaded 3D orthographic sphere with atmosphere rim, front-hemisphere clipping, and smooth great-circle rotation from `from` to `to`, while keeping `"mercator"` as the default.

#### Scenario: Globe mode clips back-hemisphere geometry and pins
- **WHEN** a `geoMap` scene sets `projection: "globe"` centered on Europe (`lat: 48, lon: 10`) with a pin in Australia (`lat: -33.8, lon: 151.2`)
- **THEN** the globe SHALL render the shaded Earth sphere with European landmasses visible and SHALL hide the back-hemisphere Australian pin rather than projecting it onto the front

#### Scenario: Omitting projection preserves flat Mercator rendering
- **WHEN** a `geoMap` scene omits `projection`
- **THEN** the renderer SHALL use the existing flat Mercator projection without visual changes

### Requirement: 2.5D tilted perspective flyover on Mercator maps
The map explainer SHALL support optional `pitch` (`0..45` degrees) and `bearing` (`-45..45` degrees) on `geoMap.from` and `geoMap.to`, smoothly interpolating both angles alongside geographic position and zoom on Mercator maps without exposing blank canvas corners.

#### Scenario: Camera smoothly tilts from flat overview into angled flyover
- **WHEN** a Mercator `geoMap` sets `from: { lat: 20, lon: 0, zoom: 1.5, pitch: 0, bearing: 0 }` and `to: { lat: 41.9, lon: 12.5, zoom: 5, pitch: 30, bearing: -12 }`
- **THEN** the camera evaluator SHALL interpolate `pitch` and `bearing` smoothly over the fly-in curve and apply a 2.5D perspective transform to the map stage while keeping the viewport filled

#### Scenario: Out-of-range pitch or bearing fails schema validation
- **WHEN** a `geoMap` sets `pitch: 65` or `bearing: 90`
- **THEN** schema validation SHALL reject the script

### Requirement: Seamless continuesShot across consecutive geoMap scenes
The script validator and renderer SHALL allow `continuesShot: true` on a `geoMap` scene immediately following another `geoMap` scene with matching `projection` and `theme`, starting the second scene's camera from the exact final camera state of the first scene with no cut or transition.

#### Scenario: Two consecutive geoMap scenes join into one unbroken camera move
- **WHEN** scene `s2` sets `continuesShot: true` with a `geoMap` matching `s1`'s `projection` and `theme`
- **THEN** validation SHALL pass without error and `s2`'s camera SHALL start at `s1`'s resolved end `(lon, lat, zoom, pitch, bearing)` and fly smoothly to `s2.geoMap.to`

#### Scenario: Mismatched projection or theme on continuesShot fails validation
- **WHEN** scene `s2` sets `continuesShot: true` with `projection: "globe"` following a `geoMap` scene with `projection: "mercator"`
- **THEN** validation SHALL report a `continuesShot` mismatch error

### Requirement: Smooth route-following camera animation for distant pins
`geoMap` SHALL support optional `followRoute` (`"auto" | boolean`, defaulting to `"auto"`). When `followRoute` is `true`, or when `"auto"` detects a route whose waypoints or pins span too far to frame cleanly at once (such as a spherical arc exceeding `60°` on a globe or crossing beyond comfortable single-view framing), the camera evaluator SHALL smoothly track along the primary route's great-circle path synchronized with the animated tracking line.

#### Scenario: Multi-hemisphere globe route rotates smoothly through every waypoint
- **WHEN** a `projection: "globe"` `geoMap` scene defines a multi-waypoint route wrapping across hemispheres (for example from Southeast Asia via Europe back to Asia) with `followRoute` omitted (`"auto"`) or `true`
- **THEN** the camera rotates smoothly along the route's cumulative great-circle arc synchronized with the tracking-line head, bringing each intermediate region and pin into the front hemisphere without jumping directly from start to finish

#### Scenario: Sharp waypoint bends glide smoothly without jerky camera snaps
- **WHEN** a route-following camera passes through a sharp directional bend between consecutive waypoints
- **THEN** the camera center `(lon, lat)` follows a corner-smoothed spherical trajectory with continuous angular velocity and gentle zoom breathing rather than snapping abruptly at the vertex

#### Scenario: Short local routes and explicit opt-out preserve direct from-to camera motion
- **WHEN** a `geoMap` scene has no route, has a short local route fitting cleanly in one view under `followRoute: "auto"`, or sets `followRoute: false`
- **THEN** the camera evaluator uses standard direct `from` to `to` great-circle interpolation with no behavioral change
