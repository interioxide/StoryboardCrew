# hydraulic-explainer Specification

## Purpose

Shows how liquid pressure carries and multiplies force, using car disc brakes as the main example.

## Requirements

### Requirement: Pressure and force are computed
Pressure SHALL be computed from force and piston area, and be equal throughout connected fluid at rest. Output force SHALL be computed from that pressure.

#### Scenario: Larger output piston
- **WHEN** the output piston has four times the input piston's area
- **THEN** its force is four times the input force

### Requirement: Fluid volume is conserved
Fluid pushed out of one piston SHALL equal the fluid taken up by the others, so the larger piston moves less.

#### Scenario: Travel trade-off
- **WHEN** the output area is four times the input area
- **THEN** the output piston moves one quarter as far

### Requirement: Disc brake model
A disc brake model SHALL include a pedal, booster, master cylinder, line, caliper, pistons, pads and disc. Pads SHALL touch the disc only while pressed, and the disc SHALL slow only while they touch.

#### Scenario: Pressing the pedal
- **WHEN** the pedal is pressed on a spoken word
- **THEN** pressure rises in the line, the pads close on the disc and the disc slows

#### Scenario: Air in the line
- **WHEN** a scene shows air bubbles in the line
- **THEN** the pedal moves further before the pads press, and the scene is marked illustrative

### Requirement: Real movements that are too small to see
Pad and piston travel MAY be exaggerated. The factor SHALL be declared and shown on screen.

#### Scenario: Pad gap
- **WHEN** a pad gap of under a millimetre is enlarged 10 times
- **THEN** the scene states the exaggeration
