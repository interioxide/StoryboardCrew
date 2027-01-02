# Spec Delta

## ADDED Requirements

### Requirement: Culinary and small-object PBR surface kinds
In `"pbr"` shading mode, the renderer SHALL provide deterministic, cached procedural PBR texture bundles (albedo variation, tangent-space normal, and roughness maps) for culinary and small-object material kinds (`terracotta`, `ceramic-glazed`, `wicker`, `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, and `brushed-metal`) tuned for close-up (`CU`/`ECU`) readability without render-time network calls.

#### Scenario: Food and cookware materials display micro-scale tactile relief
- **WHEN** a small object or food `setPiece` uses a culinary PBR material kind (such as `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, `terracotta`, `ceramic-glazed`, `wicker`, or `brushed-metal`) in `"pbr"` mode
- **THEN** the material binds cached procedural albedo-variation, normal, and roughness maps whose surface grain, weave, porous clay, or glossy glaze is visibly distinct at close-up camera distance

#### Scenario: Glossy glazes and sauces catch tight specular highlights
- **WHEN** a vessel or food part uses `ceramic-glazed` or `food-sauce` in `"pbr"` mode
- **THEN** the material uses low roughness with clear specular response while matte foods (`food-grain`, `food-baked`, `terracotta`) maintain higher diffuse roughness

#### Scenario: Legacy toon mode degrades cleanly for new surface kinds
- **WHEN** a channel sets `render_flags.shading_mode` to `"toon"` and a scene uses any new culinary or small-object material kind
- **THEN** the material falls back cleanly to cel-shaded toon rendering using the part's base color without errors
