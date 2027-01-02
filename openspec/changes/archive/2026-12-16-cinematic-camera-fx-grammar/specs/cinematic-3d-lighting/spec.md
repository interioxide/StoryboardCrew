# Spec Delta

## ADDED Requirements

### Requirement: Scene-level radial lighting and mood wave
The `scene3d` schema and 3D lighting system SHALL support an optional `lightingWave` specification (`toMood`, `origin`, `atWord` or `atPct`, and `durationSec`) that propagates a target lighting mood and subtle radial glow boundary outward from a 3D world origin across the scene, computed deterministically from the frame number.

#### Scenario: Cold-to-warm room illumination wave triggered by a spoken word
- **WHEN** a 3D scene starts in mood `"night"` and defines `lightingWave: { toMood: "candlelit", origin: [0, 1.2, 0], atWord: 4, durationSec: 1.2 }`
- **THEN** `plan.ts` resolves `atWord` into an exact start frame, lighting mood values interpolate smoothly from `"night"` to `"candlelit"` over `1.2` seconds via `blendLightMood`, and a radial illumination ring expands outward from `[0, 1.2, 0]` without opaque-sprite fringe artifacts

#### Scenario: Unchanged lighting when lightingWave is omitted
- **WHEN** a 3D scene does not specify `lightingWave`
- **THEN** scene lighting renders identically to existing single-mood or shot-blended behavior
