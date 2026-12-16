# watercraft-illustrations Delta Specification

## ADDED Requirements

### Requirement: Permanent fixed roof anatomy on the Joseon turtle ship (Geobukseon)
The procedural `turtle-ship` prop (`remotion/three/Watercraft3D.tsx`, `remotion/lib/vehicleScale.ts`) SHALL model its arched, iron-spiked wooden plank roof as a **permanent, fixed structural cover** enclosed by fore and aft timber bulkheads over the gunners and rowers (never a removable roof and never an open walkable floor). Its `VEHICLE_SCALE_TABLE` entry SHALL declare `roofEnclosed: true` (or zero open walkable central deck) so boarders cannot be staged inside or standing through the sloped carapace.

#### Scenario: Turtle ship renders a solid permanent spiked roof from all viewing angles
- **WHEN** a scene renders `type: "turtle-ship"` from broadside, bow-quarter (`raking-bow`), or elevated (`diagonal-sweep`) cameras
- **THEN** the arched wooden plank roof, fore/aft gable bulkheads, timber ribs, iron boarding spikes, 11 gunports per side, and bow dragon head render continuously with no disappearing panels or hollow gaps

### Requirement: Tapered hull-anchored oar geometry across all oared historical warships
For every oared warship (`turtle-ship`, `panokseon`, `atakebune`), each oar shaft's root position along the hull MUST be computed from `sampleHullBeam(style, L, B, ox, s)` such that the inboard butt penetrates at least `0.35u` inside the hull wall at every longitudinal station `ox` (including tapered bow and stern stations), eliminating detached floating oars.

#### Scenario: Oars near tapered bow and stern stations remain anchored inside the hull
- **WHEN** a `panokseon`, `turtle-ship`, or `atakebune` is viewed from a low 3/4 or close-up angle along the waterline
- **THEN** every oar shaft extends continuously out of the hull wall into the water with zero visible air gap between the oar and the hull
