# Design

## Context

Built on `explainer-kit-foundation`, with water from the civil kit. As built, a kit adds: parts in `remotion/lib/model/`, a calculation module, a model block in the model file (as `dam`, `tbm`), a view setting in `script.json`, figures and formulas in `machine-sheet.json`, and ready-made models in `config/model-library/`. The existing maps have coastlines and borders but no seafloor depth. Land and rock are continuous surfaces rather than joined parts, so this kit adds one new kind of shape: the layered block.

## Goals / Non-Goals

**Goals:** one layered block used by all topics; correct order, direction and arrival times.

**Non-Goals:** fluid simulation, forecasting, mineral or fossil topics, weather and climate, detailed real terrain for every place on Earth.

## Decisions

### 1. Layered blocks from stacked profiles
Each layer boundary is a height profile along the block, carried straight back through its depth; a layer is the solid between two profiles, built as one of the shared extruded shapes. The front face is the cut face, drawn with the rock's pattern. Folds and faults move the profile points, so layers cannot cross or tear.

*Changed 2026-12-27 from height grids:* the engine as built already draws, frames and labels extruded outlines. Land therefore varies left to right only, not front to back. Radially shaped volcanoes use the shared turned shapes.

*Alternative:* free-form volumes. Rejected: slow, and layers can cross.

### 2. Faults split the block
A fault divides the block into two solids along a plane. All layers on one side move by one slip vector, which makes equal offsets automatic.

### 3. Real places use bundled heights only where needed
Licence confirmed 2026-12-27: NOAA ETOPO 2022 is dedicated to the public domain under CC0 1.0 (https://www.ngdc.noaa.gov/metadata/published/NOAA/NESDIS/NGDC/MGG/DEM/iso/xml/etopo_2022.xml). Cite as NOAA National Centers for Environmental Information, DOI 10.25921/fd45-gt74. A third-of-a-degree grid is 1080 by 540 cells, about 1.2 MB as 16-bit heights.

Most blocks use simple shapes set by sheet sizes. For tsunami travel, ship a coarse global height grid derived from NOAA's ETOPO data, expected to be public domain. The licence is confirmed and logged before the file is added. The target is at most 5 MB, about one third of a degree per cell.

*Alternative:* fetch heights when needed. Rejected: rendering must be offline.

### 4. Tsunami arrival in the planner
Travel time spreads outward over the depth grid with speed from depth, once per video, and is stored as contour lines. Open-ocean arrivals only: a coarse grid is unreliable near the coast, so coastal times are shown only when sourced.

### 5. Seismic waves
P and S waves spread as spheres at constant sheet speeds, for distances up to about 500 km. Global paths that bend through the Earth are illustrative.

### 6. Eruptions and floods are illustrative effects
Plumes, lava and flooding use the existing particle and flow effects with sourced sizes. They always carry the note.

### 7. Time readout
A shared readout covers seconds to millions of years and takes its span from the sheet.

### 8. Map hand-off
The map scene ends framed on a location; the block scene opens with the same direction and a matching move. It joins two scenes rather than putting maps and blocks in one renderer.

### 9. Vertical exaggeration
Real landscapes look flat at true scale. Ready-made models suggest a factor, and the foundation's exaggeration note always shows it.

## Risks / Trade-offs

- [Blocks look like plastic cake] -> Rock patterns, uneven surfaces and vegetation from the existing landscape set; the lead-topic stills test this.
- [Arrival times are off on a coarse grid] -> Test against a published event and limit to open ocean.
- [The data licence is not what we expect] -> Confirm first; if unsuitable, pick another public-domain grid or limit tsunami maps to sourced arrival lines.
- [Disaster topics cause fear or misinformation] -> No-prediction and official-advice rules in the script audit.
