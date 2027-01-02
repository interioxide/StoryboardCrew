# Proposal

## Why

Earthquakes, volcanoes, tsunamis and sinkholes are among the most-watched science topics, but today only flat and globe maps can show the Earth. Viewers need to see underground, across thousands of kilometres and millions of years.

## What Changes

- Add cut-away terrain blocks with rock layers, folds, faults, magma and groundwater.
- Compute what has a formula: earthquake wave arrival, tsunami speed, arrival and growth, and volumes. Slow processes are sourced and marked illustrative.
- Add ready-made models: plate boundaries, fault types, volcano types, tsunami, river valley, cave and sinkhole.
- Link a terrain block to its place on the existing maps.
- Add a coarse public-domain land and seafloor height grid to the repository for tsunami travel.
- Lead topic for approval: **plates and earthquakes**, because every other topic uses its terrain block.

Existing videos do not render differently. Existing map scenes keep their look.

Depends on `explainer-kit-foundation`. Uses water from `civil-explainer-kit`.

## Capabilities

### New Capabilities
- `terrain-block-explainer`: terrain blocks, rock layers, geologic time and links to maps
- `earthquake-explainer`: plates, faults and seismic waves
- `volcano-explainer`: magma, eruptions and volcano types
- `tsunami-explainer`: tsunami start, travel and arrival
- `erosion-explainer`: rivers, caves, sinkholes and groundwater

### Modified Capabilities

None.

## Impact

- New part folder, height-field surfaces and layer solids, planner grids, new rock, magma, ash and water materials.
- One new data asset logged in `assets/LICENSES.csv`, bundled so that rendering stays offline.
- `remotion/maps/` gains a hand-off to a terrain block.
- Parts catalogue, `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, `README.md`, and `researcher`, `script-auditor` and `visual-auditor` rules.
