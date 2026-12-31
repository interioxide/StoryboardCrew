# selective-glow Specification

## Purpose

Gives real light sources a soft glow while making it impossible for bright ordinary surfaces to glow.

## Requirements

### Requirement: Only light sources glow
With the cinematic finish, glow SHALL come only from things that give off light, such as lamps, fire, lava, neon, lit windows, sparks and the sun. Brightness alone SHALL never make a surface glow.

#### Scenario: White cloth in full sun
- **WHEN** a white shirt, flag, wall or sheet of paper is lit by direct sun
- **THEN** it has no glow

#### Scenario: Lamp at night
- **WHEN** a lit lamp is in view at night
- **THEN** a soft halo in the lamp's own colour surrounds it

### Requirement: Glow stays soft
Glow SHALL follow the strength and reach set in the channel's style bible, whose defaults SHALL be subtle. It SHALL NOT wash out faces or text beside the light.

#### Scenario: Neon sign
- **WHEN** a neon or lit sign carries words
- **THEN** the halo sits around the sign and the words keep their edges

#### Scenario: Glow turned off
- **WHEN** the channel turns glow off
- **THEN** no light source has a halo

### Requirement: Glow respects what is in front
Glow SHALL come only from the visible part of a light source, and SHALL count towards the existing flash limit.

#### Scenario: Person passes a lamp
- **WHEN** a person walks in front of a lamp and hides it
- **THEN** the halo shrinks with the visible part and is gone when the lamp is hidden

#### Scenario: Explosion
- **WHEN** an explosion or burst glows
- **THEN** the video still passes the flash limit
