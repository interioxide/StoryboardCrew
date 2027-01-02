# Spec Delta

## ADDED Requirements

### Requirement: Dedicated anatomical equine rig for horses
`Animals3D` MUST render `species: "horse"` with a dedicated anatomical equine rig rather than the generic lion-mane quadruped rig, featuring a tall arched neck, dorsal flowing mane and forelock, elongated equine head and muzzle, slender hoofed legs grounded at `y = 0`, a long flowing tail, and optional tack (`saddle`, `bridle`, `bardingColor`).

#### Scenario: Horse renders distinct equine silhouette from front, side, and three-quarter angles
- **WHEN** a scene renders an animal with `species: "horse"` in `stand`, `trot`, or `gallop` behavior
- **THEN** the horse displays a tall arched neck, dorsal crest mane, elongated equine muzzle, slender hoofed legs touching `y = 0`, and flowing tail without any spherical ruff around the neck

#### Scenario: Galloping horse exhibits realistic suspension gait and head-nod rhythm
- **WHEN** a horse animates with `behavior: "gallop"`
- **THEN** its forelegs and hindlegs cycle with asymmetric gallop phase offsets, torso pitch rocks smoothly, and the neck/head nods in rhythm with the stride while hooves stay grounded at or above `y = 0`
