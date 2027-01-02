# tsunami-explainer Specification

## Purpose

Explains how a tsunami starts, crosses an ocean and grows at the coast, using computed speed and arrival times.

## Requirements

### Requirement: Start from the seafloor
A tsunami SHALL begin with a seafloor movement, landslide or other sourced cause that lifts or drops the whole water column.

#### Scenario: Seafloor lifts
- **WHEN** a fault lifts the seafloor on a spoken word
- **THEN** the water above rises with it and waves leave in both directions

### Requirement: Speed follows depth
Open-water speed SHALL be computed from water depth.

#### Scenario: Deep ocean
- **WHEN** the water is 4,000 m deep
- **THEN** the shown speed is about 710 km/h

### Requirement: Growth toward shore
Before breaking, wave height SHALL grow and spacing SHALL shrink as the water gets shallower, by the computed relation. Flooding on land SHALL be sourced or marked illustrative.

#### Scenario: Shallower water
- **WHEN** depth falls from 4,000 m to 250 m
- **THEN** the wave is twice as high and moves at one quarter of the speed

### Requirement: Arrival times on a map
Arrival times SHALL be computed over a bundled seafloor-depth map and shown on the existing maps as spreading lines.

#### Scenario: Known event
- **WHEN** a past tsunami with published arrival times is run
- **THEN** computed open-ocean arrivals are within 10% of the published ones

### Requirement: Safety information is correct
Scenes that give warning signs or safety advice SHALL cite an official source.

#### Scenario: Sea pulls back
- **WHEN** narration tells viewers what to do if the sea pulls back
- **THEN** the advice matches a cited official source
