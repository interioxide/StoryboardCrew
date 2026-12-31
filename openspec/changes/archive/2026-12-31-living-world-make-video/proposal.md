# Proposal

## Why

One lasting world, the worker, the realistic look, the sounds and the camera question are built and approved, but `/make-video` cannot write such a video. The question stays hidden until it can. This is the last step of the living-world plan (design approved 2026-12-30).

## What Changes

- The scriptwriter gets a **Build-and-Fix** way of writing: a simple act, then a chain of problems and fixes in one place, a late lift and a reveal. Used for every one-take video, whatever the topic.
- A new role, **world-director**, turns the approved script into the world: things, events and camera stops. It replaces the art-director and scene-director for these videos.
- **Captions are coloured by meaning** in one-take videos: yellow for the key word, red for danger, blue for water and cold. Other words stay white.
- The researcher, script-auditor, visual-auditor and scene-reviewer learn what to check in a one-take video. The review sheet shows every camera stop, not one picture per scene.
- `world-places` also lists what can be shown in each place, so a script never needs something that does not exist.
- `validate` warns about a weak chain, a long stretch with no turn, and a sentence during which nothing changes.
- The thumbnail can show a chosen moment, such as the collapse, instead of always the far view of the finished place.
- **The river is switched on**, so the camera question starts to appear.
- The first real video, a researched bridge, is made with `/make-video` to prove it all.

**Not in this change:** new places, new kinds of thing or new actions; music; one-take for 16:9 or for videos of 2 minutes and longer.

**Existing videos do not render differently.** Caption colours change only in videos with a `world`, and none has been published.

## Capabilities

### New Capabilities
- `one-take-videos`: how `/make-video` writes, checks and finishes a video set in one lasting world

### Modified Capabilities

None.

## Impact

- New: `.claude/agents/world-director.md` (and its synced copies)
- Changed: `src/script/{scriptMd,tags,checks,worldChecks}.ts`, `src/cli/{validate,check-scenes,world-places}.ts`, `src/render/{plan,types}.ts`, `remotion/captions/Captions.tsx`, `remotion/Thumbnail.tsx`, `remotion/lib/world/places.ts`, caption colours in the style bible types, fallback and both channels
- Agent instructions: the make-video skill and command, scriptwriter, script-auditor, researcher, visual-auditor, scene-reviewer, publisher, scene-director
- Docs: `README.md`, `AGENTS.md`, `CLAUDE.md`, `docs/SCRIPT_SYNTAX.md`, `docs/HOOK_FORMULA.md`, `docs/ARCHITECTURE.md`, `docs/STYLE_GUIDE.md`
- No new dependencies
