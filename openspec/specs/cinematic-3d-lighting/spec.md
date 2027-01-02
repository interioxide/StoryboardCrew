# cinematic-3d-lighting Specification

## Purpose

Provides motivated camera-relative rim lighting, an expanded set of lighting moods, zero-cost baked vertex ambient occlusion, shape-matched contact shadows, and reusable volumetric light shafts to ground 3D objects and characters in every shot.

## Requirements

### Requirement: Camera-relative rim lighting
When `render_flags.camera_relative_rim` is enabled in `channels/<id>/style_bible.yaml`, the 3D scene rim light SHALL orient opposite the active camera's horizontal view direction so 3D silhouettes retain crisp edge separation across orbits, reverse angles, and cutaways.

#### Scenario: Camera orbits 180 degrees around a hero prop
- **WHEN** the active shot orbits from the front to the back of a 3D subject with `camera_relative_rim` enabled
- **THEN** the rim light tracks behind the subject relative to the camera rather than illuminating the subject's front face

### Requirement: Optional per-scene key light direction overrides
The `scene3d` schema SHALL accept optional `keyAzimuth` (degrees) and `keyElevation` (degrees) overrides that reposition the primary shadow-casting key light and its matching PMREM environment hotspot without changing the selected mood's color palette.

#### Scenario: Scene specifies a low side-lit key angle
- **WHEN** a `scene3d` block sets `keyAzimuth` and `keyElevation`
- **THEN** the directional key light, shadow projection, and procedural PMREM key card align to that direction deterministically

### Requirement: Expanded lighting moods
The 3D lighting system and `script.json` schema SHALL support five additional lighting moods (`overcast`, `candlelit`, `storm`, `clinical`, `sunset`) alongside the existing moods, each defining sky/fog colors, key/fill/rim intensities, PMREM IBL behavior, and smooth `blendLightMood` interpolation.

#### Scenario: Scene uses candlelit mood
- **WHEN** a `scene3d` block sets `lighting: "candlelit"`
- **THEN** the scene renders with warm low-angle key light, deep cool shadow fill, high contrast ratio, and a warm indoor PMREM reflection rig

#### Scenario: Scene transitions between existing and new moods
- **WHEN** a scene sets `lighting: "overcast"` and `lightingTo: "sunset"`
- **THEN** sky colors, fog, light intensities, and exposure interpolate smoothly across the scene duration without abrupt jumps

### Requirement: Zero-cost baked vertex AO and shape-matched contact shadows
Procedural room enclosures and architectural geometry SHALL include deterministic vertex-color ambient occlusion at floor/wall/ceiling seams, and `ContactShadow` SHALL support both `round` and `rect` footprints so rectangular furniture and props ground accurately without requiring screen-space GTAO.

#### Scenario: Indoor room renders with grounded wall seams on CPU
- **WHEN** an indoor room (`enclosure.type: "room"`) renders with `ambient_occlusion: false`
- **THEN** wall bases, corners, and ceiling edges display subtle darkened ambient occlusion via vertex colors with zero extra post-processing passes

#### Scenario: Rectangular furniture uses rectangular contact shadow
- **WHEN** a desk, cabinet, or crate renders with `contact_shadows: true`
- **THEN** its contact shadow decal uses a soft rounded-rectangle falloff matched to its width and depth rather than a circular blob

### Requirement: Modular volumetric light shafts
The 3D environment renderer SHALL provide a reusable, deterministic volumetric light-shaft module that renders subtle atmospheric sunbeams from indoor windows (`day`, `golden`, `sunset`) and light cones under outdoor practicals (`night`, `noir`, `candlelit`), scaled by `render_flags.practical_glow`.

#### Scenario: Sunlit indoor room displays window sunbeams
- **WHEN** an indoor room with windows renders in `"golden"` lighting with `practical_glow > 0`
- **THEN** soft translucent light shafts angle inward from the window panes without triggering bloom washout or per-frame randomness

### Requirement: Scene-level radial lighting and mood wave
The `scene3d` schema and 3D lighting system SHALL support an optional `lightingWave` specification (`toMood`, `origin`, `atWord` or `atPct`, and `durationSec`) that propagates a target lighting mood and subtle radial glow boundary outward from a 3D world origin across the scene, computed deterministically from the frame number.

#### Scenario: Cold-to-warm room illumination wave triggered by a spoken word
- **WHEN** a 3D scene starts in mood `"night"` and defines `lightingWave: { toMood: "candlelit", origin: [0, 1.2, 0], atWord: 4, durationSec: 1.2 }`
- **THEN** `plan.ts` resolves `atWord` into an exact start frame, lighting mood values interpolate smoothly from `"night"` to `"candlelit"` over `1.2` seconds via `blendLightMood`, and a radial illumination ring expands outward from `[0, 1.2, 0]` without opaque-sprite fringe artifacts

#### Scenario: Unchanged lighting when lightingWave is omitted
- **WHEN** a 3D scene does not specify `lightingWave`
- **THEN** scene lighting renders identically to existing single-mood or shot-blended behavior
