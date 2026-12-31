# Spec Delta

## ADDED Requirements

### Requirement: Surface channels follow one pattern
With the cinematic finish, a surface's colour, relief, shine, metal and crevice shade SHALL all come from the same pattern, so that worn, wet, rusty and dirty areas change together.

#### Scenario: Rusty steel
- **WHEN** worn steel is shown up close
- **THEN** its rust is rough, brown and not metallic, while the bare metal beside it is smooth and reflective

#### Scenario: Rain on stone
- **WHEN** rain wets a stone surface
- **THEN** its hollows look darker and wetter than its raised parts

### Requirement: Objects have their true surface
With the cinematic finish, every kind of 3D object a script can place SHALL use the surface of what it is made of, not one guessed from its shine alone.

#### Scenario: Vehicle interior
- **WHEN** a car interior is shown
- **THEN** its seats, dashboard and metal trim can be told apart as fabric or leather, plastic and metal

#### Scenario: Object without a named surface
- **WHEN** an object kind still relies on a guessed surface
- **THEN** a test fails and names it

### Requirement: Detail holds up at every distance
Under the finish, surface detail SHALL stay sharp in close-ups and SHALL fade with distance without shimmer or a visible repeat.

#### Scenario: Slow push to a close-up
- **WHEN** the camera moves from a wide shot to a close-up of a wall
- **THEN** detail grows steadily, without shimmer, stretching or a repeated tile
