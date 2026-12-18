# Spec Delta

## ADDED Requirements

### Requirement: Sculpted illustrated hand silhouettes with hierarchy of line weight
Procedural 2D cartoon hands SHALL render with a sculpted Bézier palm contour, tapered finger geometry, fine open interior finger-separation creases distinct from the bold outer silhouette halo, and subtle baked cel-shading in the palm hollow and under curled fingers.

#### Scenario: Open hand and fist render with sculpted palm and fine interior lines
- **WHEN** a character renders an `open`, `point`, `fist`, or `grip` hand in a close-up or medium shot
- **THEN** the outer hand silhouette carries a bold uniform ink outline matching the forearm while interior finger creases render as fine open strokes over a contoured palm with subtle shadow shading

### Requirement: Three-quarter hand facing view
Procedural hands SHALL support a dedicated `"three-quarter"` facing in addition to `"front"`, `"back"`, and `"side"`, selected automatically when the character or gesture angles between front and side views.

#### Scenario: Character in three-quarter view renders three-quarter gesturing hands
- **WHEN** a character stands or gestures in a front three-quarter view (`front-right`, `front-left`, `front-front-right`, or `front-front-left`)
- **THEN** unheld hands resolve smoothly to the `"three-quarter"` hand silhouette rather than snapping abruptly between flat front and flat side hands
