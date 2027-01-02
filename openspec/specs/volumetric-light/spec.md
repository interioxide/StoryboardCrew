# volumetric-light Specification

## Purpose

Makes light visible in the air as beams with depth, from windows, lamps and a low sun.

## Requirements

### Requirement: Beams from real openings and lamps
With the cinematic finish, sunlight through windows and doors, and light from lamps, streetlights and torches in dark or misty scenes, SHALL show as beams. Each SHALL start at its source, follow the direction of the scene's light and take its colour.

#### Scenario: Realistic room in the morning
- **WHEN** a realistic room with windows renders in golden light
- **THEN** a beam falls from each sunlit window onto the lit patch on the floor

#### Scenario: Overcast day
- **WHEN** the light is overcast or clinical
- **THEN** windows show no sunbeams

### Requirement: Beams have depth
A beam SHALL look like a volume from every angle: thicker where more of it is looked through, fading along its length, with faint drifting dust, and with no visible sheet or hard line where it meets an object.

#### Scenario: Camera orbits a beam
- **WHEN** the camera moves round a window beam
- **THEN** the beam never turns into a flat sheet or disappears

#### Scenario: Person in a beam
- **WHEN** a person stands halfway into a beam
- **THEN** the part of the beam in front covers them faintly and the part behind is hidden by them

### Requirement: Rays from a low sun
Outdoors, when a low sun or misty light is in or near the picture, soft rays SHALL spread from it past the things that block it.

#### Scenario: Sunset behind trees
- **WHEN** the sun is low behind trees in view
- **THEN** soft rays pass between the trees, and they are gone when the sun is far out of the picture

### Requirement: Beams stay subtle
Beam strength SHALL be set in the channel's style bible with a subtle default, and beams SHALL NOT wash out faces, signs or documents.

#### Scenario: Document in a sunbeam
- **WHEN** a document is read in a sunlit room
- **THEN** its text stays as readable as without the beam
