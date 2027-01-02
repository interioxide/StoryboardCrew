# linked-mechanism-motion Specification

## Purpose

Moves every connected part of a machine from one drive angle, so motion is mechanically correct on every frame.

## Requirements

### Requirement: One drive angle moves the whole machine
The pose of every moving part SHALL be computed from a single drive angle, which SHALL depend only on the frame and the scene's settings.

#### Scenario: Frames rendered out of order
- **WHEN** the same frame is rendered alone, in sequence and in reverse order
- **THEN** every part has the same pose each time

### Requirement: Joints stay connected
Connected parts SHALL share their joint position at every drive angle, within 0.1% of the stroke.

#### Scenario: Full rotation of a crank and rod
- **WHEN** poses are checked at every degree of a full cycle
- **THEN** the rod's lower end stays on the crank pin and its upper end stays on the piston pin

### Requirement: Impossible machines are rejected
Validation SHALL fail when sheet dimensions cannot form a working mechanism or when moving parts would pass through each other.

#### Scenario: Rod too short
- **WHEN** the connecting rod is not longer than the crank radius
- **THEN** validation fails and states both lengths

#### Scenario: Valve hits piston
- **WHEN** an open valve and the piston would overlap at any angle of the cycle
- **THEN** validation fails and names the valve and the angle

### Requirement: Shown speed is honest and readable
A scene SHALL state its shown speed separately from the machine's real speed. When they differ, the scene SHALL display how much the motion is slowed, computed from the two speeds.

#### Scenario: Slowed engine
- **WHEN** an engine with a sourced speed of 3,000 rpm is shown at 30 rpm
- **THEN** the scene displays that motion is slowed 100 times

#### Scenario: Motion too fast to read
- **WHEN** the shown speed moves a repeating feature by more than one third of its spacing per frame
- **THEN** validation fails and gives the highest usable speed for the video's frame rate

### Requirement: Word-timed start, stop and hold
Machine motion SHALL support starting, stopping and holding at a chosen drive angle on a spoken word, with smooth speed changes.

#### Scenario: Hold for an explanation
- **WHEN** a scene holds the engine at a set angle on a spoken word
- **THEN** the engine slows smoothly and rests exactly at that angle, with all parts still connected
