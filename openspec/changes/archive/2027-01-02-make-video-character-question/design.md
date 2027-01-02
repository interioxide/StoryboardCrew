# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `new-video.ts` refuses `--characters 2d` and `--photo-heads` with a one-take. Nothing in the one-take rules (`oneTakeErrors`, `planPassages`) depends on the character style.
- **Tried while planning:** a scratch copy of `tests/fixtures/one-take-places` with 2D people passes `npm run validate`. Its stills look right through the doorway, darkness and cloud. Motion and photo heads were then tried in the test clips (task 1).
- A changing place (`Shot: world`) draws its people in `remotion/three/world/Things.tsx`, as 3D people or as the older rounded workers. It has no 2D people.
- `appearance`, which holds the photo head, is already carried across `continuesShot` scenes (`carryOver.ts`).
- The camera question now comes after length and structure, so a one-take can undo a length the owner has just picked.

## Goals / Non-Goals

**Goals:** the two look questions come first and in order; one answer settles people and heads; no renderer changes.

**Non-Goals:** 2D people in a changing place, photo heads on 3D people, moving the questions after the angle, saved "usual settings", and a picture check before the render.

## Decisions

**Order of the prompts.** A prompt holds at most four questions, and Characters depends on both the camera and the story type.

1. Channel
2. **Camera**, story type, screen shape, voice
3. **Characters**, structure, length (not for a one-take), narration style
4. Names, sources, on-screen extras, infographics (the last two not for a one-take)

If a 2D pick turns a one-take into separate scenes, length, on-screen extras and infographics are asked after prompt 3, in one more prompt if they don't fit.

The camera recommendation needs only the topic. *Alternative:* keep Camera after structure. Rejected: the owner wants it first, and length would still be asked before it is known to matter.

**The kind of one-take is settled before Characters.** The coordinator decides `Shot: world` or `Shot: places` as soon as a one-take is picked, because it changes what the 2D options mean.

**Always asked, also for a changing place (owner's decision).** There each 2D option's description says: "This video will use separate scenes instead of a one-take." A 2D pick then sets `--camera scenes`, with no second camera question. *Alternatives:* tell the owner that only 3D works, without asking (turned down by the owner); build 2D people for changing places (a far bigger job: every dig, hammer, carry and reaction again). When 2D was typed, or picked before a new angle needs a changing place, one question settles it: `3D characters` or `Separate scenes`.

**Three options, same records.** The pick maps to what exists, so the later roles, `--resume` and old briefs work unchanged:

| Option | `new-video` | `brief.md` |
|---|---|---|
| 3D characters | `--characters 3d` | `Characters: 3d` |
| 2D characters | `--characters 2d` | `Characters: 2d` |
| 2D with cutout photo heads | `--characters 2d --photo-heads` | `Characters: 2d`, `PhotoHeads: on` |

`--characters cutout` is a word for `/make-video` only; the coordinator translates it. In fiction it becomes plain 2D, and the owner is told. *Alternative:* a third character style in the script. Rejected: it would touch the schema, renderer and every role for no visible gain.

**Changing the camera later keeps the characters.** The step that rewrites `brief.md` no longer forces `Characters: 3d` or removes `PhotoHeads: on`, except for a changing place. Cutouts are therefore never first chosen after research.

**Validation covers hand-edited briefs.** `new-video` can't know the kind of one-take, so `validate` reports `Shot: world` with `Characters: 2d` in the realistic look, and `Shot: world` with `PhotoHeads: on` in any look. Briefs without those lines are not affected.

**Camera moves for flat people (decided from the test clips, approved by the owner).** In the 2D clip a person snapped from a back view to a side view in about 0.1 s as the camera swung in after a `past` passage. With `"facingMode": "screen"` on the people in that scene the snap is gone. So the scene-director locks the facing of 2D people in view during a swing and never circles them; the scene-reviewer checks it. This is in the roles' instructions, not in code. The cutout clip held together; with one photo the face keeps looking one way, so people face the way their photo looks unless a side photo exists.

## Risks / Trade-offs

- [2D people snap between drawn directions as the camera circles them] → a test clip goes to the owner before anything else changes. If it isn't good enough, stop and revise this plan.
- [A photo head has few angles and may look stuck on during a long shot] → the same test includes one; side photos (`<id>_left`, `<id>_right`) are already supported.
- [Flat people look out of place in realistic sets] → 3D stays recommended, and the option's description says that 2D people may look flat as the camera moves.
- [The coordinator picks the wrong kind of one-take before research] → the existing second look after the angle still corrects it.
