# Proposal

## Why

`/make-video` asks about 2D or 3D people only for separate scenes, and about photo heads in a third question later on. In a one-take the owner never gets to choose, although one-takes through ordinary places can already draw 2D people.

## What Changes

- **Camera comes first.** "How should the camera move?" is the first question after the channel, before length and structure.
- **Then one Characters question**, for one-takes and separate scenes alike: "What should the people look like?"
  - `3D characters` (recommended)
  - `2D characters`
  - `2D with cutout photo heads` (documentaries only)
- **The separate Photo heads question is removed.** Its choice is the third option above.
- `npm run new-video` accepts 2D people, with or without photo heads, for a one-take. Without a choice, a realistic one-take still gets 3D.
- **Asked for a changing place too.** A one-take whose place itself changes (dug, flooded, broken) can show only 3D people. The question is still asked; its 2D options say that the video will use separate scenes instead, and picking one does that. Validation stops a video that combines 2D people with a changing place.
- A one-take no longer asks for a length it can't use. The owner is told that it runs about 40 seconds.
- `/make-video` also accepts `--characters cutout`.

Existing videos do not render differently: nothing in the renderer or the script fields changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `camera-style-choice`: the camera question comes first, and changing the camera later keeps the choice of characters.
- `character-style-choice`: one question with three choices, asked for every new realistic video; 2D people turn a changing place into separate scenes.
- `character-photo-head-cutouts`: photo heads are chosen in the Characters question and work in one-takes through places.

## Impact

- Code: `src/cli/new-video.ts`, `src/cli/validate.ts`
- Instructions: `.agents/skills/make-video/SKILL.md`, `.claude/commands/make-video.md`, `.claude/agents/scene-director.md`, `.claude/agents/scene-reviewer.md`, and their generated copies
- Tests: `tests/script/character-style.test.ts`, `tests/cli/new-video.test.ts`, `tests/agents/agent-files.test.ts`
- Docs: `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/CHARACTER_BIBLE.md`
- No new dependencies or downloads
