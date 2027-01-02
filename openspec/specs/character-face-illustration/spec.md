# character-face-illustration Specification

## Purpose

Defines realistic, expressive 2D facial anatomy and hair shading across front, three-quarter, side, and back views, covering eyes/eyelids, tapered eyebrows, sculpted noses and ears, natural lips/mouths, and hairline cast shadows.

## Requirements

### Requirement: Anatomical eyes, iris rings, and eyelid folds
2D character eyes MUST render sculpted per-`eyeShape` (`round`, `almond`, `hooded`, `wide`) sclera contours, a subtle iris ring with a lower-iris highlight crescent around the dark pupil, dual specular catchlights, a soft top-of-sclera shadow, a tapered curved upper-lash arc, and an anatomical upper-eyelid fold crease with curved blink lines.

#### Scenario: Close-up eye shows iris ring, lid shadow, and lid crease
- **WHEN** a 2D character renders with open eyes in `front`, `three-quarter`, or `side` view with any configured `eyeShape`
- **THEN** each visible eye displays its sculpted sclera contour, iris ring with lower highlight crescent, specular catchlights, a soft upper-lid shadow across the top of the sclera, a tapered curved upper-lash line, and a curved upper-eyelid crease that moves smoothly during curved blinks

### Requirement: Tapered expressive eyebrows with speech lift
Eyebrows MUST render as anatomically tapered contours (fuller inner head tapering to a fine outer tail) that arch or furrow per expression and lift subtly on speech emphasis pulses.

#### Scenario: Tapered brow adapts to expression and speech emphasis
- **WHEN** a character speaks with emphasis or shifts between `curious`, `angry`, `worried`, and `happy` expressions
- **THEN** the tapered brow contour deforms smoothly in arch/furrow curvature and lifts slightly on vocal emphasis beats

### Requirement: Sculpted front, three-quarter, and side noses and ears
Front-view noses MUST render a clean sculpted bridge shadow wedge, tip arc, and subtle nostril hints (supporting optional `noseShape`: `straight`, `button`, `aquiline`, `broad`), three-quarter noses MUST scale and project continuously from relative yaw angle with a nostril accent, and ears MUST render contoured helix, concha shadow, and earlobe silhouettes.

#### Scenario: Nose and ears read anatomically across views
- **WHEN** a 2D character renders across `front` (`0°`), slight three-quarter (`22.5°`), classic three-quarter (`45°`), steep three-quarter (`67.5°`), and `side` (`90°`) views with or without an explicit `noseShape`
- **THEN** the front nose renders with a sculpted bridge shadow wedge, tip arc, and subtle nostril hints (defaulting to `straight`), intermediate three-quarter angles project nose protrusion continuously with relative yaw, and visible ears show contoured helix and concha detail rather than plain ovals

### Requirement: Natural lip contours and layered hair shading
Mouths MUST include subtle natural upper-lip and lower-lip chin shadow cues even without custom lipstick styling, and hair styles MUST cast a soft hairline shadow onto the forehead/temples with cohesive strand-sheen highlights across all views.

#### Scenario: Unstyled mouth and hair show natural depth
- **WHEN** a character renders with default unstyled lips and any non-bald hair style
- **THEN** the mouth displays subtle lower-lip chin shading alongside phonetic viseme shapes, and the hair casts a soft hairline shadow along the forehead/temples with curved sheen highlights

### Requirement: Mood-driven facial cel-shading
2D character heads MUST render subtle directional facial form shading—a soft cheek/temple core shadow opposite the rim light direction and an under-chin cast shadow onto the neck—that respects the scene's lighting mood and character skin tone.

#### Scenario: Face displays cheek core shadow and chin shadow
- **WHEN** a 2D character renders in a lit 3D scene
- **THEN** the shaded side of the face opposite the rim light displays a soft contoured cheek/temple shadow and the chin casts a subtle shadow onto the upper neck

### Requirement: Organic contoured open visemes, tapered closed mouths, and 3/4 foreshortening
Open speaking and shouting mouths MUST render contoured organic upper-arch and jaw-drop cavity silhouettes with fitted teeth and tongue rather than plain rounded rectangles; closed smile/frown strokes MUST taper cleanly at the mouth corners with a subtle lower-lip shadow crescent; and three-quarter mouths MUST foreshorten asymmetrically with relative yaw.

#### Scenario: Speaking character in close-up renders organic visemes and tapered closed expressions
- **WHEN** a character speaks through open visemes and settles into a closed smile or neutral mouth in front or three-quarter view
- **THEN** open mouths render contoured cavity, teeth, and tongue shapes without boxy rectangle corners, closed mouths taper smoothly to the corners above a subtle lower-lip shadow, and three-quarter mouths foreshorten on the far side proportionally to yaw
