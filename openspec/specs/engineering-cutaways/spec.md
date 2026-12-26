# engineering-cutaways Specification

## Purpose

Lets viewers see inside a machine through clean section cuts, see-through housings and ordered exploded views.

## Requirements

### Requirement: Word-timed section cuts
A machine SHALL accept a section cut that names its parts, axis, position and timing by word or scene fraction. Only named parts SHALL be cut.

#### Scenario: Block opens to show the piston
- **WHEN** a cut on the cylinder block starts on a spoken word
- **THEN** the block opens smoothly on that word while the piston and rod stay whole

### Requirement: Solid cut faces
Every cut part SHALL show a filled, hatched face at the cut. Touching cut parts SHALL use different hatch angles or spacing.

#### Scenario: Cut through block and head
- **WHEN** one plane cuts both the cylinder block and the cylinder head
- **THEN** each shows its own hatched face, the boundary is clear, and no hollow shell interior is visible

### Requirement: Drafting convention for whole parts
Shafts, pins, valves, springs, bolts and the connecting rod SHALL stay whole in lengthwise cuts unless the script explicitly names an exception.

#### Scenario: Cut names the crankshaft
- **WHEN** a lengthwise cut lists the crankshaft without marking it as an exception
- **THEN** validation warns that the convention is to leave it whole

### Requirement: Removed material leaves no trace
Ink outlines, shadows and crevice shading SHALL match the visible geometry after a cut.

#### Scenario: Cut housing compared with no housing
- **WHEN** a region is fully cut away
- **THEN** no outline or shading from the removed part appears over the parts behind it

### Requirement: Cuts must reach their parts
Validation SHALL fail when a cut plane misses every named part.

#### Scenario: Plane outside the engine
- **WHEN** the cut position lies outside the bounds of all named parts
- **THEN** validation fails and gives the usable range

### Requirement: See-through housing
A machine part SHALL support a word-timed fade to a see-through shell with visible edges, while enclosed parts stay solid. Its edge light SHALL stay within the channel's glow settings.

#### Scenario: Block becomes see-through
- **WHEN** the block fades on a spoken word
- **THEN** the moving piston and crankshaft read clearly inside a faint outline of the block

### Requirement: Exploded view in assembly order
A machine SHALL support an exploded view that separates parts along their real assembly axes in assembly order, with optional dashed guide lines, then reassembles them exactly. Naming only some parts SHALL also move the parts that have to come off before them.

#### Scenario: Exploding the piston group
- **WHEN** an exploded view runs on the piston group
- **THEN** rings, pin and rod separate along their own axes without passing through each other and return to their exact positions

#### Scenario: Exploding a moving engine
- **WHEN** an exploded view starts while the engine is turning
- **THEN** validation fails and asks for the motion to hold first

#### Scenario: Naming only an inner part
- **WHEN** an exploded view names the piston group
- **THEN** the head, block and valve gear move out of its way first, and the crankshaft stays put
