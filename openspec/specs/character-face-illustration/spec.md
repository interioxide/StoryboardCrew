# character-face-illustration Specification

## Purpose

Defines realistic, expressive 2D facial anatomy and hair shading across front, three-quarter, side, and back views, covering eyes/eyelids, tapered eyebrows, sculpted noses and ears, natural lips/mouths, and hairline cast shadows.

## Requirements

### Requirement: Anatomical eyes, iris rings, and eyelid folds
2D character eyes MUST render a subtle iris ring around the dark pupil, dual specular catchlights, a soft top-of-sclera shadow cast by the upper lid, and an anatomical upper-eyelid fold crease that tracks blink and expression states.

#### Scenario: Close-up eye shows iris ring, lid shadow, and lid crease
- **WHEN** a 2D character renders with open eyes in `front`, `three-quarter`, or `side` view
- **THEN** each visible eye displays an iris ring around the pupil, specular catchlights, a soft upper-lid shadow across the top of the sclera, and a curved upper-eyelid crease that moves smoothly during blinks

### Requirement: Tapered expressive eyebrows with speech lift
Eyebrows MUST render as anatomically tapered contours (fuller inner head tapering to a fine outer tail) that arch or furrow per expression and lift subtly on speech emphasis pulses.

#### Scenario: Tapered brow adapts to expression and speech emphasis
- **WHEN** a character speaks with emphasis or shifts between `curious`, `angry`, `worried`, and `happy` expressions
- **THEN** the tapered brow contour deforms smoothly in arch/furrow curvature and lifts slightly on vocal emphasis beats

### Requirement: Sculpted front, three-quarter, and side noses and ears
Front-view noses MUST render a sculpted bridge and subtle tip/nostril shadow instead of a flat pill, three-quarter noses MUST include a clean nostril accent, and ears across `front`, `three-quarter`, and `side` views MUST render contoured helix, concha shadow, and earlobe silhouettes.

#### Scenario: Nose and ears read anatomically across views
- **WHEN** a 2D character renders in `front`, `three-quarter`, or `side` view
- **THEN** the nose renders with a sculpted bridge and tip shadow (or refined profile edge) and visible ears show contoured helix and concha detail rather than plain ovals

### Requirement: Natural lip contours and layered hair shading
Mouths MUST include subtle natural upper-lip and lower-lip chin shadow cues even without custom lipstick styling, and hair styles MUST cast a soft hairline shadow onto the forehead/temples with cohesive strand-sheen highlights across all views.

#### Scenario: Unstyled mouth and hair show natural depth
- **WHEN** a character renders with default unstyled lips and any non-bald hair style
- **THEN** the mouth displays subtle lower-lip chin shading alongside phonetic viseme shapes, and the hair casts a soft hairline shadow along the forehead/temples with curved sheen highlights
