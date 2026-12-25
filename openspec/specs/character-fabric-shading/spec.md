# character-fabric-shading Specification

## Purpose

Defines per-garment PBR surface finishes (`fabric`, `leather`, `metal`, `silk`), sculpted lapels/collars with under-layer shadows, and directional torso core-shadow and fabric-fold shading so 2D clothing integrates naturally with PBR 3D lighting.

## Requirements

### Requirement: Per-garment PBR surface finish differentiation
2D clothing primitives MUST support distinct surface finishes (`fabric`, `leather`, `metal`, `silk`) so metallic armor, buckles, crowns, and medallions exhibit low roughness and metallic reflection under scene IBL while cloth stays soft matte.

#### Scenario: Metallic armor and buckles reflect differently from cotton clothing
- **WHEN** a character renders with metallic elements (`cuirass`, `samurai-do`, `pauldron`, `greaves`, belt buckle, `medallion`) alongside matte cloth (`shirt`, `trousers`, `robe`)
- **THEN** metallic parts use low-roughness, high-metalness material parameters while cloth parts use high-roughness, zero-metalness matte parameters

### Requirement: Sculpted garment trim and under-layer shadows
Tailored lapels, collars, and `filipiniana` butterfly sleeves MUST render as sculpted polygon shapes with subtle darkened under-layer shadows beneath lapels, collars, and belts rather than flat rectangular bars.

#### Scenario: Blazer lapel and belt cast subtle under-layer shadow
- **WHEN** a character renders with a `blazer`, `coat`, or belted garment in `front` or `three-quarter` view
- **THEN** notched lapels and belt edges include a thin darkened under-shadow accent that separates layered fabrics

### Requirement: Directional torso core-shadow and fabric folds
2D torsos across `front`, `three-quarter`, `side`, and `back` views MUST include a subtle directional core-shadow band on the side opposite the key light plus soft waist/armpit crease accents to convey cylindrical form.

#### Scenario: Torso shows directional shading matching scene key light
- **WHEN** a character renders under any scene lighting mood in `front`, `three-quarter`, `side`, or `back` view
- **THEN** the shadow side of the torso displays a subtle darkened core-shadow band and soft fabric crease accents without breaking the crisp 2D silhouette
