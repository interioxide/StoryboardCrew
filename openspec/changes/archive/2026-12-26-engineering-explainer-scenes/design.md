# Design

## Context

Motivation, owner decisions and scope are in [`proposal.md`](./proposal.md); required behaviour is in [`specs/`](./specs/).

Facts about today's renderer that shape this design:

- `PostFx.tsx` builds an `EffectComposer` with the default render target: no stencil buffer and no multisampling. `WebGLRenderer` in three 0.187 also defaults to `stencil: false`. Stencil cut faces would not draw, and thin edges shimmer.
- `GTAOPass` and `BokehPass` render the scene with one `overrideMaterial`. Per-part clipping planes are ignored, so both passes still see a housing that has been cut away.
- `Environments.tsx` applies fog from 16 to 46 units in ordinary scenes. A narrow lens moves the camera about 3x further back, into that fog.
- Tone mapping is ACES and `Scene3D.tsx` lays a mood colour grade over the frame. Both shift colours away from any legend.
- `Inked.tsx` builds outline meshes separately from the part's own material.
- `materials.ts` has one plain `metal` preset plus `brushed-metal`.
- `set-piece` parts have no parent-child links and a 12-part limit.

## Goals / Non-Goals

**Goals**
- One engine that is correct in geometry, motion, timing and labels, and that the owner approves by eye.
- Accuracy rules that run in Node during `npm run validate`, before any render.
- A structure that later machines reuse without changing scripts already written.

**Non-Goals**
- Combustion, fluid or stress simulation.
- A general CAD system, or cutting arbitrary `.glb` models.
- Everything listed under "Not included" in the proposal.

## Decisions

### 1. A machine is its own scene item, not a set piece
`scene3d.machine` names a built-in machine and says what to show:

```json
{
  "enclosure": { "type": "engineering" },
  "machine": {
    "type": "four-stroke-engine",
    "displayScale": 6,
    "motion": { "startDeg": 0, "shownRpm": 20, "atWord": 0 },
    "cut": { "parts": ["cylinder-block", "cylinder-head"], "axis": "z", "at": 0, "atWord": 4 },
    "labels": [
      { "part": "connecting-rod", "text": "Connecting rod", "atWord": 7 },
      { "part": "piston", "value": "bore", "atWord": 11, "untilWord": 18 }
    ]
  }
}
```

*Alternative:* raise the set-piece limit to 24 and let authors place parts. Rejected: accuracy would depend on hand-typed coordinates, linkages need parent-child joints, and set-piece changes risk existing videos.

### 2. The fact sheet is the only source of numbers
`videos/<channel>/<slug>/machine-sheet.json` holds the machine's values. Each entry has a `value`, `unit` and `basis`:

- `sourced`: needs a full page URL that also appears in `research.md`.
- `derived`: names a built-in formula; code computes it, so it has no typed value.
- `typical`: rod length, valve and spark angles only, when nothing is published. Needs a general source and a note, is never shown as a number, and puts a "typical timing" note on screen.
- `illustrative`: allowed for shape only (for example a fillet size, valve diameter or valve lift). It can never be shown as a value.

`src/script/machineSheet.ts` parses it. `plan.ts` copies resolved values into the plan, so rendering reads no extra files. A tested sample sheet lives in `tests/fixtures/`.

### 3. Every pose is a pure function of crank angle
`remotion/lib/engineering/` computes the crank angle from the frame number, then every part's pose from that angle. Nothing accumulates between frames, so any frame can render alone.

Convention: 0° is top dead centre at the start of the power stroke. Power is 0–180°, exhaust 180–360°, intake 360–540°, compression 540–720°.

- Crank radius `r = stroke / 2`; rod length `l` is centre to centre.
- Piston-pin height above the crank centre: `r·cos θ + √(l² − r²·sin² θ)`.
- Rod angle: `asin((r / l)·sin θ)`.
- Camshaft angle: `θ / 2`.
- Valve lift: a smooth curve through the sourced opening angle, closing angle and maximum lift.
- Rocker arms: each pivots on a fixed shaft, tipped by `asin(lift / valve arm)`. The cam outline is generated from the same lift curve scaled by cam arm / valve arm, so cam, rocker and valve always touch. Arm lengths are drawing dimensions, never shown as numbers.
- Spring length: installed length minus valve lift. Coils are re-posed in the vertex shader; the end coils stay flat on their seats.
- Displacement: `π/4 · bore² · stroke`.

### 4. Start with a single-cylinder overhead-cam engine
It shows every part once, reads clearly in 9:16, and has a short valve train: one camshaft working two rocker arms. The researcher picks a real engine with published bore, stroke, rod length and valve timing. If no overhead-cam engine has all four, stop and ask the owner rather than estimate.

*Alternative:* inline-four. Rejected for the proof: more parts hide the mechanism and add render cost.

### 5. Cut faces: stencil caps, with cut-aware passes
In engineering scenes that declare a cut, create the renderer and composer target with stencil buffers. Each cut part gets its clipping plane on its surface material, its ink outline and its shadow, plus a hatched cap of its own. All engine shapes must be closed solids, which a unit test checks.

Depth of field is off in engineering scenes: it ignores cuts and technical views should be sharp throughout. Crevice shading must respect cuts. The spike (task 1.2) compares:

- **A:** a GTAO pass whose normal and depth step draws cut parts with their own clipped material.
- **B:** crevice shading baked into vertex colours, which `SurfaceMaterial` already supports through `aoVertexColors`.

Pick the better-looking one that fits the budget.

*Alternative:* boolean mesh cutting. Rejected: it adds a dependency and recomputes geometry on every sweep frame.

### 6. Colour that matches the legend
The engineering stage uses `NeutralToneMapping` at exposure 1, a neutral light mood and no colour grade. Heat and flow colours are unlit. The legend is drawn from the same colour stops as the scene. A test samples rendered pixels and compares them with the legend.

Heat uses a perceptually even ramp that is readable with common colour-vision deficiencies, not blue-green-yellow-red. Flow direction is also shown by marker shape and movement, so colour never carries meaning alone.

### 7. Distinct metals within the existing material system
Add finishes for forged steel, cast iron, machined aluminium, copper, brass and rubber to `materials.ts`, differing in base colour, roughness, metalness and surface texture. The fact sheet's material picks the finish. Highlights stay within each channel's current bloom settings.

### 8. Low-distortion lens by distance
Narrow the field of view and move the camera back by the matching ratio, so framing is unchanged. The existing `projectWorldPoint` keeps working for labels. The stage has no fog, and its far plane is set from the camera distance.

*Alternative:* an orthographic camera. Rejected: it would add a second camera type to every camera and label function.

### 9. Labels are crisp 2D overlays fixed to parts
Labels and dimensions name a part or sheet value, not coordinates. Pure math finds the part's current position, projects it, and one layout step places all labels, dimensions, the legend and the "slowed" note around the caption band and safe zones. The existing `callouts` field and its layout stay unchanged.

### 10. Smooth edges are measured before they are promised
The spike compares multisampling on the composer target with a post-process edge filter on this CPU renderer. If the full set exceeds 2x, reduce cost in this order: crevice-shading resolution, edge samples, segment counts. Never drop cut faces, labels or accuracy checks. If it still misses 2x, bring the measurements to the owner.

```text
research.md ──> machine-sheet.json ──┐
script.json (scene3d.machine) ───────┤
                                     v
              src/script/engineeringChecks.ts   blocks wrong values
                                     v
              src/render/plan.ts                values + word timings resolved
                                     v
              remotion/lib/engineering/         crank angle -> every pose
                                     v
              remotion/three/engineering/       engine, cuts, flow, labels
```

### 11. Layout drawn as a typical engine, not confirmed for the Wave 110
No drawing of the engine was found (Wikimedia Commons search empty, parts sites refused the fetch). The owner chose a typical horizontal SOHC single, checked at approval 1. Unconfirmed: the cylinder is drawn level, the cam chain sits on the far side, two rockers on their own shafts work valves that lean apart, and the spark plug enters from the far side. Wikipedia's Super Cub article confirms only that the related Cub engine is horizontal.

## Risks / Trade-offs

- **The rocker layout and cylinder angle are not confirmed for this exact engine** → check both against reference drawings before modelling (task 4.1); ask the owner if they differ.

- **Quality features cost more than 2x on CPU** → measured first, with the fallback order in decision 10.
- **Crevice shading outlines a removed housing** → decision 5; a still with a cut housing is compared with one where the housing is absent.
- **No engine has complete published data** → stop and ask the owner; never fill a gap with a guess shown as fact.
- **Two published sources disagree** → the sheet records the conflict and uses the manufacturer's figure when there is one.
- **Too much detail for a Short** → at most 4 labels at once in 9:16, and each beat explains one idea.
- **Engine looks out of place beside characters** → same ink edges and light direction; checked in the owner still.
- **Enlarged engine looks life-size** → a visible scale note whenever the display scale is not 1.

## Migration Plan

1. Measure and settle the render approach (spike, thrown away).
2. Build the sheet and motion math, tested in Node with no rendering.
3. Build the engine and stage. **Owner approves stills.**
4. Add cutaways, flow, heat, force and labels. **Owner approves a short motion test.**
5. Update agents and docs, then make the 9:16 and 16:9 proof scenes.
6. Propose the next library change only after both approvals.

Every field is optional, so rollback is a plain revert.

## Spike results (task 1.2, 2026-12-26)

Throwaway scene at 1080x1920: a hollow finned cylinder cut in half, piston, rod, spring and grid. Apple M1. Each figure is the average of two 40-frame runs (graphics chip) or two 12-frame runs (software only).

| Variant | ms/frame, graphics chip (`gl: "angle"`, as renders run today) | ms/frame, software only (`gl: "swangle"`) |
|---|---|---|
| Cut faces, no extras | 80.6 | 893.5 |
| + 4x multisampling | 88.9 | 1273.5 |
| + 4x multisampling + cut-aware GTAO | 89.4 (1.11x) | 1663.8 (1.86x) |
| + 4x multisampling + stock GTAO | 97.7 | not timed |
| + baked vertex shading | 312.6, including a 9.3 s one-time bake per render tab | not timed |
| SMAA / FXAA instead of multisampling | 80.4 / 80.5 | not timed |

Stills: [shading](./evidence/spike-shading.jpg) (left to right: none, stock GTAO, cut-aware GTAO, baked) and [edges](./evidence/spike-edges.jpg) (none, multisampling, SMAA, FXAA).

**Chosen:**
- Stencil cut faces through the composer: confirmed working.
- Smooth edges: 4x multisampling on the composer target. SMAA has no effect on a first frame (its lookup images load late), and FXAA only softens.
- Crevice shading: GTAO fed our own cut-aware depth and normals through `setGBuffer`. Stock GTAO paints the removed housing onto the piston. Baked shading does the same and darkens enclosed parts.
- Renderer setup (clipping, tone mapping, environment) runs during render, never in `useEffect`: effects run after Remotion has captured the frame.
- Only engineering scenes ask the canvas for a stencil buffer.

**Limits of these numbers:** the spike is much simpler than a full engine scene and has no characters or labels, so task 6.5 re-measures. In software-only rendering the margin is small; if it exceeds 2x there, drop to 2x multisampling first, then lower the shading resolution.

## Open Questions

None. The owner picked the Honda Wave 110 engine on 2026-12-26 (task 2.1), with typical values where Honda publishes none.

- **Sourced** (Honda Wave110 Alpha owner's manual, specification pages 96–97): bore 50.000 mm, stroke 55.600 mm, 109 cm3, compression 9.0:1, idle 1,400 rpm.
- **Typical:** valve and spark timing from the NPTEL lecture "Introduction to IC Engines"; rod length at 3 x crank radius from the example dimensions on Wikipedia "Piston motion equations".
- **Not sourced:** valve diameters and lift (illustrative).

## Never-still gate (decided by the owner, 2026-12-26)

One stroke per scene needs about 5 rpm, and QA then counted 43% (9:16) and 17% (16:9) of frames as frozen against a limit of 5%; a 30-degree camera swing still left 13%. The owner chose to leave engineering scenes out of that gate, as the outro already is. Rejected: replaying a stroke (the jump back would look wrong) and running at full speed (the picture ran ahead of the voice).
