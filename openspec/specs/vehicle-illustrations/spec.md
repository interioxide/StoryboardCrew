# vehicle-illustrations Specification

## Purpose

Defines realistic sculpted 3D car and motorcycle illustrations with accurate proportions, wheels, lighting fixtures, and trim across street dressing, props, and moving traffic.

## Requirements

### Requirement: Realistic car illustration
Procedural cars and sedans MUST render with realistic automotive proportions and exterior details rather than featureless extruded blocks, while remaining grounded cleanly on `y = 0`.

#### Scenario: Sedan car displays key automotive details
- **WHEN** a car or sedan is rendered as outdoor dressing, a hero prop, or roadway traffic
- **THEN** it displays recessed wheel arches with rubber tires and alloy rims, distinct front grille and headlights, rear taillights, front and rear bumpers, side mirrors, windshield/cabin pillars, and grounded tire contact at `y = 0`

### Requirement: Realistic motorcycle illustration
Procedural motorcycles MUST render with a recognizable two-wheel motorcycle anatomy grounded cleanly on `y = 0`, matching rider posture when paired with a riding character.

#### Scenario: Motorcycle displays key two-wheel anatomy
- **WHEN** a motorcycle is rendered as a prop, street dressing, or character mount
- **THEN** it displays two grounded wheels with rims and tires touching `y = 0`, angled front forks with fender and headlight, handlebars with mirrors, sculpted fuel tank and engine block, contoured seat, and rear exhaust pipe and taillight
