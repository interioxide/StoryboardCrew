# Proposal

## Why

The four-stroke engine is the only mechanical subject today. The most-watched mechanical topics (gearboxes, jet engines, turbines, brakes, car engines) share a small set of parts that can be built once on the model foundation.

## What Changes

- Add gears, bearings, clutches, differentials, blades, ducts, pistons, hoses and discs, with the rules that move them.
- Add ready-made models: manual gearbox with differential, turbofan jet engine, wind turbine, steam turbine, hydraulic disc brake, and car engines.
- Extend the four-stroke engine to several cylinders, overhead cams, water cooling and diesel.
- Lead topic for approval: **gearbox and differential**, because every motion in it can be computed exactly.

Existing videos do not render differently. Single-cylinder engine scenes keep their fields and look.

Depends on `explainer-kit-foundation`.

## Capabilities

### New Capabilities
- `gear-train-explainer`: gears, gearboxes, clutches and differentials
- `turbomachinery-explainer`: jet engines, wind turbines and steam turbines
- `hydraulic-explainer`: fluid pressure, pistons and disc brakes
- `multi-cylinder-engine`: car engines with several cylinders

### Modified Capabilities

None. `four-stroke-engine` keeps its requirements for the single-cylinder machine.

## Impact

- New part folders in the model registry, new formulas and ready-made models.
- `remotion/lib/engineering/` engine kinematics and geometry gain cylinder count and layout.
- Parts catalogue, `docs/SCRIPT_SYNTAX.md`, `README.md`, `researcher` and `script-auditor` rules.
