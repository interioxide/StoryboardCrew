# modular-3d-pbr-coverage Specification

## Purpose

Ensures every modular 3D object system in the renderer (`setPieces`, `dressing`, `ExtraProps3D`, hero props, vehicles, interior windows, animals, and biological props) routes through unified PBR `SurfaceMaterial` shading with cached normal and roughness textures in `"pbr"` mode while preserving `"toon"` fallback.

## Requirements

### Requirement: Composable setPieces bind stacked diffuse and PBR normal/roughness maps
Composable `setPieces` parts MUST route all supported material kinds (including `metal`, `glass`, `water`, `wood`, `stone`, `brick`, `stucco`, `plaster`, `rock`, `bark`, `roof-tile`, `asphalt`, `snow`, `sand`, `foliage`, `thatch`, `fabric`, `ceramic`, `plastic`, `fur`, `feather`, `scales`, `tissue`, and `membrane`) through `SurfaceMaterial` so procedural diffuse textures stack with tangent-space normal and roughness maps in `"pbr"` mode.

#### Scenario: Wood or stone setPiece receives both diffuse grain and tangent-space normal relief
- **WHEN** a `setPiece` part specifies `material: "wood"` or `material: "stone"` in `"pbr"` shading mode
- **THEN** the rendered mesh binds both its procedural diffuse map and the cached tangent-space normal and roughness maps for that kind

#### Scenario: Metal and glass setPieces use physical clearcoat and specular response
- **WHEN** a `setPiece` part specifies `material: "metal"` or `material: "glass"` in `"pbr"` shading mode
- **THEN** it renders via `SurfaceMaterial` with physical clearcoat/IOR and brushed-metal normal/roughness shading rather than bypassing `SurfaceMaterial`

#### Scenario: Schema accepts expanded world material kinds on setPieces
- **WHEN** `script.json` validation parses a `setPiece` part with `material` set to `brick`, `stucco`, `rock`, `bark`, `roof-tile`, `asphalt`, `snow`, `sand`, `foliage`, `plaster`, `ceramic`, or `plastic`
- **THEN** schema validation accepts the part without error

### Requirement: Modular props, dressing, vehicles, and living props use SurfaceMaterial
All modular 3D object renderers (`ExtraProps3D`, `Props3D`, `Desk3D`, `Vehicles3D`, `Drum3D`, `Shoe3D`, `Flag3D`, `Grain3D`, `InteriorWindows3D`, `dressing/*`, `Animals3D`, `Crocodile3D`, `BioProps3D`, and `AnatomyProps3D`) MUST render solid surfaces through `SurfaceMaterial` with physically appropriate material kinds rather than raw hardcoded `<meshToonMaterial>`.

#### Scenario: Extra props and vehicles react to PBR lighting and normal relief
- **WHEN** a scene renders an airplane, tank, train, warship, castle, pyramid, flag, drum, shoe, grain patch, or electric fan in `"pbr"` mode
- **THEN** metallic, stone, wood, fabric, and foliage sub-parts render via `SurfaceMaterial` with their corresponding PBR presets and normal/roughness maps

#### Scenario: Textured dressing primitives keep normal relief except on flat signage
- **WHEN** a modular dressing primitive (`Box`, `Cyl`, `Sph`, `Cone`) renders with a non-signage material kind in `"pbr"` mode
- **THEN** it binds cached procedural normal and roughness maps while flat text signs opt out of surface bumps

#### Scenario: Living and biological modular props support PBR and toon modes
- **WHEN** an animal, crocodile, biological prop, or anatomy prop renders in `"pbr"` mode versus `"toon"` mode
- **THEN** it renders via `SurfaceMaterial` (`fur`, `feather`, `scales`, `stone`, `tissue`, `membrane`) in `"pbr"` mode and falls back cleanly to toon shading in `"toon"` mode

### Requirement: Automated regression check prevents stray toon-only modular 3D components
The test suite MUST verify that modular 3D object files in `remotion/three/` do not reintroduce raw `<meshToonMaterial>` outside explicitly exempted shader/fallback modules (`materials.tsx`, `Water3D.tsx`, `Crowd3D.tsx`, `Vfx3D.tsx`).

#### Scenario: Test fails if a new modular 3D prop hardcodes meshToonMaterial
- **WHEN** the test suite runs `tests/remotion/pbr-coverage.test.ts`
- **THEN** every non-exempt modular 3D component file in `remotion/three/` passes with zero raw `<meshToonMaterial` usages
