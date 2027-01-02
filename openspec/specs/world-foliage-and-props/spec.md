# world-foliage-and-props Specification

## Purpose

Defines realistic 3D botanical foliage, sculpted rocks, islands, and physically-based surface material assignments for common 3D scene props.

## Requirements

### Requirement: Sculpted trees and bushes with bark texture and canopy vertex AO
Outdoor trees (`PineTree3D`, `DeciduousTree3D`, and the `tree` prop) and wilderness bushes MUST use bark-textured trunks/branches and noise-displaced, multi-cluster foliage canopies shaded with vertical/radial ambient occlusion.

#### Scenario: Deciduous tree renders sculpted canopy depth
- **WHEN** an outdoor scene renders a deciduous tree or `tree` prop
- **THEN** the trunk uses bark normal/roughness shading and the canopy uses noise-displaced foliage clusters whose inner/lower vertices are darker than sunlit upper crown vertices

#### Scenario: Pine tree renders scalloped evergreen bough tiers
- **WHEN** an outdoor scene renders a pine tree
- **THEN** each evergreen tier has an irregular scalloped silhouette with foliage surface relief rather than a smooth 7-sided cone

### Requirement: Noise-displaced rocks with moss shading
Outdoor boulders and rocks MUST render irregular noise-displaced rock geometry with rock normal/roughness maps and subtle upward-facing moss or dust tinting instead of raw unperturbed dodecahedra.

#### Scenario: Wilderness or mountain boulders show organic facets and rock relief
- **WHEN** an outdoor scene renders mountain, wilderness, or arid boulders
- **THEN** each boulder uses noise-displaced geometry with `rock` surface relief and biome-appropriate top-surface tinting

### Requirement: Sculpted island prop geometry
The `island` 3D prop MUST render a sculpted sandy beach mound, rocky ridge, and foliage cluster rather than a stacked cylinder and cone.

#### Scenario: Island prop renders recognizable coastal landform
- **WHEN** a scene places a prop with `type: "island"`
- **THEN** the prop renders a tapered sandy beach base, displaced rocky/grassy highland, and miniature tropical foliage

### Requirement: Physically-based material kinds on common 3D props
Common 3D props in `Props3D.tsx` MUST assign material kinds matching their real-world composition (`wood`, `metal`, `stone`, `fabric`, `foliage`, `glass`, `thatch`) instead of defaulting to `kind="matte"`.

#### Scenario: Ships, monuments, and metallic props respond accurately to PBR lighting
- **WHEN** a scene renders `ship`, `monument`, `merlion`, `rocket`, or `cash-stack` coin stacks in PBR shading mode
- **THEN** wooden hulls/masts use `wood`, cannons/rockets/coins use `metal`, sails use `fabric`, and stone landmarks use `stone`
