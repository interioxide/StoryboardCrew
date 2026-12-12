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
