# Spec Delta

## ADDED Requirements

### Requirement: Battlefield ground dust-cloud and ember-haze VFX
`VFX_3D_KINDS` SHALL include `"dust-cloud"` and `"ember-haze"`, rendered deterministically in `Vfx3D.tsx` using CPU-friendly procedural Three.js geometry with zero render-time network calls.

#### Scenario: Cavalry dust-cloud renders billowing low-lying ground plumes
- **WHEN** a scene places a `{ kind: "dust-cloud", pos: [0, 0, 0] }` VFX entry
- **THEN** `Vfx3D` renders multi-lobe low-lying translucent earth/dust puffs that rise, expand, and drift smoothly over the effect duration

#### Scenario: Battlefield ember-haze renders drifting cinders and warm war smoke
- **WHEN** a scene places a `{ kind: "ember-haze", pos: [0, 0, -2] }` VFX entry
- **THEN** `Vfx3D` renders rising warm-glowing ember streaks paired with soft drifting atmospheric haze puffs across the scene duration
