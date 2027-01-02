# Proposal

## Why

Electricity is invisible, so explainers usually rely on loose metaphors. A kit that solves the real circuit and shows current, fields and voltage consistently can make motors, the grid, batteries, home wiring and computers understandable without being wrong.

## What Changes

- Add wires, coils, magnets, cores, switches, breakers, loads, cells, boards and chips.
- Solve circuits, so brightness, current markers and breaker trips follow real values.
- Add ready-made models: electric car motor, generator, transformer, grid from plant to home, lithium-ion cell and pack, home circuit panel, and a desktop computer.
- Show computers in two layers: real component teardowns, then a simplified zoom into a chip with transistors marked illustrative.
- Lead topic for approval: **electric car motor**, because it tests coils, fields and motion together.

Existing videos do not render differently.

Depends on `explainer-kit-foundation`. Uses shafts and gears from `mechanical-explainer-kit`.

## Capabilities

### New Capabilities
- `electric-circuit-explainer`: solved circuits, home wiring, faults and breakers
- `electromagnetic-machine-explainer`: motors, generators and transformers
- `power-grid-explainer`: electricity from plant to home
- `battery-explainer`: lithium-ion cells and packs
- `computer-hardware-explainer`: computer components and a simplified look inside chips

### Modified Capabilities

None.

## Impact

- New part folders, circuit calculations in the planner, new materials (enamelled copper, laminated steel, circuit board, silicon) and style-bible colours for current, voltage and magnetic poles.
- Parts catalogue, `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, `README.md`, and `researcher` and `script-auditor` rules.
