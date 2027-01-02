# character-facial-animation Specification

## Purpose

Defines phonetic Rhubarb viseme mouth shapes, emotion-preserving talking mouths, smooth eyelid blink easing, curved expressive eyebrows, and pupil/jaw articulation for readable 2D character facial acting.

## Requirements

### Requirement: Distinct phonetic Rhubarb viseme mouth shapes
2D character lip-sync MUST render visually distinct mouth shapes across Rhubarb phonetic codes (`A`–`H`, `X`), including rounded vowels, upper-teeth-on-lower-lip consonants, raised tongue shapes, and open jaw shapes with visible teeth and tongue.

#### Scenario: Rounded vowel visemes differ from wide open and dental visemes
- **WHEN** a speaking character transitions between Rhubarb visemes `D` (wide open), `E`/`F` (rounded `O`/`U`), `G` (dental `F`/`V`), and `H` (raised tongue `L`)
- **THEN** each viseme renders its corresponding distinct mouth silhouette rather than a single uniform oval

### Requirement: Emotion-preserving talking mouths
When a character speaks while expressing an emotion (`happy`, `smug`, `angry`, `sad`, `disgusted`, `scared`), the mouth MUST preserve the emotional corner curve or grit/frown framing while opening and closing with syllables.

#### Scenario: Sad or angry character keeps emotional mouth corners while speaking
- **WHEN** a character with `angry`, `sad`, or `happy` expression is actively talking
- **THEN** the mouth corners retain their downturned or upturned emotional shape across open and closed speech frames

### Requirement: Smooth eyelid blink easing
Eye blinks MUST animate along a continuous `0..1` eyelid-close curve over multiple frames (fast close, gentle open) rather than snapping between open and shut in a single step.

#### Scenario: Blink transitions smoothly across frames
- **WHEN** a 2D character triggers a scheduled or double blink
- **THEN** the upper eyelid descends smoothly to cover the eye and opens back up over 3–5 frames without snapping sclera height directly to a slit

### Requirement: Curved expressive eyebrows and jaw-drop articulation
Eyebrows MUST render as curved contours capable of arching, furrowing, and angling per expression, and wide-open mouth states MUST subtly lower the chin/jaw contour.

#### Scenario: High-intensity expressions show curved brows and jaw movement
- **WHEN** a character displays `worried`, `angry`, `shocked`, or `shouting` expressions
- **THEN** the eyebrows curve smoothly to match the expression preset and wide open mouths subtly lower the chin line

### Requirement: Scriptable close-up eye-glance micro-acting
`CharacterSpecSchema` and the 2D-in-3D character renderer SHALL support an optional `eyeGlance` cue (`direction` or world/screen offset, `atWord` or `atPct`, and `durationSec`) that shifts pupils/eyes smoothly toward a target prop or speaker and returns cleanly without altering head position, computed deterministically from the frame number.

#### Scenario: Character glances sideways toward a prop before reacting
- **WHEN** a character defines `eyeGlance: { direction: "right", atPct: 0.3, durationSec: 0.8 }`
- **THEN** the character's eyes offset smoothly toward the right within safe sclera/mask bounds over the glance window and settle back, while keeping head/body registration at zero drift

#### Scenario: Crisp close-up eyelid blink cadence
- **WHEN** a character is framed in `CU` or `ECU` and is not in `eyes_closed` or `dead` expression
- **THEN** deterministic blinks follow the style bible's blink interval with a fast-close, gentle-open curve (~140ms default feel) without colliding with eyebrows
