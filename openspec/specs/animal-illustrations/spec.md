# animal-illustrations Specification

## Purpose

Defines sculpted anatomical 3D animal illustrations across quadruped, bird, and aquatic species so every animal renders with organic proportions and recognizable species anatomy rather than boxy primitive stacks.

## Requirements

### Requirement: Anatomical quadruped animal illustrations
Quadruped animal species in `Animals3D` MUST render with sculpted organic anatomy—tapered ribcage and haunches, articulated neck and species-appropriate head/muzzle/ears, jointed legs with paws or hooves grounded at `y = 0`, and natural tails—rather than plain stacked boxes.

#### Scenario: Common quadrupeds render distinct species silhouettes
- **WHEN** a scene renders a quadruped species (such as horse, cow/carabao, cat, goat/sheep, deer, lion/tiger, or elephant)
- **THEN** the animal renders with sculpted body contours, species-appropriate head/ears/horns/trunk/mane, articulated legs touching `y = 0`, and smooth gait animation without floating or clipping underground

### Requirement: Anatomical bird and aquatic animal illustrations
Bird and aquatic animal species in `Animals3D` MUST render with tapered aerodynamic or hydrodynamic bodies, sculpted beaks or snouts, articulated wings or fins, and feathered or finned tails rather than boxy primitives.

#### Scenario: Birds render sculpted wings, beaks, and perched/flying silhouettes
- **WHEN** a scene renders a bird species (such as eagle, chicken, pigeon, crow, or owl)
- **THEN** the bird renders a tapered breast and tail, contoured beak and head, layered articulated wings, and grounded feet when perched or smooth flapping kinematics when flying

#### Scenario: Aquatic species render streamlined bodies and fins
- **WHEN** a scene renders an aquatic species (such as fish, shark, dolphin, or whale)
- **THEN** the animal renders a tapered streamlined torso, dorsal and pectoral fins, and a forked or fluked caudal tail with smooth swimming undulation

### Requirement: Dedicated anatomical equine rig for horses
`Animals3D` MUST render `species: "horse"` with a dedicated anatomical equine rig rather than the generic lion-mane quadruped rig, featuring a tall arched neck, dorsal flowing mane and forelock, elongated equine head and muzzle, slender hoofed legs grounded at `y = 0`, a long flowing tail, and optional tack (`saddle`, `bridle`, `bardingColor`).

#### Scenario: Horse renders distinct equine silhouette from front, side, and three-quarter angles
- **WHEN** a scene renders an animal with `species: "horse"` in `stand`, `trot`, or `gallop` behavior
- **THEN** the horse displays a tall arched neck, dorsal crest mane, elongated equine muzzle, slender hoofed legs touching `y = 0`, and flowing tail without any spherical ruff around the neck

#### Scenario: Galloping horse exhibits realistic suspension gait and head-nod rhythm
- **WHEN** a horse animates with `behavior: "gallop"`
- **THEN** its forelegs and hindlegs cycle with asymmetric gallop phase offsets, torso pitch rocks smoothly, and the neck/head nods in rhythm with the stride while hooves stay grounded at or above `y = 0`
