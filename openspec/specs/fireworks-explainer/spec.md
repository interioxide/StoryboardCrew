# fireworks-explainer Specification

## Purpose

Lets a video explain how aerial fireworks work in one realistic night setting, from the shell in its mortar to the burst in the sky, with events and camera timed to the narration.

## Requirements

### Requirement: Full-frame fireworks view
A scene SHALL be able to fill the frame with a realistic night launch site: ground, mortar rack, sky and distant city, with no plain stage or grid. A scene that does not ask for the view SHALL render as before.

#### Scenario: Launch site
- **WHEN** a scene shows the whole launch site in this view
- **THEN** ground, mortars, night sky and distant city lights fill the 9:16 or 16:9 frame

#### Scenario: Existing scene
- **WHEN** a script does not use this view
- **THEN** its frames do not change

#### Scenario: Unsuitable model
- **WHEN** a scene asks for this view of a model without a mortar and an aerial shell
- **THEN** validation fails and names what is missing

### Requirement: Reusable shell and mortar
The model library SHALL include an aerial shell in its mortar whose sizes come from the video's fact sheet.

#### Scenario: Two videos
- **WHEN** two videos use the model with different shell and tube sizes
- **THEN** each draws its own sizes without rebuilding the model

### Requirement: Shell cut open
The view SHALL be able to cut the mortar and shell open to show the paper casing, lift charge, time-delay fuse, burst charge and packed stars as separate, recognisable parts in their true order.

#### Scenario: Cutaway
- **WHEN** a scene opens the shell
- **THEN** the lift charge is below the shell, the fuse runs from the base to the burst charge, and stars surround that charge

#### Scenario: Closed shell
- **WHEN** a shot looks at a part inside a shell or mortar that is not open
- **THEN** validation fails and says to open it

### Requirement: Realistic materials
Paper, twine, powder, stars, tube and wood SHALL each have their own visible surface detail, without ink outlines. Stars SHALL look like rough, dark pellets until they burn.

#### Scenario: Close-up of the stars
- **WHEN** unlit stars fill the frame
- **THEN** they look matte, grainy and slightly uneven, not like polished metal balls

### Requirement: Word-timed fireworks events
Opening, lift-off, the burning fuse, the burst, stars burning in colour and blue losing its colour SHALL each start on a chosen spoken word. An event with no timing SHALL already be under way when the scene opens.

#### Scenario: Lift-off on its word
- **WHEN** the script starts lift-off on a word
- **THEN** no muzzle flash, smoke or moving shell shows before that word

#### Scenario: Blue washes out
- **WHEN** the event for blue losing its colour plays
- **THEN** the blue star turns pale while the other stars keep their colours

### Requirement: Shell flies like a projectile
A launched shell SHALL leave the mortar fast, slow as it climbs and have almost stopped where it bursts. It SHALL have no rocket exhaust.

#### Scenario: Climb
- **WHEN** a shell climbs from the mortar to its burst
- **THEN** its speed falls all the way up, with only a faint trail from the fuse

### Requirement: Realistic bursts
A burst SHALL consist of at least 200 separate stars leaving one point with fine trails that slow in the air, droop and fade. It SHALL show no round-headed sparks, star-shaped icons, flat discs or cornered rings.

#### Scenario: Burst over time
- **WHEN** a burst plays from start to end
- **THEN** it opens fast, slows, sags under gravity and fades unevenly, star by star

### Requirement: Burst patterns
The view SHALL offer peony, chrysanthemum, willow, ring and heart bursts, each with chosen colours. A ring or heart SHALL lie in one tilted plane, so it narrows when seen from the side.

#### Scenario: Several hearts at once
- **WHEN** a scene fires several heart shells turned different ways
- **THEN** the one facing the viewer reads as a heart and those seen edge-on look squashed

#### Scenario: Pattern inside the shell
- **WHEN** a scene opens a ring or heart shell
- **THEN** its stars are laid out on the cardboard in the shape its burst makes

### Requirement: Burst lights its surroundings
A burst SHALL briefly light nearby smoke, ground and mortars in its own colour. Glow SHALL stay within the channel's style settings.

#### Scenario: Red burst
- **WHEN** a red burst opens above the site
- **THEN** the smoke and ground take on a red light that fades with it

### Requirement: Soft smoke
Launch and burst smoke SHALL look like soft, uneven, drifting cloud, SHALL show no separate circles or balls, and SHALL not hide the shell on its way out.

#### Scenario: Launch close-up
- **WHEN** a shot is close to the mortar at lift-off
- **THEN** the flash, smoke and rising shell can all be made out

### Requirement: Aimed fireworks camera
Each shot SHALL name the place it looks at and how the camera moves. When the shot settles, that place SHALL be in frame and above the caption band, in 9:16 and 16:9.

#### Scenario: Shot of the fuse
- **WHEN** a shot names the fuse
- **THEN** the fuse is in frame and not covered by captions when the shot settles

#### Scenario: Unknown place
- **WHEN** a shot names a place the view does not have
- **THEN** validation fails and lists the places it has

### Requirement: Joined shots
Several shots in a scene SHALL each start on a chosen word, as a cut or as one unbroken move from the shot before. The camera SHALL never pass through the ground, tube wall or casing unless the cut is open there.

#### Scenario: From tube to sky
- **WHEN** a sky shot is joined to a shot of the mortar
- **THEN** the camera travels between them without a jump

### Requirement: Labels in the fireworks view
A scene SHALL be able to label the shell's parts and the coloured stars. Labels SHALL stay attached while the camera or shell moves and stay clear of captions.

#### Scenario: Naming the metals
- **WHEN** a scene labels each burning star with its metal
- **THEN** each label points to its own star for as long as it shows

### Requirement: No making instructions
The model, view, checks and docs SHALL NOT include or print powder amounts, chemical mixtures or assembly steps.

#### Scenario: Labelled cutaway
- **WHEN** a scene labels the shell's parts
- **THEN** it names the parts and what they do, with no amounts or mixtures

### Requirement: Sounds match the picture
Lift-off and each burst SHALL place a fitting sound at the moment the picture shows it.

#### Scenario: Burst on a word
- **WHEN** a burst starts on a word
- **THEN** its sound starts with it, without a matching sound being added by hand

### Requirement: Repeatable fireworks frames
The view SHALL draw the same picture for the same frame, whatever order frames are drawn in, without network access.

#### Scenario: Parallel rendering
- **WHEN** one frame is drawn in two browser tabs
- **THEN** both pictures match
