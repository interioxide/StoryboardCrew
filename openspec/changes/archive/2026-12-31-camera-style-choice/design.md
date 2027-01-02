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

**4. Ready places are a list in code.** `places.ts` holds each place kind with a plain description of the stories it fits and `ready: boolean`. `npm run -s world-places` prints the ready ones for the coordinator. A test ties the list to the place kinds the schema accepts. The river starts as not ready. The owner approved the finished bridge on 2026-12-31, but it is switched on in the next change, when `/make-video` can write a world; before that the choice would lead to a video the agents can't make. Alternative: a setting per channel. Whether a place is finished is a fact about the code, not a matter of channel taste.

**5. One-take means zero cuts.** With its own option for cuts, a cut in a one-take video would be a surprise. `max_cuts` becomes 5, and a brief without `Camera:` is held only to that.

**6. Judged again only at the angle.** That is the one point where the story can change before writing. The owner is not asked if the answer stays the same.

## Risks / Trade-offs

- [The question stays hidden until a place is ready] → Expected. `/make-video` says why in one line, and the tests cover the ready case with a stand-in list.
- [The judgement varies between runs] → The reason is shown and the owner decides.
- [Places come slowly, so one-take is rarely offered] → `world-places` makes the gap visible; new places are planned separately.
- [Five cuts in 40 s could feel like separate scenes] → The owner judges a version of the bridge with cuts (task 3.3).

## Wording tried on six stories (task 3.2)

Read through by hand on 2026-12-31 with the river counted as ready. "Judged" is what the story itself calls for; "offered" is what the owner would see with only the river built.

| Story | Judged | Reason given | Offered |
|---|---|---|---|
| How a river bridge is built | One-take with a few cuts | Your bridge stays on one river, but it breaks three times before it holds. | All three |
| How a village well is dug | One-take | Your well is one hole that keeps getting deeper, with no sudden break. | Skipped: a village yard isn't built yet |
| How a fort was built and destroyed | One-take with a few cuts | Your fort stays on one hill and falls in a few sudden attacks. | Skipped: a hill fort isn't built yet |
| A flood that swallows a riverside | One-take | Your flood is one river rising steadily over the same banks. | All three |
| A person's life across several towns | Separate scenes | Your story follows one person through many towns and needs their face. | Skipped: no built place fits |
| Top 5 deepest lakes | Separate scenes | Your list visits five different lakes. | Skipped: no built place fits |

The history story and the how-it-works stories do not follow their topic type, as intended. The spec's rule that a skipped question names the missing place covers the well and the fort.

## Owner's decision on cuts (task 3.3)

The owner was given the bridge with four cuts beside the one-take on 2026-12-31 and approved the limit of 5.
