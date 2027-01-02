# Spec Delta

## MODIFIED Requirements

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
