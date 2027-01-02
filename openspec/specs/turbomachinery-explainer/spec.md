# turbomachinery-explainer Specification

## Purpose

Shows how jet engines, wind turbines and steam turbines move energy between a fluid and a spinning shaft.

## Requirements

### Requirement: Blade rows from the fact sheet
Fans, compressors and turbines SHALL be drawn as stages of rotating and fixed blades, with stage and fan blade counts from the sheet and blades that curve the correct way for their job. Counts that are not published SHALL follow the typical-value rules.

#### Scenario: Published stage count
- **WHEN** the sheet gives nine compressor stages
- **THEN** the model draws nine and a cut shows all nine

### Requirement: Separate shafts turn separately
Parts on one shaft SHALL turn together, and separate shafts SHALL turn at their own speeds and directions, through a gearbox where the real engine has one.

#### Scenario: Two-shaft jet engine
- **WHEN** a two-shaft engine runs
- **THEN** the fan turns with its own turbine and the core turns faster with its own

### Requirement: Flow follows the machine
Airflow or steam SHALL pass through the stages in order and split where the machine splits it. Flow markers SHALL be marked illustrative, while shown pressures, temperatures and bypass ratio SHALL come from the sheet.

#### Scenario: Bypass air
- **WHEN** a turbofan with a sourced bypass ratio of 10 is shown
- **THEN** about ten times as many markers go around the core as through it

### Requirement: Wind power is computed
Available wind power SHALL be computed from air density, rotor diameter and wind speed. Validation SHALL reject a sheet whose output exceeds the theoretical maximum for that wind.

#### Scenario: Impossible output
- **WHEN** a turbine's stated output is more than 59.3% of the available wind power
- **THEN** validation fails and gives both numbers

### Requirement: Heat path in a jet engine
A jet engine model SHALL support showing where air is squeezed, burned and expanded, with stage names in order.

#### Scenario: Naming the stages
- **WHEN** the narration walks from intake to exhaust
- **THEN** intake, compressor, combustor, turbine and nozzle are highlighted in that order
