# three-realistic-lighting Specification

## Purpose

Defines realistic, mood-aware 3D lighting, adaptive shadow framing, physical surface light response, and opt-in crevice ambient occlusion for Three.js scenes while preserving offline CPU-friendly rendering and legacy toon-mode compatibility.

## Requirements

### Requirement: Mood- and enclosure-aware image-based lighting
In PBR shading mode, the 3D renderer SHALL generate an offline, deterministic environment reflection map that reflects the active lighting mood's sky gradient, key light direction/tint, ground bounce color, and enclosure type (outdoor vs. indoor room), rather than sharing one neutral studio reflection map across all moods.

#### Scenario: Outdoor golden-hour reflection differs from night
- **WHEN** a 3D scene renders in PBR mode with outdoor `golden` lighting versus `night` lighting
- **THEN** reflective 3D surfaces receive warm golden-sky and sun-tinted environment reflections in `golden` mode and cool deep-blue/moonlit reflections in `night` mode, with zero network requests

#### Scenario: Indoor room environment light reflects enclosure cues
- **WHEN** a 3D scene renders in PBR mode inside an indoor `room` enclosure
- **THEN** the environment reflection map uses indoor wall/ceiling bounce and window light cues rather than an open outdoor sky

#### Scenario: Mood transition blends environment lighting smoothly
- **WHEN** a 3D scene specifies both `lighting` and `lightingTo`
- **THEN** environment lighting intensity, exposure, and directional light colors interpolate deterministically from the frame number without flicker

### Requirement: Shot- and world-scaled soft shadows
The 3D renderer SHALL render soft key-light shadows whose shadow camera frustum scales to the active shot and world scope so close-up and indoor 3D objects receive crisp, grounded shadows without peter-panning.

#### Scenario: Close-up or showcase shot tightens shadow coverage
- **WHEN** the active camera shot is a close-up object showcase (`prop-ecu`, `macro-prop-orbit`, `object-dive`, or focuses a set piece or dressing item)
- **THEN** the key shadow frustum tightens around the framed subject area to maximize shadow texel density

#### Scenario: Aerial shot expands shadow coverage
- **WHEN** a scene uses an aerial or high-altitude camera move
- **THEN** the key shadow frustum expands to cover the wider surrounding terrain and buildings without hard shadow cutoffs in view

#### Scenario: Grounded 3D furniture and props receive cast shadows
- **WHEN** a 3D prop, character, or set piece sits on or near a floor, tabletop, or piece of furniture
- **THEN** the receiving surface displays the cast shadow cleanly without floating shadow detachment

### Requirement: Balanced PBR light contrast and luminous highlights
In PBR shading mode, the 3D renderer SHALL maintain directional key-to-fill contrast with warm/cool separation, add a subtle edge-separating kicker on close-up object showcases, and keep post-tonemap color grading light enough that specular highlights and practical lights remain luminous.

#### Scenario: Night and noir moods preserve specular highlights
- **WHEN** a 3D scene renders in PBR mode with `night`, `dramatic`, or `noir` lighting
- **THEN** lit edges, metallic speculars, and practical light pools remain bright and distinct rather than being darkened flat by a heavy multiplicative screen overlay

#### Scenario: Legacy toon mode preserves original lighting balance
- **WHEN** a channel's `style_bible.yaml` sets `shading_mode: "toon"`
- **THEN** the renderer keeps the existing toon-calibrated lighting intensities and screen grade behavior

### Requirement: Physical material light-response accents
In PBR shading mode, the 3D renderer SHALL apply physically appropriate clearcoat specular layers to glazed or smooth reflective material kinds and soft sheen response to textile and organic-fiber material kinds, while keeping matte surfaces non-glossy and leaving toon mode unchanged.

#### Scenario: Glazed and polished materials exhibit clearcoat highlights
- **WHEN** a 3D object uses a glazed or smooth reflective material kind (`ceramic`, `glass`, `water`, `plastic`, or `metal`) in PBR mode
- **THEN** its surface renders with a calibrated clearcoat highlight response distinct from matte plaster or stone

#### Scenario: Fabric and fur materials exhibit soft grazing sheen
- **WHEN** a 3D object uses a soft textile or fiber material kind (`fabric`, `cloth`, or `fur`) in PBR mode
- **THEN** its surface renders with a subtle grazing-angle sheen without becoming glossy or metallic

### Requirement: Opt-in crevice ambient occlusion in style bible
The system SHALL expose optional `ambient_occlusion` (boolean, defaulting to `false`) and `ao_intensity` (number) settings under `render_flags` in `channels/<id>/style_bible.yaml`, enabling a CPU-safe screen-space ambient occlusion pass only when turned on. Scenes using the `engineering` enclosure SHALL have crevice shading regardless of that setting, controlled by the style bible's `engineering` settings.

#### Scenario: Default CPU render keeps screen-space AO disabled
- **WHEN** a channel's `style_bible.yaml` omits `ambient_occlusion` or sets it to `false` and the scene does not use the `engineering` enclosure
- **THEN** the 3D post-processing pipeline skips screen-space ambient occlusion so default CPU render speed is unaffected

#### Scenario: Enabling ambient occlusion darkens 3D object crevices
- **WHEN** a channel's `style_bible.yaml` sets `ambient_occlusion: true` in PBR mode
- **THEN** the 3D post-processing pipeline applies crevice darkening at the configured `ao_intensity` before final tone-mapped output

#### Scenario: Engineering scene in a channel with AO off
- **WHEN** a channel has `ambient_occlusion: false` and one scene uses the `engineering` enclosure
- **THEN** only that scene has crevice shading
