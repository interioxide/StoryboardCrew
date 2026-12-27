# battery-explainer Specification

## Purpose

Shows how a lithium-ion cell stores and releases energy, and how cells combine into a pack.

## Requirements

### Requirement: Cell layers
A cell model SHALL show its current collectors, anode, separator, cathode and electrolyte in the correct order, in cylindrical, pouch or prismatic form.

#### Scenario: Unrolling a cylindrical cell
- **WHEN** a cylindrical cell is opened
- **THEN** its wound layers appear in the correct order

### Requirement: Ions and electrons move correctly
On discharge, lithium ions SHALL move from anode to cathode inside the cell and electrons SHALL travel through the outside circuit. Charging SHALL reverse both. The number of ions SHALL stay constant.

#### Scenario: Discharging
- **WHEN** a load is connected
- **THEN** ions cross the separator toward the cathode, electrons do not, and electrons flow through the load

### Requirement: Charge level is computed
Charge level SHALL be computed from capacity, current and time, and voltage SHALL follow a sourced curve or not be shown.

#### Scenario: Half discharged
- **WHEN** a 5 Ah cell supplies 2.5 A for one hour
- **THEN** its charge level falls by 50 percentage points

### Requirement: Packs add up
Pack voltage SHALL be computed from cells in series and capacity from cells in parallel.

#### Scenario: Series and parallel
- **WHEN** a pack has 96 cells in series and 2 in parallel
- **THEN** its voltage is 96 times one cell's and its capacity is twice one cell's

### Requirement: Failure is shown carefully
A thermal-runaway scene SHALL be marked illustrative and SHALL explain cause and prevention, not how to trigger it.

#### Scenario: Damaged separator
- **WHEN** a scene shows a separator failing
- **THEN** heat spreads from that point and the illustrative note is visible
