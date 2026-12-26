# engineering-flow-heat-force Specification

## Purpose

Shows gas flow, heat and forces so viewers see why the machine moves, without presenting illustration as measurement.

## Requirements

### Requirement: Gas flow follows the engine
Intake and exhaust flow SHALL move only while the matching valve is open, in the correct direction, with more flow at greater valve lift.

#### Scenario: Compression stroke
- **WHEN** both valves are closed during compression
- **THEN** no gas moves through either port and the trapped gas is squeezed by the rising piston

#### Scenario: Exhaust stroke
- **WHEN** the exhaust valve is open
- **THEN** gas leaves through the exhaust port and none leaves through the intake port

### Requirement: Heat colours with a legend
A scene that shows heat colours SHALL show a legend using the same colours. The legend SHALL show temperatures only from sourced or derived sheet values; otherwise it SHALL read as cooler to hotter with no numbers.

#### Scenario: No sourced temperatures
- **WHEN** the sheet has no temperature values
- **THEN** the legend shows a cooler-to-hotter scale without numbers

### Requirement: Legend matches the picture
Heat and flow colours in the rendered frame SHALL match the legend within a colour difference (CIEDE2000) of 5.

#### Scenario: Sampling a known value
- **WHEN** a test area is drawn at each legend stop
- **THEN** each rendered colour is within the allowed difference of its legend colour

### Requirement: Meaning never depends on colour alone
Colour scales SHALL stay in order for common colour-vision deficiencies, and flow direction SHALL also be shown by marker shape and movement.

#### Scenario: Red-green deficiency simulation
- **WHEN** a frame is viewed through a red-green colour-deficiency simulation
- **THEN** hotter areas still read as hotter and flow direction is still clear

### Requirement: Force and torque arrows
A machine SHALL support straight force arrows and curved torque arrows attached to named parts and timed to spoken words. Arrow direction SHALL come from the machine's current pose.

#### Scenario: Power stroke
- **WHEN** a gas-force arrow and a torque arrow are shown during the power stroke
- **THEN** the force points down onto the piston and the torque arrow follows the crankshaft's rotation

#### Scenario: Arrow without a value
- **WHEN** an arrow has no sheet value
- **THEN** it shows direction only, with no number
