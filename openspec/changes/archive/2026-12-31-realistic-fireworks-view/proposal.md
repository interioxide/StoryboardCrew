# Proposal

## Why

Fireworks scenes look like toys. A shell is a ball and a cone rebuilt by hand for each video, a burst is about 30 round-headed sparks, the blast is a flat disc and a cornered ring, and launch smoke is see-through balls. The realistic volcano view shows the engine can do much better. The owner wants fireworks at that level, reusable in every later fireworks video.

## What Changes

- Add a full-frame fireworks view: one realistic night launch site with a mortar rack, a paper-wrapped aerial shell, open sky and a distant city.
- Add a ready-made aerial shell and mortar model that can be cut open to show the lift charge, time-delay fuse, burst charge and packed stars.
- Start each event on its spoken word: the cut opening, lift-off, fuse burning, burst, stars burning in their colours, and blue washing out from too much heat.
- Draw bursts as hundreds of fine trails that slow, droop and fade, in peony, chrysanthemum, willow, ring and heart patterns, alone or several together. Smoke is soft and lit by the bursts.
- Aim the camera at named places, from inside the mortar to the whole sky, clear of the captions.
- Play the launch and burst sounds with the picture.
- Check the new settings, and teach the AI roles and docs when to use them.

Existing videos render the same: only a scene that asks for the view gets it. The shared smoke, explosion, shockwave and `firework-burst` effects do not change.

## Capabilities

### New Capabilities

- `fireworks-explainer`: the realistic fireworks view, its shell and mortar model, word-timed events, burst patterns and aimed camera.

### Modified Capabilities

None.

## Impact

- Script and model schemas and their checks: a new optional `fireworks` block on each.
- Renderer: new geometry, drawing and camera files beside the volcano's, joined to the shared model stage by small hooks.
- Sound planning: launch and burst sounds from the view's events.
- Model library: a new ready-made model.
- Roles and docs: scene-director, art-director, `docs/SCRIPT_SYNTAX.md`, `docs/MODEL_CATALOG.md`, `docs/ARCHITECTURE.md`, `README.md`.
- No new dependency, paid service, GPU-only step or render-time network call.
