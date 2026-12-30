# Design

## Context

- `Look:` is the model to follow: `new-video` writes it in `brief.md`, `src/config/channels.ts` reads it, and `validate` compares it with the script (`lookConsistencyErrors`).
- A living world already allows `cut: true` on a stop, up to `world.max_cuts` (2).
- `/make-video` does not know living worlds yet. Teaching it to write one is the last step of the living-world plan.
- Questions are written in `.agents/skills/make-video/SKILL.md`, with at most 4 per prompt.

## Goals / Non-Goals

**Goals:** one recorded choice that every later step can read; a recommendation that follows the story and not a table of topics.

**Non-Goals:** a mood setting ("dramatic", "calm"); changing the camera of an existing video; scoring stories in code.

## Decisions

**1. Three values: `one-take`, `one-take-cuts`, `scenes`.** Saved as `Camera: <value>`. The first two mean the script has a `world`; the last means it has none. The script needs no field of its own, as the world and its cuts already show the style. Alternative: a yes/no for cuts plus a separate system choice. That gives the owner two questions for one idea.

**2. The coordinator judges; code does not.** The three questions in the spec go into the skill as guidance: all yes, One-take; all yes with several sudden events, One-take with a few cuts; otherwise Separate scenes. They guide the judgement and are not a formula: the coordinator may decide otherwise if the story calls for it, and says why. A keyword rule in code would bring back the fixed answer by topic that the owner turned down.

**3. Asked after the structure.** It goes in the prompt that follows, for fiction too. Labels and descriptions:
- `One-take`: One smooth shot from start to end. The camera flies through one place while things change around it.
- `One-take with a few cuts`: The same lasting place, but the camera jumps to a new angle at the biggest moments. Faster and punchier.
- `Separate scenes`: A new place for each part of the story, joined by quick dissolves.
The recommended one comes first with `(Recommended)` and its reason.

**4. Ready places are a list in code.** `places.ts` holds each place kind with a plain description of the stories it fits and `ready: boolean`. `npm run -s world-places` prints the ready ones for the coordinator. A test ties the list to the place kinds the schema accepts. The river starts as not ready and is switched on only after the owner approves the finished bridge video. Alternative: a setting per channel. Whether a place is finished is a fact about the code, not a matter of channel taste.

**5. One-take means zero cuts.** With its own option for cuts, a cut in a one-take video would be a surprise. `max_cuts` becomes 5, and a brief without `Camera:` is held only to that.

**6. Judged again only at the angle.** That is the one point where the story can change before writing. The owner is not asked if the answer stays the same.

## Risks / Trade-offs

- [The question stays hidden until a place is ready] → Expected. `/make-video` says why in one line, and the tests cover the ready case with a stand-in list.
- [The judgement varies between runs] → The reason is shown and the owner decides.
- [Places come slowly, so one-take is rarely offered] → `world-places` makes the gap visible; new places are planned separately.
- [Five cuts in 40 s could feel like separate scenes] → The owner judges a version of the bridge with cuts (task 3.3).
