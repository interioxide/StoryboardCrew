# Design

## Context

Built on the registry, connections and planner curves from `explainer-kit-foundation`. The engine keeps its own exact geometry there; this change extends it.

## Goals / Non-Goals

**Goals:** exact motion for everything with teeth, pistons or shafts; one blade and duct system shared by jet engines and turbines.

**Non-Goals:** airflow simulation, gear wear or noise, automatic and continuously variable gearboxes, rotary engines, anti-lock brake electronics.

## What the foundation needs first

Checked against the code as built (2026-12-26). The kit adds these, without changing how existing models or the engine draw:

| Gap | Change |
|---|---|
| A connection carries one speed to one part | Gear connections state linear equations between speeds, solved together (decision 2) |
| A part has one speed for the whole scene | Turns are integrated in closed form across each change (decision 3) |
| A pose is one turn and one shift | A pose may be a chain: spin about the own axis, then orbit with a carrier |
| Placement gives no starting angle, and connection `options` do not reach assembly | Instances get a starting angle; `options.angle` says which side a gear sits |
| Parts are drawn from boxes and cylinders only | Add an extruded outline with twist and taper (gears, blades, cams); meshing teeth are checked by their own outline test, not the box and cylinder collision check |
| Model rules see parts but not connections | Rules receive the connections too (hydraulic lines) |

## Decisions

### 1. Involute teeth, generated once per gear
Teeth use the standard involute shape from tooth count, module and pressure angle. Placement sets the starting angle so teeth fall into gaps. Helical teeth use the same outline with a twist; bevel gears scale it toward the cone tip, which is accurate enough to look right.

*Alternative:* decorative trapezoid teeth. Rejected: they visibly collide when slowed down, which engineers notice at once.

### 2. Gear rules as speed equations
`mesh`, `internal-mesh`, `bevel-mesh`, `clutch` and `collar` each add one equation between part speeds, for example `za·wa + zb·wb = 0`. A `carried` connection puts a gear on a rotating arm, and meshes with it are written relative to the arm, so planetary and differential formulas follow without rules of their own. A differential's second input is one wheel's speed. Held parts and drives add known speeds, and the small system is solved once by elimination. This reverses the foundation's "no solver" note for geared parts only. An equation that contradicts another names both paths; a part whose speed nothing decides is reported.

### 3. Selection is a timed state
A gearbox model declares its gears in `states`, and a scene switches them on a word with the existing `states` field. Each change is clutch open, collar slide, clutch close. The planner solves each selection; the renderer blends between them and integrates the blend in closed form, so nothing jumps and no curves are stored.

### 4. Blade rows from stacked sections
A blade is a few cambered sections swept from root to tip and drawn with instancing. Rotors and stators mirror each other. Internal gas flow is illustrative by definition, but marker split follows the bypass ratio.

### 5. Brakes as a small hydraulic network
All connected pistons share one pressure. Booster gain and friction come from the sheet. Line pressure, clamp force and stopping time are sheet formulas, shown only when every input is published. The disc's slowing on screen is paced to be seen (at true slow motion it would barely change within a scene) and is marked illustrative.

### 6. Engine extended by repetition
Per-cylinder poses reuse the tested single-cylinder functions with a phase offset. Repeated cylinders use instancing. Double overhead cams replace rockers with direct buckets.

## Risks / Trade-offs

- [Gear teeth or blade rows are heavy] -> Instancing, fewer points on small gears, and the benchmark run on each model.
- [Published blade counts and gear teeth are hard to find] -> Typical values with a note; ratios must be sourced.
- [A V8 is unreadable in 9:16] -> Default views show one bank or one cylinder cut, with the full engine for the opening shot.
