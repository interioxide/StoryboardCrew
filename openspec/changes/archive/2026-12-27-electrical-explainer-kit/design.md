# Design

## Context

Built on `explainer-kit-foundation`. Most electrical behaviour is a calculation shown through colour, markers and light, not visible motion.

As built (checked 2026-12-27), the kit can reuse: model states switched on spoken words, `highlight` for picking out stages in order, `loadPath`, marker-only `stream` parts, the `exaggerate` factor, sheet formulas (as for wind power) and the electrical sheet units (V, A, Ω, Hz, Ah, W). Two limits matter here:

- Model rules can be registered and are tested, but the planner does not call them, and they cannot see states. Circuits are solved per state instead.
- A scene shows one model, and the shown speed follows its fastest drive. There is no zoom from one model into another.

## Goals / Non-Goals

**Goals:** one circuit calculation shared by home wiring, the grid and battery loads; one coil and field system shared by motors, generators and transformers.

**Non-Goals:** switching transients, field simulation, radio, logic-gate simulation, named commercial products, and wiring instructions.

## Decisions

### 1. Circuit calculation: nodal analysis in the planner
It runs where gear selections are already solved, once for each state a scene switches to. The model-rule hook cannot see states or wiring, so it is not used. Direct current uses real numbers; alternating current uses complex numbers at one frequency. Switches, faults and trips split a scene into spans, and each span is solved once. Circuits are small (under about 50 nodes), so a direct solve needs no dependency.

*Alternative:* authored currents. Rejected: they break silently when a load changes.

### 2. Breaker model
Two rules from the sheet: an instant trip above a multiple of the rating, and a slower trip that shortens as overload grows. Trip time scaling uses the foundation's time note.

### 3. One colour language
The style bible gets fixed colours for live, neutral, earth, current markers, north and south poles, and positive and negative charge. Regional wire colours apply only to insulation in home scenes. Shape and movement repeat the meaning, as the heat and flow rules already require.

Field speed and induction rotor speed are sheet formulas (from frequency, poles and slip), so drives, labels and checks share one figure.

### 4. Field from phase currents
The field angle is the vector sum of the three phase currents. Permanent-magnet rotors lock to it with a load angle; induction rotors integrate slip. Field lines come from simple pole pairs, traced once in the planner.

### 5. Battery particles
A fixed set of ions is assigned positions between electrodes according to charge level. This guarantees the count never changes.

### 6. Computer layers are separate models
Desktop, component and chip are three linked models, and the camera move between them is a declared scale change. The move between models is new work (task 6.3); each side of it states its own scale. Standard sizes (board, memory, drive) are built-in values with sources. Transistors use one repeated generic cell.

### 7. Heavy detail
Boards draw small components with instancing and printed detail as generated textures. The windings of large coils use simplified turn counts.

## Risks / Trade-offs

- [Viewers read markers as electrons racing] -> A legend note, checked by the script audit.
- [Wrong or unsafe home advice] -> Explain-only rule, regional sources, and the audit check.
- [Chip pictures suggest a real layout] -> Illustrative note at that layer.
- [Trademarks on hardware] -> Generic parts with no logos.
