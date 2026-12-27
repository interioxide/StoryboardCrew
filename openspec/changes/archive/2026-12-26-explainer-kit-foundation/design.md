# Design

## Context

See proposal.md for motivation. The engine feature is about 2,500 lines. The stage, post effects, cut faces, label placement, note overlay and lens framing are reusable, but these are written for the engine only:

- `EngineScene.tsx` (610 lines) mixes shared work (cuts, camera, spotlight, characters) with engine drawing and a hard-coded -90° turn.
- `overlayContent.ts`, `annotations.ts`, `bounds.ts`, `explode.ts` and `heat.ts` use tables keyed by engine part.
- `machineSheet.ts` fixes the required values, two formulas and eleven units.
- `scriptJson.ts` allows `displayScale` 1 to 40, so nothing can be drawn smaller than life.

`remotion/` may only use `import type` from `src/`, so shared calculations stay in `remotion/lib/` and both sides use them, as today.

## Goals / Non-Goals

**Goals:**
- One scene renderer and one set of checks for the engine and every model.
- A small core that each field kit extends by registering parts and rules, without editing the core.

**Non-Goals:**
- Field parts such as gears, coils, beams and rock layers. They belong to the kit changes.
- A general physics engine, CAD import or finite-element analysis.
- 16:9 and Tagalog proofs. The layout code keeps working in 16:9, but kits are proven in English 9:16 first.

## Decisions

### 1. A separate `model.json` beside `script.json`
Scenes refer to models by name. Sizes are sheet ids, or simple products such as `{ "ref": "boltCircle", "times": 0.5 }`.

```json
{
  "version": 1,
  "models": {
    "pump": {
      "parts": [
        { "id": "body", "kind": "housing", "size": { "diameter": "bodyDiameter", "length": "bodyLength" }, "fixed": true },
        { "id": "shaft", "kind": "shaft", "size": { "diameter": "shaftDiameter", "length": "shaftLength" } }
      ],
      "connect": [{ "kind": "bearing", "from": "body.axis", "to": "shaft.middle" }],
      "drives": [{ "id": "input", "turns": "shaft", "speed": "shaftSpeed" }]
    }
  }
}
```

*Alternative:* parts inside each scene. Rejected: scenes would repeat them and could disagree.

Drafting one model per field (see `drafts.md`) added these general fields: `ends` (a part stretched between two points), `values` (quantities that are not sizes), `options`, `repeat`, `items` (named layers inside a part), `states` (named settings a scene switches on a word), and `offset`/`rise` on connections. A connection either places a part or only links two placed parts.

### 2. `scene3d.model` next to `scene3d.machine`
Both use one shared schema fragment for cuts, labels, arrows and the rest, and become the same internal "subject" in the planner. `machine` remains for the engine.

*Alternative:* `machine.type: "model"`. Rejected: calling a volcano a machine would confuse agents and authors.

### 3. A registry of part kinds and connections
A part kind supplies: size names with unit kinds, connection points, solids, bounds, collision shape, material slots, whether it stays whole in cuts, and label anchors. A connection supplies: which points it joins, the placement it causes, and the motion rule it applies. Each kit adds one folder to the registry.

### 4. Motion spreads outward from the drives, with no general solver
Start at a drive, walk the connections and apply each rule once. When a part is reached twice, the two answers must agree within a tolerance; otherwise validation fails with both paths. Closed linkages such as crank and slider, or a differential, are single connections with an exact formula.

This is deterministic, quick and gives clear errors. *Alternative:* an iterative constraint solver. Rejected: results can depend on starting values, and errors are hard to explain.

Some rules cover a whole model at once, such as solving a circuit, and cannot be walked outward from a drive. A kit registers these as model rules, run in the planner.

### 5. Calculations run in the planner, not per frame
Rules with a closed formula run per frame. Anything needing time steps or a grid is computed once in the planner and stored in the plan as sampled curves, at most 2 MB per video. Rendering stays free of extra files.

### 6. Three bases for motion
`computed` (a registered rule), `illustrative` (authored keyframes with a source) and none (an error). The planner lists the illustrative time spans so the overlay can show the note.

### 7. Collision checks use simple shapes
Each part kind declares cylinders, boxes or tubes. Checks sample the shown motion. Connections mark their own pairs as touching. This avoids a mesh-collision dependency; tight fits are covered by each rule's own tests.

### 8. Scale and stage
Lengths convert to metres on load. The planner picks a display scale that fills the frame unless the scene sets one, then a round grid step (1, 2 or 5 times a power of ten). Floor, shadow area and camera range follow the drawn size, which stays near today's, so depth precision is unaffected.

### 9. The engine moves first, protected by recorded frames
Record engine frames before any refactor, then split `EngineScene` into a shared scene and an engine subject. The engine keeps its own exact geometry and is not rebuilt from the registry. That keeps risk low, and the car engine work in the mechanical kit extends it.

### 10. Slow scenes and the never-still gate
Model scenes are engineering scenes, so the never-still gate skips them as the owner decided for the engine. To avoid lifeless scenes, validation warns when a model scene lasts over 4 seconds with nothing moving except the camera.

## Risks / Trade-offs

- [The format is too rigid for real topics] -> Group 3 describes one topic from each field on paper before the format is fixed.
- [Refactoring breaks the approved engine] -> Recorded frames and all existing engine tests must pass after each step.
- [Agents write models that look wrong but validate] -> Preview command, accuracy audit, and ready-made models as the default.
- [Render time grows with part count] -> Instancing, a warning before render, and the existing 2x limit.
- [Label placement gets crowded on wide subjects] -> The limits of 4 and 8 stay; the lead-topic approval checks the look.

## Migration Plan

No script changes are needed. `machine-sheet.json` stays at version 1; new units and fields are additions. To roll back, revert the change; no stored data is converted.
