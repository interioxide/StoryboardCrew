# character-face-and-hair Specification

## Purpose

Defines contoured anatomical face shapes and organic, layered hair shapes for 2D articulated characters across front, three-quarter, side, and back views while preserving alignment for eyes, brows, mouths, facial hair, glasses, and headwear.

## Requirements

### Requirement: Realistic contoured 2D character face shapes
2D characters MUST render contoured anatomical head silhouettes (rounded cranium, subtle temple and cheekbone taper, natural jawline, and rounded chin) across front, three-quarter, and side views rather than a uniform pill rectangle.

#### Scenario: Front-facing head renders anatomical jaw and cheek contour
- **WHEN** a 2D character renders in `front` view
- **THEN** the head outline forms a smooth anatomical oval with subtle cheek-to-jaw taper and chin contour, and ears sit naturally aligned with the eye-to-nose band

#### Scenario: Three-quarter and side head outlines keep facial features aligned
- **WHEN** a 2D character renders in `three-quarter` or `side` view
- **THEN** the contoured profile outline (forehead, brow, nose bridge, lips, chin, and jaw) aligns cleanly with eyes, eyebrows, mouth, glasses, beards, and headwear without floating or clipping outside the head

### Requirement: Organic layered 2D character hair shapes
2D character hair styles MUST render with organic Bézier-contoured crowns, natural hairlines, tapered temples/sideburns, and subtle strand or parting details rather than blocky rectangular caps, across all four facing views.

#### Scenario: Front hair hugs the contoured head with natural crown and hairline
- **WHEN** a 2D character renders with any configured hair style in `front` view
- **THEN** the hair silhouette follows the contoured cranium and temples with organic volume, tapered sideburns or fringe, and subtle layered strand/sheen detail instead of a flat rectangular block

#### Scenario: Turned and back views match the front hair style
- **WHEN** the same character turns to `three-quarter`, `side`, or `back` view
- **THEN** the hair keeps consistent silhouette volume, hairline clearance off the face, and full rear skull coverage in `back` view
