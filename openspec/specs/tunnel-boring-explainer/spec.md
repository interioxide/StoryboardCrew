# tunnel-boring-explainer Specification

## Purpose

Explains how a tunnel boring machine cuts, supports and lines a tunnel as it moves forward.

## Requirements

### Requirement: Machine parts
The model SHALL include cutterhead, cutting tools, shield, thrust jacks, screw or slurry removal, segment erector, lining rings and trailing gear.

#### Scenario: Cut along the machine
- **WHEN** the machine is cut lengthwise
- **THEN** each part appears in its real order from face to tail

### Requirement: Advance cycle
The machine SHALL push forward from the last ring, stop, retract its jacks and build the next ring, and then repeat. It SHALL NOT advance while a ring is being built, unless the sheet describes a machine that can.

#### Scenario: One ring
- **WHEN** one cycle is shown
- **THEN** the machine moves forward by one ring width and one new ring stands behind it

### Requirement: Soil removed matches the advance
The volume of soil removed SHALL match the tunnel cut, including its increase in volume when loosened.

#### Scenario: One ring of advance
- **WHEN** the machine advances one ring width
- **THEN** the removed volume equals the cut area times that width, times the sheet's loosening factor

### Requirement: Ground above
The ground SHALL be shown as layers above the tunnel with depth from the sheet, and settlement MAY be exaggerated with a note.

#### Scenario: City above
- **WHEN** a street and buildings stand above the tunnel
- **THEN** their depth and size match the stated scale
