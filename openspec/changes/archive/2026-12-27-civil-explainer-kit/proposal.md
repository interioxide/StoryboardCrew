# Proposal

## Why

Bridges, dams, towers and tunnels are popular because people wonder why they stay up. Ordinary scenes can show them as scenery but cannot show how load travels through them. A civil kit that solves the forces can.

## What Changes

- Add beams, columns, slabs, cables, foundations, walls, roofs, soil and water bodies.
- Compute how load travels, and show pulling, pushing and bending with computed colours and arrows.
- Add ready-made models: suspension bridge, dam with spillway and powerhouse, house, multi-storey building, skyscraper with damper, and tunnel boring machine.
- Show construction in order.
- Lead topic for approval: **suspension bridge**, because it tests large scale and load paths together.

Existing videos do not render differently. The scenery bridges and buildings in ordinary scenes are untouched.

Depends on `explainer-kit-foundation`. Uses turbines from `mechanical-explainer-kit` for dams and home circuits from `electrical-explainer-kit` for houses.

## Capabilities

### New Capabilities
- `structural-load-explainer`: loads, supports, member forces and construction order
- `bridge-explainer`: suspension bridges
- `dam-explainer`: dams, water pressure, spillways and hydropower
- `building-explainer`: houses, buildings and skyscrapers, including earthquakes
- `tunnel-boring-explainer`: tunnel boring machines

### Modified Capabilities

None.

## Impact

- New part folders, frame, cable and sway calculations in the planner, new materials (concrete, reinforcing steel, brick, timber, glass, soil, water).
- Parts catalogue, `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, `README.md`, and `researcher` and `script-auditor` rules.
