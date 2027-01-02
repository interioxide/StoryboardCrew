# badges-and-seals Specification

## Purpose

Provides physically lit, embossed 3D government/organization seals with expanded heraldic and wax-stamp motifs, alongside role-authentic multi-silhouette character badges, while preserving offline deterministic CPU rendering and full backward compatibility.

## Requirements

### Requirement: PBR-lit embossed 3D seal faces and sculpted bezel
In PBR shading mode, a `seal` set-piece part SHALL render its front and back faces with a physically lit metallic/glazed material paired with an embossed relief bump map and a raised 3D metallic rim bezel, rather than an unlit flat sticker.

#### Scenario: Seal responds to 3D scene lighting in PBR mode
- **WHEN** a `seal` part renders in PBR mode under `golden`, `night`, or `dramatic` lighting
- **THEN** the seal face and sculpted rim catch directional key/rim lights, shadows, and environment reflections with embossed relief depth

#### Scenario: Legacy toon mode keeps flat illustrated seal face
- **WHEN** a channel's `style_bible.yaml` sets `shading_mode: "toon"`
- **THEN** the seal face renders with flat illustrated shading compatible with cel-shaded scenes

### Requirement: Expanded heraldic and wax seal motifs with auto-fitted typography
The `seal` part schema and texture generator SHALL support the heraldic and historical motifs `bsp`, `eagle`, `scales`, `globe`, `star-wreath`, `bank`, `crown`, `cross-keys`, `shield`, `sun-rays`, `torch`, `anchor`, and `wax`, and SHALL scale curved legend typography so long titles fit cleanly without overlapping flanking stars.

#### Scenario: Historical wax seal renders with organic stamped appearance
- **WHEN** a `seal` part specifies `sealMotif: "wax"`
- **THEN** the seal renders with a matte-satin wax finish and scalloped stamped rim suited for royal decrees, treaties, and historical documents

#### Scenario: Long institution title fits cleanly on the legend ring
- **WHEN** a `seal` part specifies a 24-character `text` title alongside a `sealSubtitle`
- **THEN** the curved top and bottom legends auto-fit within their arcs without colliding with the flanking star dividers

### Requirement: Multi-silhouette and motif-aware character badges
Character `badge` accessories SHALL support optional `badgeShape` (`round`, `shield`, `star`, `ribbon-medal`, `id-card`, `lapel-pin`) and `badgeMotif` (`star`, `eagle`, `scales`, `cross`, `sun`, `crown`, `stripes`, `press`, `medical`) fields, defaulting to `round` and `star` when omitted.

#### Scenario: Police or military character renders a shield or ribbon medal
- **WHEN** a character accessory specifies `style: "badge"` with `badgeShape: "shield"` or `badgeShape: "ribbon-medal"`
- **THEN** the character's chest renders the corresponding heraldic shield or ribbon-bar medal silhouette with crisp enamel and metallic bevel detail

#### Scenario: Existing scripts without badgeShape or badgeMotif remain compatible
- **WHEN** a character accessory specifies `style: "badge"` without `badgeShape` or `badgeMotif`
- **THEN** the schema validates cleanly and renders the upgraded high-resolution round star badge
