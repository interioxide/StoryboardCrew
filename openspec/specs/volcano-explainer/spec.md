# volcano-explainer Specification

## Purpose

Explains how magma rises, why some volcanoes explode and others flow, and how they are built.

## Requirements

### Requirement: Volcano types
The kit SHALL provide shield, stratovolcano, cinder cone and caldera volcanoes, with height, width and crater size from the sheet.

#### Scenario: Shield and stratovolcano together
- **WHEN** both appear at one scale
- **THEN** the shield is far wider and flatter, following their sourced sizes

### Requirement: Inside a volcano
A cut volcano SHALL show its magma chamber, conduit, vents and the layers from past eruptions.

#### Scenario: Cutting a stratovolcano
- **WHEN** it is cut open
- **THEN** ash and lava layers alternate from the vent outward

### Requirement: Eruption style follows magma
Eruption style SHALL follow the sheet's magma type and gas content: runny magma flows, and thick gas-rich magma explodes. Eruption motion SHALL be marked illustrative.

#### Scenario: Mismatched style
- **WHEN** a script shows a large explosion for runny, gas-poor magma with no sourced cause such as water
- **THEN** validation warns and names the mismatch

### Requirement: Sizes of eruptions are sourced
Column height, erupted volume and explosivity index SHALL come from the sheet, and volume comparisons SHALL be drawn to scale.

#### Scenario: Comparing two eruptions
- **WHEN** one eruption released ten times the volume of another
- **THEN** the comparison shapes differ in volume by ten times

### Requirement: Hazards are distinct
Lava, ash fall, fast hot flows and mudflows SHALL look and move differently and be named correctly.

#### Scenario: Fast hot flow
- **WHEN** the narration describes a pyroclastic flow
- **THEN** the scene shows a ground-hugging cloud, not lava

### Requirement: Full-frame volcano view
A stratovolcano scene SHALL be able to fill the frame with the volcano in natural surroundings, with land, plants, sky and distance haze in place of the plain stage. A scene that does not ask for this view SHALL render as before.

#### Scenario: Exterior shot
- **WHEN** a scene shows the whole volcano in this view
- **THEN** eroded slopes, forest at the foot, sky and distant hills fill the 9:16 or 16:9 frame, with no stage grid

#### Scenario: Existing scene
- **WHEN** a script uses a volcano model without this view
- **THEN** its frames do not change

#### Scenario: Model without the figures
- **WHEN** a scene asks for this view of a model that is not a stratovolcano with the needed figures
- **THEN** validation fails and names what is missing

### Requirement: One continuous place
The outside, the cut face, the pipe, the magma zone and the crater SHALL be parts of one volcano drawn from the same sheet figures, so a shot can travel between them without a cut or a change of shape.

#### Scenario: Descent from summit to magma
- **WHEN** a shot moves from the summit to the magma zone
- **THEN** the camera passes down the cut face in one move and arrives at the depth given in the sheet

### Requirement: True proportions
The view SHALL draw the volcano's height, width and magma depth in the sheet's proportions, and SHALL reject a height exaggeration.

#### Scenario: Exaggeration requested
- **WHEN** a scene combines this view with an exaggerated height
- **THEN** validation fails and explains that the view draws true proportions

### Requirement: Magma zone is mostly rock
The magma zone SHALL be drawn as hot rock grains with small glowing pockets of melt between them, at a distance and close up, and never as one open pool.

#### Scenario: Wide and close shots
- **WHEN** the magma zone is seen from far away and then close up
- **THEN** rock covers more of it than glowing melt in both

### Requirement: Word-timed volcano events
Rising magma, growing gas bubbles, a lava flow, an ash eruption and the build-up of layers SHALL each start on a chosen spoken word. An event with no timing SHALL already be under way when the scene opens.

#### Scenario: Eruption on its word
- **WHEN** the script starts the eruption on the word "sumabog"
- **THEN** no ash or thrown rock shows before that word and the blast starts on it

#### Scenario: Bubbles grow as they rise
- **WHEN** the gas event plays
- **THEN** bubbles start small deep in the pipe and are larger the higher they are

#### Scenario: Lava runs downhill
- **WHEN** the lava event plays
- **THEN** lava leaves the vent and follows the slope down, never up over the rim

### Requirement: Unsourced sizes stay off screen
Any size the sheet marks as illustrative SHALL never be printed by this view.

#### Scenario: Illustrative ash column
- **WHEN** an eruption is shown and the column height is illustrative
- **THEN** no height appears on screen

### Requirement: Billowing ash and steam
Ash and steam SHALL look like soft, lit, churning cloud with a bright side and a shaded side, and SHALL show no separate circles or balls at any distance the view allows.

#### Scenario: Ash column close-up
- **WHEN** the ash column fills most of the frame
- **THEN** it reads as one billowing column with no visible circle outlines

### Requirement: Aimed camera
Each shot SHALL name the place on the volcano it looks at and how the camera moves. The named place SHALL be inside the frame and above the caption band at the end of the shot, in 9:16 and 16:9.

#### Scenario: Shot of the crater
- **WHEN** a shot names the crater
- **THEN** the crater is in frame, not covered by captions, when the shot settles

#### Scenario: Unknown place
- **WHEN** a shot names a place the view does not have
- **THEN** validation fails and lists the places it has

### Requirement: Camera moves on the word
A scene SHALL allow several shots, each starting on a chosen word, either as a cut or as one unbroken move from the shot before.

#### Scenario: Joined shots
- **WHEN** the second shot is marked as joined to the first
- **THEN** the camera position and direction do not jump at that word

### Requirement: Camera stays out of the rock
The camera SHALL stay above the ground and outside solid rock, except in front of a cut face or inside the pipe.

#### Scenario: Low flight past the forest
- **WHEN** a shot skims toward the mountain
- **THEN** the camera is above the land surface on every frame

### Requirement: Repeatable frames
The view SHALL draw the same picture for the same frame however the frames are ordered or shared between browser tabs, without network access.

#### Scenario: Parallel rendering
- **WHEN** one frame is drawn in two different tabs
- **THEN** both pictures match
