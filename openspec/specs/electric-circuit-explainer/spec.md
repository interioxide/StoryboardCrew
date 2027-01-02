# electric-circuit-explainer Specification

## Purpose

Shows circuits whose currents, voltages and safety devices behave as the real circuit would, including wiring in a home.

## Requirements

### Requirement: Circuits are solved
Voltages and currents SHALL be computed for the whole circuit from its sources, loads and connections, for direct current and steady alternating current.

#### Scenario: Two loads in parallel
- **WHEN** two equal loads are connected in parallel
- **THEN** each gets the full voltage and the supply carries twice the current of one

#### Scenario: Switch opens
- **WHEN** a switch opens on a spoken word
- **THEN** current stops everywhere it should and its load goes dark at that moment

#### Scenario: Circuit cannot be solved
- **WHEN** a circuit has a source shorted by an ideal wire
- **THEN** validation fails and names the parts involved

### Requirement: Current is shown honestly
Moving markers SHALL show the direction and relative size of current, and a legend SHALL say that they do not show electron speed. Alternating current SHALL be shown moving back and forth.

#### Scenario: Alternating current in a wire
- **WHEN** a home circuit runs
- **THEN** markers swing both ways and the slowed-time note is shown

### Requirement: Breakers and fuses trip correctly
A breaker SHALL trip when its solved current exceeds its rating for long enough by the sheet's trip values, and stay off until reset.

#### Scenario: Short circuit
- **WHEN** a fault joins the live wire to neutral
- **THEN** current jumps, the breaker trips and the circuit goes dead

#### Scenario: Normal load
- **WHEN** the total load is below the rating
- **THEN** the breaker does not trip

### Requirement: Home wiring follows a named region
A home circuit SHALL state its region's voltage, frequency and wire colours from the sheet, and SHALL include protective earth where that region uses it.

#### Scenario: Region without sources
- **WHEN** wire colours are used without a sourced standard
- **THEN** validation fails and asks for the source

### Requirement: Explains, does not instruct
Home wiring videos SHALL explain how a system works and SHALL NOT give steps for working on live wiring.

#### Scenario: Repair steps in narration
- **WHEN** narration tells viewers to open their panel and touch parts
- **THEN** the script audit returns FIX
