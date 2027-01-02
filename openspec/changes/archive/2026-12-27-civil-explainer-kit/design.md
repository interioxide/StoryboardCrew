# Design

## Context

Built on `explainer-kit-foundation`. These subjects are the largest so far and mostly stand still, so load, water, construction and sway supply the motion.

## Goals / Non-Goals

**Goals:** one small force calculation shared by bridges and buildings; one water body shared by dams and, later, the geology kit.

**Non-Goals:** design-code checks, finite-element analysis, wind-tunnel behaviour, roads and railways as topics, other bridge types beyond those the parts happen to allow.

## Decisions

### 1. Two-dimensional frame calculation
Structures are solved as flat frames with pins, beams and supports. This covers trusses, decks, portal frames and floors. A tower's or bridge's depth is repeated visually. The calculation is a pure function of the load's position and is small enough to run where the frame is drawn, so no curves are stored and the foundation's model-rule hook is not used (as built in the electrical kit).

*Alternative:* full 3D or finite elements. Rejected: large effort for differences viewers cannot see.

### 2. Suspension cable by formula
A parabola under even deck load, with horizontal tension from load, span and sag. A moving truck adds to hanger forces nearby through the stiffening deck and is small beside the deck's weight, so the cable shape stays fixed and the scene says it is simplified.

### 3. Sway as stacked floors
Each floor is one mass on a spring and damper, stepped in time in the planner and stored as curves. A tuned mass damper is one more mass. Ground motion is either a simple wave or a public-domain recording kept in the repository and logged as an asset.

### 4. Dams by hydrostatics
Pressure rises evenly with depth. Gravity dams get sliding and tipping checks. The arch shows direction of force only, because its amounts need more than this kit computes; they stay illustrative.

### 5. Layers and construction as one ordering
Parts declare what they rest on. That gives construction order, peeling order and exploded order from the same information.

### 6. Houses reuse the electrical kit
House wiring is the home circuit model placed inside the walls. Plumbing uses pipes and flow from the foundation.

### 7. Two views per large subject
Each ready-made model has an overall view and at least one close-up detail (cable saddle, dam gate, wall corner, cutterhead), because small parts vanish in 9:16.

### 8. Built on the earlier kits
Parts register in the shared catalogue, figures come from `machine-sheet.json` (formula `cableTension`), ready-made models live in `config/model-library/`, and close-ups use the camera `zoom` added by the electrical kit. New and shared: `forces` and `build` on a model view, `restsOn` and `temporary` on parts, and a `<part>.under` end point. Cables and hangers are too thin to see at true size, so they are drawn thicker and the scene says so.

## Risks / Trade-offs

- [A long bridge is a thin strip in 9:16] -> Default to views along the deck and tower close-ups; the lead-topic approval tests this first.
- [Building stiffness and damping are rarely published] -> Typical values with a note; no sway number is shown unless sourced.
- [Simplified results taken as engineering advice] -> On-screen note and audit rule.
- [Facade and frame detail is heavy] -> Instancing and the 2x benchmark.
