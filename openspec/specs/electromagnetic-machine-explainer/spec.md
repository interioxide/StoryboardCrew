# electromagnetic-machine-explainer Specification

## Purpose

Shows how coils and magnets turn electricity into motion and back, in motors, generators and transformers.

## Requirements

### Requirement: Rotating field is computed
A three-phase machine's field direction SHALL be computed from its phase currents, and its speed from the supply frequency and number of poles.

#### Scenario: Four-pole machine at 50 Hz
- **WHEN** a four-pole machine is supplied at 50 Hz
- **THEN** its field turns at 1,500 rpm before slowing for display

### Requirement: Rotor follows its machine type
A permanent-magnet rotor SHALL turn at field speed, and an induction rotor SHALL turn slower by the sheet's slip while motoring.

#### Scenario: Induction motor under load
- **WHEN** the sheet gives a slip of 3%
- **THEN** the rotor falls behind the field by 3% of its speed

### Requirement: Torque direction agrees with the field
Force and torque arrows SHALL follow the computed current and field directions and reverse with them.

#### Scenario: Braking
- **WHEN** a car motor switches to regenerative braking on a spoken word
- **THEN** the torque arrow reverses and energy flow points back to the battery

### Requirement: Field lines are drawn from the poles
Field lines SHALL run from north to south outside a magnet, never cross, and be denser where the field is stronger. They SHALL be marked illustrative unless computed.

#### Scenario: Facing poles
- **WHEN** two unlike poles face each other
- **THEN** lines join them across the gap

### Requirement: Transformer ratio
A transformer's voltages and currents SHALL follow its turns ratio, and it SHALL NOT pass steady direct current.

#### Scenario: Step-down
- **WHEN** the primary has ten times the turns of the secondary
- **THEN** the secondary has one tenth the voltage and ten times the ideal current

### Requirement: Windings can be simplified
Coils MAY be drawn with fewer turns than the real part, and the scene SHALL then say so.

#### Scenario: Large turn count
- **WHEN** a coil of 400 turns is drawn with 20
- **THEN** a simplified-winding note is shown and calculations still use 400
