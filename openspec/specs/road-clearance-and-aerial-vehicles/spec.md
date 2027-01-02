# road-clearance-and-aerial-vehicles Specification

## Purpose

Guarantees that generated aerial community trees never spawn inside any road corridor (including ground roads and aerial avenues) and that aerial parked vehicles render with the sculpted realistic sedan model instead of box placeholders.

## Requirements

### Requirement: Road-corridor clearance for aerial trees and buildings
Every tree and building placed by `aerialCommunityLayout` MUST stay strictly outside all road surfaces and curb margins—both aerial avenues/cross-streets and the main ground road corridor when `ground.road` is enabled.

#### Scenario: Urban and provincial aerial trees stay off all roads
- **WHEN** `aerialCommunityLayout` generates a community with `hasGroundRoad: true` or `false`
- **THEN** no tree coordinate falls within the width plus curb clearance of any aerial road or the main ground road (`z = -1.9`, width `4.0` + curb margin)

### Requirement: Sculpted realistic vehicles in aerial views
Vehicles rendered in aerial community scenes MUST use the sculpted `SedanCar3D` model (with beveled body, cabin glass, alloy wheels, headlights, taillights, and mirrors) rather than primitive box placeholders.

#### Scenario: Aerial city and provincial parked cars render as sculpted sedans
- **WHEN** an aerial shot renders roadside parked cars in `AerialInfrastructure`
- **THEN** each parked car renders using `SedanCar3D` scaled proportionally to the avenue lane width and grounded cleanly on `y = 0`
