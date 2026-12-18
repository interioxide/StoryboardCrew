# Spec Delta

## ADDED Requirements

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
