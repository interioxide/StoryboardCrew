# Proposal

## Why

Living worlds are drawn in plain stand-in shapes and use two or three stand-in sounds, so none can be published. The owner approved the story, camera and worker (2026-12-30) and wants the finish they chose at the start: realistic but bright, with effects first and very little music.

## What Changes

- Living worlds get a **realistic, bright daylight look**: land, river, sky, plants, hills, every kind of thing, the worker, rain, dust and splashes.
- **Water follows the story**: it rises, speeds up, drains from a wall box and foams round what stands in it.
- **The slice looks like real ground**: soil layers, rock and a clear water face.
- **Digging leaves a real hole** with a broken edge and a pile of soil, instead of a brown patch.
- **Each action gets its own sound** on the frame of contact, plus quiet river, rain and engine loops.
- The plain shapes stay as a **draft** (`"draft": true` in `world`), for checking story and camera quickly. QA still fails a draft; a finished world has no BLOCKOUT label and can pass.
- The bridge video is finished and becomes the look every later place is compared with.

**Not in this change:** places other than the river; `/make-video`; the camera question; captions coloured by meaning; new actions. No music is added: the project has no music track, and one would need its own licence and the owner's choice.

**Ordinary videos do not render differently.**

## Capabilities

### New Capabilities
- `living-world-look`: what a finished living world looks and sounds like, and how a draft differs

### Modified Capabilities

None.

## Impact

- New: `remotion/three/world/real/` (land, water, sky, plants, things, weather), `remotion/lib/world/sounds.ts`
- Changed: `WorldView.tsx`, `Worker.tsx`, `terrain.ts` (hole shape), `types.ts`, `src/script/worldSchema.ts`, `src/render/{planWorld,sfx,types}.ts`, `src/qa/validate.ts`, `remotion/Short.tsx` (length of a sound, loops), the `world:` block in both style bibles with its types and fallback
- Reused from `remotion/three/realistic/`: surface patterns, noise, tree pictures, puffs, streaks, weather
- Docs: `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `docs/STYLE_GUIDE.md`; sounds in `assets/LICENSES.csv`
- No new dependency, paid service, GPU-only step or render-time network call
