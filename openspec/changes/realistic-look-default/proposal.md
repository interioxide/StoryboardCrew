# Proposal

## Why

Four subjects (an aerial firework, a stratovolcano, a gravity dam, a river pier) have a realistic look. Every other scene still draws flat ground, blocky buildings, see-through circles for smoke and star-shaped sparks, so each new video goes back to the cartoon look. The owner wants the realistic look in all future videos.

## What Changes

- Add a **realistic look** that a video chooses once and every 3D scene follows: ground, sky, water, plants, distant hills, city, surfaces, light, smoke, fire and sparks.
- Make it the default for new videos on every channel, and for new channels. A video records its look, so a video without one keeps today's illustrated look.
- Cover every kind of 3D object: props, furniture, buildings, vehicles inside and out, boats, animals, food, documents, space, underwater and anatomy.
- Give every realistic scene a cinematic camera by default, including model scenes and realistic views, which today get a plain push-in or need shots written by hand.
- Keep people illustrated, but light and ground them to match the realistic place.
- Give models on the studio stage the realistic surfaces, keeping their labels, colours and cut faces readable.
- Record which ready-made models have a full realistic view, and list during planning which main subjects of a new video do not.
- Let the owner choose, for each missing subject, whether to build it in full detail or use the shared look.
- Teach the roles to choose the realistic view first, and make validation and the scene review report cartoon stand-ins.

Existing videos do not render differently: the look applies only to a video that records it.

## Capabilities

### New Capabilities

- `realistic-look`: what a video in the realistic look shows, how a video gets that look, and what stays unchanged.
- `realistic-subject-workflow`: how planning finds main subjects without a realistic view, how the owner decides, and how a new one is approved and reused.

### Modified Capabilities

- `automatic-camera-choice`: in the realistic look, model scenes and full realistic views also get a chosen cinematic camera. The illustrated look keeps its current default.

## Impact

- Script schema, `brief.md`, `new-video`, channel style bibles and the new-channel defaults.
- Renderer: the shared surface, environment, water and effects drawing, and the engineering studio stage. Shaders move out of the four realistic views into shared files.
- Model library: a field that says whether a model has a full realistic view.
- Roles and docs: make-video, researcher, art-director, scene-director, scene-reviewer, `README.md`, `docs/STYLE_GUIDE.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`.
- Depends on `realistic-fireworks-view` being merged first.
- No new dependency, asset download, GPU-only step or render-time network call.
