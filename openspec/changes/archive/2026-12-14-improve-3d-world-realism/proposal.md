# Proposal

## Why

The 3D world pipeline currently renders natural environments, water, skies, houses, and common props with low-polygon primitives (`coneGeometry` mountains, `sphereGeometry` hills and unlit clouds, `dodecahedronGeometry` foliage and boulders, 4-sided pyramid house roofs), toon-only water even in PBR mode, and mostly flat `kind="matte"` surfaces without normal or roughness variation. Upgrading the procedural texture engine, terrain/water/sky geometry, architectural materials, and common prop surfaces will give every 3D scene tactile, richly detailed, realistic visuals while remaining 100% offline, deterministic, and fast on CPU-only renders.

## What Changes

- **Procedural PBR texture & noise engine:** Introduce a deterministic, zero-dependency 2D noise module (value noise, fBm, ridged multifractal, Worley/cellular) and generate cached tangent-space normal maps, paired roughness maps, and multi-tone albedo textures (rock, bark, roof tiles/shingles, stucco, brick, weathered asphalt, sand, snow, foliage, water ripples, foam). Add `normalMap`/`normalScale` support to `SurfaceMaterial` and break up large ground-plane tiling with macro variation.
- **Mountains & hills:** Replace stacked 6-sided cones and smooth hemispheres in `MountainRange3D` with ridged-noise and fBm heightfield meshes featuring elevation- and slope-driven vertex shading (stratified rock cliffs, grassy/forested slopes, snowlines), rock normal maps, and multi-band atmospheric valley mist.
- **Clouds & sky:** Replace 3-sphere unlit inked clouds with sculpted multi-puff cumulus clusters shaded by scene lighting mood (sunlit tops, cool undersides, soft edges), add high-altitude wispy cirrus streaks, and enrich the sky dome with sun-aligned atmospheric horizon glow.
- **Ocean & rivers:** Upgrade `Water3D` to use reflective PBR/Physical water in `"pbr"` mode with dual scrolling procedural normal maps, shallow-to-deep shoreline color gradients, and organic Worley-noise scalloped shoreline foam. Differentiate `river-bank` from `ocean-front` with directional downstream flow, calmer ripples, and natural sloped embankments with stones and reeds instead of a boxy curb.
- **Houses, buildings & roads:** Upgrade residential houses, `backdrop="town"`, and hero `house`/`building` props with real pitched gable/hip roofs, procedural roof-tile/shingle and weathered wall textures (stucco, brick, siding, thatch), recessed PBR reflective windows with interior depth/night glow, and weathered asphalt textures on road strips.
- **Trees, rocks, islands & common 3D props:** Replace flat-shaded foliage blobs, smooth pine cones, raw dodecahedron boulders, and the cylinder-and-cone `island` prop with bark-textured trunks, noise-displaced multi-cluster canopies with baked vertex AO, moss-tinted sculpted rocks, a sculpted beach-and-ridge island, and proper PBR material `kind`s (`wood`, `metal`, `stone`, `fabric`, `foliage`) across `Environments.tsx` and `Props3D.tsx`.

## Capabilities

### New Capabilities
- `procedural-pbr-textures`: Deterministic offline noise synthesis, cached tangent-space normal/roughness/albedo maps, `SurfaceMaterial` normal-map support, and ground-plane anti-tiling macro variation.
- `natural-landscapes-and-water`: Noise-displaced mountains and hills with slope/elevation shading, mood-lit multi-puff clouds and layered sky, reflective PBR oceans with organic shoreline foam, and directional rivers with natural embankments.
- `world-foliage-and-props`: Sculpted bark/canopy trees with vertex AO, noise-displaced moss-tinted rocks, sculpted island geometry, and physically-based material assignments on common 3D props.

### Modified Capabilities
- `infrastructure-and-roads`: Extend procedural houses, town buildings, city blocks, and outdoor roads with pitched gable/hip roof geometry, procedural architectural wall/roof/asphalt textures, and reflective recessed windows.

## Impact

- **Existing videos:** **Yes, existing videos will render differently when re-rendered** — all outdoor scenes, mountains, hills, clouds, oceans, rivers, houses, trees, rocks, roads, and common props gain realistic procedural textures, normal/roughness shading, and sculpted silhouettes while preserving camera framing, footprints, collision bounds, and `script.json` compatibility (zero schema breaking changes). Legacy `"toon"` mode remains supported as a fallback.
- **Affected code:** `remotion/lib/noise.ts` (new), `remotion/lib/terrain3d.ts` (new), `remotion/lib/materials.ts`, `remotion/three/textures.ts`, `remotion/three/materials.tsx`, `remotion/three/Water3D.tsx`, `remotion/three/Environments.tsx`, `remotion/three/Props3D.tsx`, plus unit tests in `tests/remotion/`.
- **Performance & constraints:** All textures and geometries are deterministically generated and cached once per key, keeping CPU-only render times fast and requiring zero paid APIs or render-time network calls.
