# Proposal

## Why

A video about how a toilet flushes has no subject that can show it. Set pieces give a loose pipe beside a box, and the water cannot rise, fill the bend, run as a siphon or break. The owner asked for a real cutaway toilet (2027-01-01) with no people in it.

## What Changes

- **A `toilet` block in `scene3d`.** One detailed toilet sliced open down its middle, standing in a bathroom with the floor and drain cut open below it. It fills the frame, as the volcano and fireworks views do.
- **Water that follows named stages.** A scene says which stage it opens in and which stages come on which words (rest, flush, fill, siphon, empty, gulp, refill and so on). Water level, air, flow and waste are worked out from the time alone.
- **Its own camera.** Shots name a part to look at. The camera glides between them, so a video stays in one place.
- **Marks in the picture** for what cannot be seen: air pressing on the bowl, the pull in the pipe, air coming in, and sewer gas held back.
- **Water sounds** placed on the stages that make them.

**Do existing videos render differently?** No. Nothing changes for a scene without the block.

## Capabilities

### New Capabilities
- `toilet-cutaway`: the cutaway toilet, its stages, shots, marks and sounds

## Impact

Schema and checks in `src/script/`, sounds in `src/render/`, drawing in `remotion/three/toilet/`, pure parts in `remotion/lib/toilet/`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md` and the scene-director role.
