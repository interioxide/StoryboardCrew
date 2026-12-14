# character-body-and-footwear Specification

## Purpose

Defines anatomical body proportions (neck-to-trapezius transition, chin-cast shadow, hip/pelvis join, build-aware limb contours) and sculpted vector footwear and barefoot silhouettes across all four profile views.

## Requirements

### Requirement: Anatomical neck, pelvis, and build-aware body proportions
2D characters MUST render a subtle chin-cast shadow across the upper neck, a contoured pelvis/hip bridge connecting the lower torso seamlessly to the upper legs, and build-scaled limb widths matching `slim`, `average`, `stocky`, `tall`, `short`, and `feminine` body proportions.

#### Scenario: Standing character has seamless neck-torso-hip-leg proportions
- **WHEN** a 2D character renders in `front`, `three-quarter`, `side`, or `back` view with any configured `build`
- **THEN** the chin casts a soft shadow onto the neck, the pelvis bridges the torso and upper thighs without boxy gaps, and arm/leg widths scale proportionally with the character's build

### Requirement: Sculpted vector shoes and bare feet across all views
All footwear styles (`shoes`, `sneakers`, `boots`, `combat-boots`, `greaves`, `sandals`, `waraji`, and `barefoot`) MUST render as sculpted anatomical vector silhouettes (arched instep, toe box, heel counter, sole tread, laces/straps, or toe contours) rather than plain rounded rectangles across `front`, `three-quarter`, `side`, and `back` views.

#### Scenario: Dress shoes, sneakers, boots, and bare feet have distinct sculpted silhouettes
- **WHEN** characters render with `shoes`, `sneakers`, `boots`, `sandals`, or `barefoot` in `front`, `side`, or `back` view
- **THEN** each footwear type renders its recognizable contoured shape (arched vamp and heel step for `shoes`, toe cap and foxing sole for `sneakers`, contoured shaft and tread for `boots`, arched instep and toes for `barefoot`) aligned cleanly to ground level
