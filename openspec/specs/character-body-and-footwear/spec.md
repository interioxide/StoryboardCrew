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
All footwear styles (`shoes`, `sneakers`, `boots`, `combat-boots`, `greaves`, `sandals`, `waraji`, and `barefoot`) MUST render as sculpted anatomical vector silhouettes aligned cleanly to ground level, with `barefoot` providing distinct view-appropriate front (foreshortened five-toe), side/three-quarter (arched instep, big-toe rise, staggered toe peeks, and soft arch shadow without a dark toe block), and back (heel and Achilles) silhouettes plus a seamless bare-ankle skin join.

#### Scenario: Dress shoes, sneakers, boots, and bare feet have distinct sculpted silhouettes
- **WHEN** characters render with `shoes`, `sneakers`, `boots`, `sandals`, or `barefoot` in `front`, `three-quarter`, `side`, or `back` view
- **THEN** each footwear type renders its recognizable contoured shape aligned cleanly to ground level, and `barefoot` renders a foreshortened five-toe silhouette in front view, an arched instep with staggered toes and soft arch shadow in side/three-quarter view, and a heel/Achilles view from behind

#### Scenario: Barefoot and sandal characters have a seamless bare ankle
- **WHEN** a character renders with `barefoot`, `sandals`, or `waraji` and an exposed bare lower shin
- **THEN** the bare shin flows cleanly into the foot at the ankle pivot with no harsh dark ink line slicing across the front of the ankle

### Requirement: Curved torso garment folds and clipped side core shadow
Torso shading and fabric folds across front, three-quarter, and side views MUST use contoured curved shapes clipped to the torso silhouette rather than flat rectangular planes, with armpit tension folds responding subtly to shoulder elevation.

#### Scenario: Side and front torsos show contoured folds and clipped shading
- **WHEN** a character renders in front, three-quarter, or side view and raises an arm
- **THEN** the torso displays a silhouette-clipped directional core shadow and tapered curved armpit/waist fold accents rather than rectangular bar overlays

### Requirement: Far-limb depth darkening and organic limb ribbon taper
In three-quarter and side views, the far arm and far leg MUST be subtly darkened relative to the near limbs for clear silhouette separation, and articulated limb ribbons MUST interpolate proximal-to-distal widths along a smooth anatomical taper curve.

#### Scenario: Far limbs separate cleanly from torso and near limbs
- **WHEN** a character stands or walks in three-quarter or side view
- **THEN** the far arm and far leg render with subtle depth darkening (~8–12%) and smooth anatomical forearm/calf taper rather than uniform-width tubes
