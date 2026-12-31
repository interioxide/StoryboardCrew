# Design

## Context

- `script.md` is parsed by `src/script/scriptMd.ts`; unspoken lines such as `Chapter:` and `Direction:` already exist and stay out of the narration hash.
- Inline marks are read by `src/script/tags.ts`. `*word*` marks one word, drawn in yellow. An unknown tag such as `[danger]` is already kept as a cue on the next word and never spoken.
- Captions colour the word being spoken yellow, so today yellow means "now", not "important".
- `check-scenes --sheet` draws the middle of each scene. In a world, the middle of a scene can miss the very thing that happens.
- The scene-director's instructions are 136 KB, nearly all about sets and characters a world video does not have.
- A world video's thumbnail is a far view of the finished place. `metadata.heroSceneId` exists, but only works with `scene3d`.

## Goals / Non-Goals

**Goals:** the owner types a topic, picks One-take and gets a video as good as the approved bridge; the agents never write something that cannot be drawn.

**Non-Goals:** new places or things; making every topic fit a river; a checker that judges taste.

## Decisions

**1. A separate world-director.** Its file holds only what a world needs, so it stays short and the scene-director's rules do not pull it off course. It may use `Read, Write, Edit, Bash` like the scene-director. The art-director is skipped, as the look of a world is fixed in code and the style bible. Alternative: a chapter in the scene-director. Cheaper to write, but every ordinary video would then carry it too.

**2. Build-and-Fix follows the camera choice, not the structure.** Any one-take video needs a place that keeps changing, so the chain applies to all of them; the structure still picks the angle and order. For stories without a builder (a flood, a fort's history), the links are *what changed → what that caused*. The two one-take styles are written the same way; cuts are the world-director's job.

**3. Turns are marked in the script.** A beat may carry an unspoken line `Turn: problem`, `Turn: fix` or `Turn: result` (what a change caused, for stories where nobody fixes it), or several (`Turn: fix, problem`). A link is a problem that the next turn answers. `validate` counts from these. Alternative: find the turns from words such as "pero" and "kaya". It breaks on ordinary sentences and on every new language.

**4. Caption meaning is a tag before a marked word.** `*word*` is a key word (yellow), `[danger]*word*` red, `[water]*word*` blue. Neighbouring words with the same mark form one group, and a page shows at most one group. In a world video the word being spoken keeps its small lift but is no longer yellow, so a colour always means something. Colours sit in `captions:` in the style bible. Ordinary videos keep today's captions.

**5. Only what exists may be written.** `world-places` prints, for each ready place, the kinds of thing and the actions, taken from the same lists the schema uses. The scriptwriter reads it before the outline. If the story still needs something missing, the coordinator asks the owner: tell it without that thing, use separate scenes, or stop so that it can be built.

**6. Sizes come from research.** The researcher adds `## World facts`: the real order of work, sizes in metres and what each thing is made of, each with a source, plus what is simplified. The world-director may round but not invent; the visual-auditor checks the world against this list.

**7. The review sheet follows the camera.** For a world, `check-scenes --sheet` draws every stop just after the camera arrives and every failure at its midpoint, labelled with scene, word and what is framed. The reviewer checks that the thing being named is in view, clear of the captions and easy to read.

**8. Hook.** `docs/HOOK_FORMULA.md` gets formula 17, Build-and-Fix: a simple act anyone can picture → what you'd expect. The first beat brings the problem. Openings vary: "If you…" / "Kapag…", a question, or the act itself; the scriptwriter looks at the last three scripts and uses another one. Warnings written for the Strange Act are not shown for one-take videos.

**9. Length.** The word limit stays 125, which fills about 40 s at this pace (the approved bridge is 40 s). The design's 50–65 s would need about 150–190 words. When the owner picks a one-take, the coordinator says it will run about 40 s, and asks once if they had picked another length: keep the one-take, or use separate scenes at that length. Raising the limit is the owner's choice and is not part of this change.

**10. The river goes on at the trial.** It has to be ready for `/make-video` to run. If the owner rejects the trial video, it goes off again before the commit.

## Risks / Trade-offs

- [The world-director places things that overlap or float] → `validate` catches timing, reach and camera clashes; the sheet shows the rest; two rounds of fixes, then the owner is told.
- [Only 13 kinds of thing, so scripts start to look alike] → The trial shows how far they stretch; new kinds and places are planned separately.
- [Marking turns is one more thing to get wrong] → `validate` names the beat; the scriptwriter already runs it.
- [Red and blue are hard to read over water or fire] → The dark outline stays; stills on bright, dark and blue frames are an owner gate.
- [The chain wears out] → Openings vary, and the script-auditor flags a script that repeats a recent one with other nouns.
