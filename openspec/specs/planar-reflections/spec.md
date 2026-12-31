# planar-reflections Specification

## Purpose

Shows true mirror images of a scene in its water, wet ground and polished floors.

## Requirements

### Requirement: Surfaces that mirror the scene
With the cinematic finish, calm water, ground made wet by rain, and polished floors SHALL mirror the people, objects and light sources above them, upside down and joined to them where they touch.

#### Scenario: Person beside a lake
- **WHEN** a person stands at the edge of calm water
- **THEN** their reflection appears below them and moves with them

#### Scenario: Night street in rain
- **WHEN** a lit street scene has rain
- **THEN** the lamps and signs stretch as soft reflections on the wet road

#### Scenario: Dry matte ground
- **WHEN** the ground is dry earth, grass or sand
- **THEN** it shows no mirror image

### Requirement: Reflections behave like the surface
A reflection SHALL be broken up by waves and relief, softer on rougher surfaces, stronger at low viewing angles and weaker from above. Where there is nothing to mirror, the surface SHALL show the sky or room as before.

#### Scenario: Wind picks up
- **WHEN** water becomes rough
- **THEN** its mirror images break up and fade, without a hard edge

#### Scenario: Large wave
- **WHEN** a tall wave rises from a living world's sea
- **THEN** its face shows water and sky, with no flat mirror image stuck to it

### Requirement: Only true reflections
A reflection SHALL NOT show anything below the surface, hidden from the scene, or outside the story. Under water, and on the cut face of a slice, there SHALL be no mirror image.

#### Scenario: Post standing in a river
- **WHEN** a post stands partly under water
- **THEN** only the part above the water is mirrored

### Requirement: Reflections cost only when seen
A frame with no mirroring surface in view SHALL NOT spend time drawing reflections. A frame with several SHALL mirror the one that fills most of the picture, and the others SHALL keep their sky or room reflection.

#### Scenario: Dry daytime scene
- **WHEN** no water, wet ground or polished floor is in view
- **THEN** no reflection is drawn
