# three-pbr-shading Specification

## Purpose

Controls physically-based 3D shading, surface material differentiation, lighting contrast, ink outline weight, grounded contact shadows, and beveled procedural edges for Three.js scenes via channel style-bible render flags while preserving CPU-only offline rendering and backward-compatible toon rendering.

## Requirements

### Requirement: Style-bible 3D shading flags
The style-bible configuration (`channels/<id>/style_bible.yaml`) SHALL support 3D visual-fidelity flags under `render_flags` (`shading_mode`, `ink_outlines`, and `contact_shadows`) with safe defaults when omitted from older channel files.

#### Scenario: Default 3D render flags applied when omitted
- **WHEN** a channel `style_bible.yaml` does not specify `shading_mode`, `ink_outlines`, or `contact_shadows`
- **THEN** the style-bible loader fills in `shading_mode: "pbr"`, `ink_outlines: "subtle"`, and `contact_shadows: true`

#### Scenario: Invalid shading flag rejected during validation
- **WHEN** a channel `style_bible.yaml` sets `shading_mode` to an unsupported value or `ink_outlines` to an unsupported value
- **THEN** channel validation fails with a clear schema error naming the invalid field

### Requirement: Physically-based 3D surface shading
When `shading_mode` is `"pbr"`, 3D world geometry (environments, furniture, dressing, props, and set pieces) SHALL render with physically-based materials whose roughness, metalness, and procedural surface detail (bump/roughness variation) visually distinguish material classes such as wood, stone, metal, glass, fabric, foliage, and matte plaster. When `shading_mode` is `"toon"`, the renderer SHALL preserve the legacy 3-band cel-shaded look.

#### Scenario: PBR mode differentiates surface materials
- **WHEN** a 3D scene containing wood, metal, glass, and matte plaster surfaces renders with `shading_mode: "pbr"`
- **THEN** metallic and glass surfaces exhibit specular reflection from the offline environment map while wood and plaster exhibit distinct satin and matte shading with surface relief

#### Scenario: Legacy toon mode remains selectable
- **WHEN** a channel configures `shading_mode: "toon"`
- **THEN** 3D world geometry renders with the 3-band toon shading ramp without requiring script changes

### Requirement: PBR-calibrated lighting and offline IBL
When `shading_mode` is `"pbr"`, each lighting mood (`day`, `golden`, `night`, `dramatic`, `noir`) SHALL adjust ambient wash and offline image-based lighting (`envIntensity`) so 3D objects show clear form separation, shadow depth, and rim separation without requiring external HDRI downloads at render time.

#### Scenario: PBR lighting preserves contrast without network calls
- **WHEN** a 3D scene renders offline in `"pbr"` mode across any lighting preset
- **THEN** the offline procedural environment map supplies IBL reflections at PBR-calibrated intensity and directional key/rim lights create visible form shading without any network requests

### Requirement: Configurable 3D ink outlines
3D world ink outlines SHALL respond to the channel's `ink_outlines` flag (`"off"`, `"subtle"`, or `"toon"`) while 2D articulated characters retain their illustrated line work from `channels/<id>/style_bible.yaml`.

#### Scenario: Subtle outlines reduce visual clutter on 3D props
- **WHEN** `ink_outlines` is `"subtle"`
- **THEN** 3D props and furniture omit thick inverted-hull silhouettes and render only light, low-contrast crease accents while 2D characters keep their full illustrated outlines

#### Scenario: Outlines disabled on 3D world geometry
- **WHEN** `ink_outlines` is `"off"`
- **THEN** 3D world geometry renders without ink hulls or crease overlays

#### Scenario: Legacy toon outlines preserved
- **WHEN** `ink_outlines` is `"toon"`
- **THEN** 3D props and environments render with the full inverted-hull silhouette and crease lines

### Requirement: Grounded contact shadows
When `contact_shadows` is enabled, grounded 3D furniture, floor-resting props, set pieces, and characters SHALL cast a soft deterministic contact shadow where they meet the floor or tabletop so objects read as physically resting on surfaces rather than floating.

#### Scenario: Floor and tabletop objects show grounded contact shadows
- **WHEN** a scene renders with `contact_shadows: true`
- **THEN** grounded furniture, tabletop items, and characters display soft radial contact darkening underneath their base that stays deterministic across out-of-order frame renders

#### Scenario: Contact shadows can be toggled off
- **WHEN** a scene renders with `contact_shadows: false`
- **THEN** no contact-shadow decals are added to the scene

### Requirement: Beveled procedural furniture and box edges
Common procedural furniture and beveled box set pieces SHALL render with chamfered or rounded edges when `shading_mode` is `"pbr"` so light catches object edges and silhouettes read clearly as solid 3D forms.

#### Scenario: Procedural desk and furniture catch edge highlights
- **WHEN** procedural furniture (such as desks, tables, counters, and cabinets) renders in `"pbr"` mode
- **THEN** primary slab and body edges are beveled rather than razor-sharp 90-degree corners, allowing directional and IBL light to define object boundaries
