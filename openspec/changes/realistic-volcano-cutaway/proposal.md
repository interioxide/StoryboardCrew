# Proposal

## Why

Volcano scenes look like models, not a real mountain. The ready-made volcanoes stand on a plain grey stage, and hand-built sets are limited to blocks, round green lumps for forest and see-through circles for smoke. Their cameras aim at hidden marker objects, so shots drift, crop the subject or put it behind the captions. Dams and rivers already have a realistic full-frame cutaway; volcanoes, the most cinematic of the geology subjects, do not.

## What Changes

- Add a full-frame volcano view for a stratovolcano model, in natural surroundings: eroded slopes, forest and grass, sky, haze and distant hills.
- Show the volcano whole, cut open down to its magma, or close up at its crater, pipe, magma zone or lava flow, all as one continuous place, so the camera can travel from the summit to the magma without a cut.
- Draw the magma zone as hot rock with small pockets of melt, not a pool.
- Bring in each event on its spoken word: magma rising, gas bubbles growing, lava flowing, an ash eruption, and layers building the mountain.
- Add soft, billowing ash and steam that catches the light.
- Aim the camera at named places on the volcano. Each shot says where it looks and how it moves; the place stays in frame, clear of the captions, and the camera never passes through rock unless the view is cut open there.
- Validate the new settings, and teach the scene-director, art-director and docs when to use them.

Existing videos render the same: the view is used only when a scene asks for it. The current stage view of volcano models stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `volcano-explainer`: adds the full-frame natural view, the realistic magma zone, word-timed events, billowing ash and the aimed camera. Existing requirements do not change.

## Impact

- Script schema and checks: a new optional block on `scene3d.machine`, and new model figures for volcano models.
- Renderer: new volcano drawing, geometry and camera files beside the dam and river cutaways, plus small hooks in the shared engineering stage.
- Model library: `stratovolcano` gains the figures the view reads. Shield, cinder cone and caldera are out of scope.
- Roles and docs: scene-director, art-director, `docs/SCRIPT_SYNTAX.md`, `docs/MODEL_CATALOG.md`, `docs/ARCHITECTURE.md`, `README.md`.
- No new dependency, asset download, GPU-only step or render-time network call.
