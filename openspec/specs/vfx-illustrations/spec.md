# vfx-illustrations Specification

## Purpose

Defines sculpted, shaded illustrated 3D visual effects for smoke, water drops and splashes, explosions, fire, sparks, and particles so effects match the studio's bold-ink toon-shaded illustration quality.

## Requirements

### Requirement: Billowing multi-lobe smoke illustrations
Smoke and smoke-trail VFX MUST render as multi-lobed, toon-shaded billowing puff clusters with darker inner-core depth and smooth expansion/dissipation easing rather than flat unshaded single spheres.

#### Scenario: Rising smoke renders shaded multi-lobe clouds
- **WHEN** a scene renders a `smoke` or `smoke-trails` VFX element
- **THEN** each rising puff comprises layered overlapping cloud lobes with subtle toon shading and smooth birth-to-fade opacity easing

### Requirement: Sculpted teardrop water drops and splash crowns
Water splash and droplet VFX MUST render sculpted teardrop droplet geometry oriented along each drop's parabolic arc with specular highlights, paired with a splash crown and concentric surface ripples.

#### Scenario: Splash renders glossy teardrop droplets and twin ripples
- **WHEN** a scene renders a `splash` VFX element
- **THEN** arcing droplets use sculpted tapered teardrop geometry tilted along their trajectory with bright highlight glints above twin concentric expanding water rings

### Requirement: Multi-stage illustrated explosions and organic fire
Explosion and fire VFX MUST render layered thermal stages—hot core flash, shockwave ring, billowing fiery lobes, outer smoke puffs, and velocity-aligned embers for explosions, and curved teardrop flame tongues for fire—rather than flat primitive cones or single dodecahedrons.

#### Scenario: Explosion layers flash, fire lobes, shockwave, smoke, and streaks
- **WHEN** a scene renders an `explosion` VFX element
- **THEN** it renders an expanding hot core flash, radial shockwave ring, multi-lobed fiery cloud, trailing ash smoke puffs, and elongated flying spark streaks

#### Scenario: Fire renders sculpted curved flame tongues
- **WHEN** a scene renders a `fire` VFX element
- **THEN** it renders layered curved teardrop flame tongues with an inner bright core, mid-amber body, outer orange-red tongues, and rising embers

### Requirement: Refined sparks and particles
Sparks and generic particle bursts MUST use crisp velocity-aligned tapered streaks or sculpted particle shapes (including glossy droplet/glint silhouettes) with smooth birth and fade scaling rather than plain unstyled cubes or low-poly dots.

#### Scenario: Sparks render tapered directional streaks
- **WHEN** a scene renders a `sparks` VFX element
- **THEN** each spark renders as a tapered directional streak aligned to its velocity vector with bright core glow and smooth fade-out

### Requirement: Battlefield ground dust-cloud and ember-haze VFX
`VFX_3D_KINDS` SHALL include `"dust-cloud"` and `"ember-haze"`, rendered deterministically in `Vfx3D.tsx` using CPU-friendly procedural Three.js geometry with zero render-time network calls.

#### Scenario: Cavalry dust-cloud renders billowing low-lying ground plumes
- **WHEN** a scene places a `{ kind: "dust-cloud", pos: [0, 0, 0] }` VFX entry
- **THEN** `Vfx3D` renders multi-lobe low-lying translucent earth/dust puffs that rise, expand, and drift smoothly over the effect duration

#### Scenario: Battlefield ember-haze renders drifting cinders and warm war smoke
- **WHEN** a scene places a `{ kind: "ember-haze", pos: [0, 0, -2] }` VFX entry
- **THEN** `Vfx3D` renders rising warm-glowing ember streaks paired with soft drifting atmospheric haze puffs across the scene duration
