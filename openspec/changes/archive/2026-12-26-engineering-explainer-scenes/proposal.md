# Proposal

## Why

StoryboardCrew cannot yet explain how a machine works at a level an engineer would trust: parts are hand-stacked boxes, motion is not linked, numbers have no source, and there is no way to see inside a housing. This change proves the full standard on one machine, a four-stroke engine, before any wider part library is built.

## Owner decisions (2026-12-26)

- **Audience:** layered. Plain narration anyone can follow; engineer-grade detail in on-screen labels and values.
- **Look:** illustrated realism. Accurate metals, shadows and cut faces with light ink edges, beside the existing cartoon characters.
- **Accuracy:** values are sourced, motion is computed, and wrong values block the render.
- **First field and proof piece:** mechanical; a four-stroke engine.
- **Format:** 9:16 Short first, then 16:9 long-form with the same machine.
- **Render time:** up to 2x, in engineering scenes only.
- **Units:** metric is the source of truth; each channel may add an imperial value.
- **Order:** engine first. The library grows only after the owner approves the engine.

## What Changes

- **Machine fact sheet:** each engineering video has one sheet of parts, dimensions, materials, operating values, units and sources. On-screen values point to the sheet and are never typed by hand.
- **Linked motion:** one crank angle drives the crankshaft, connecting rod, piston, camshaft, valves, springs, spark and gas flow. Fast motion is slowed and says so on screen.
- **Four-stroke engine:** a ready-built single-cylinder engine generated from the fact sheet, with named parts.
- **Cutaways:** word-timed section cuts with solid hatched faces, drafting rules for parts that stay whole, see-through housings, and an exploded view along the assembly axis.
- **Engineering stage:** a neutral studio with a labelled scale grid, a low-distortion lens, no fog or mood grade, smooth edges, crevice shading and distinct metals.
- **Flow, heat and force:** gas flow that follows valve opening, heat colours with an on-screen legend, and force and torque arrows.
- **Labels and dimensions:** leader labels, CAD-style dimensions and part spotlighting that never overlap or enter the caption area.
- **Agent workflow:** researcher, scriptwriter, script auditor, art director, scene director, visual auditor and scene reviewer learn the layered engineering style and its accuracy checks.
- **Existing videos do not render differently.** Everything is opt-in through the new `machine` field and `engineering` enclosure.

## Not included

These follow as separate changes after the engine is approved:

- **Mechanical library:** gearboxes and planetary sets (with checks on tooth size, spacing, ratio and direction), pumps, turbines.
- **Civil and structural:** beams, trusses, dams, with a true bending pattern (tension side, compression side, neutral middle).
- **Electrical and chips:** motors, batteries, transformers, circuit boards.
- A line-drawn blueprint look, and vehicles or ships placed on the engineering stage.
- Combustion, fluid or stress simulation, and importing CAD files.

## Capabilities

### New Capabilities
- `machine-fact-sheet`: the sourced data behind a machine, unit conversion, scale, and what blocks a render.
- `linked-mechanism-motion`: how one drive angle moves every connected part, and how speed is shown honestly.
- `four-stroke-engine`: the engine's parts, geometry, cycle and timing.
- `engineering-cutaways`: section cuts, cut faces, drafting rules, see-through housings and exploded views.
- `engineering-stage-and-shading`: the stage, lens, light, metals, edge quality and render budget.
- `engineering-flow-heat-force`: gas flow, heat colours with a legend, and force and torque arrows.
- `engineering-labels-and-dimensions`: labels, dimensions and spotlighting tied to parts and sheet values.
- `engineering-explainer-workflow`: how the agents research, write, plan and audit an engineering video, and the owner approval gates.

### Modified Capabilities
- `three-realistic-lighting`: crevice ambient occlusion also runs in engineering scenes; it stays off by default everywhere else.

## Impact

- **Schema and checks:** `src/script/scriptJson.ts` (optional `scene3d.machine`, new `engineering` enclosure type), new `src/script/machineSheet.ts` and `src/script/engineeringChecks.ts`, called from `src/script/checks.ts`
- **Planning:** `src/render/plan.ts` and `src/render/types.ts` (sheet values and word timings resolved into the plan)
- **Shared math:** new React-free modules in `remotion/lib/engineering/`
- **Rendering:** new components in `remotion/three/engineering/`; small opt-in changes in `Scene3D.tsx`, `PostFx.tsx`, `Environments.tsx`, `materials.tsx` and `remotion/lib/materials.ts`
- **Settings:** an `engineering` block in `channels/<id>/style_bible.yaml`; optional imperial units in `channels/<id>/channel.json`; `/new-channel` defaults
- **Agents and docs:** seven roles in `.claude/agents/`, `/make-video`, `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `docs/STYLE_GUIDE.md`
- **Dependencies:** none added. No paid services, GPU-only steps or render-time network calls.
