# Spec Delta

## ADDED Requirements

### Requirement: Scriptable close-up eye-glance micro-acting
`CharacterSpecSchema` and the 2D-in-3D character renderer SHALL support an optional `eyeGlance` cue (`direction` or world/screen offset, `atWord` or `atPct`, and `durationSec`) that shifts pupils/eyes smoothly toward a target prop or speaker and returns cleanly without altering head position, computed deterministically from the frame number.

#### Scenario: Character glances sideways toward a prop before reacting
- **WHEN** a character defines `eyeGlance: { direction: "right", atPct: 0.3, durationSec: 0.8 }`
- **THEN** the character's eyes offset smoothly toward the right within safe sclera/mask bounds over the glance window and settle back, while keeping head/body registration at zero drift

#### Scenario: Crisp close-up eyelid blink cadence
- **WHEN** a character is framed in `CU` or `ECU` and is not in `eyes_closed` or `dead` expression
- **THEN** deterministic blinks follow the style bible's blink interval with a fast-close, gentle-open curve (~140ms default feel) without colliding with eyebrows
