# Blender scene hardening + looping ending: design

Approved by the owner on 2026-11-26 ("yes apply it", answering the recommendation: all three layers + ending option (a)).

## Why

A review of the Roman Empire short (3D/Blender mode) found:
- characters sunk into solid blocks (s8);
- held props in the wrong place (s10: the coin is at hand height, not at the nose);
- subjects cut by the frame edge (s6);
- props that don't read (s5: the fountain is a blue slab);
- steam that renders as grainy balls (s6, s7);
- filler props unrelated to the line (amphorae in 8 of 10 scenes);
- an outro rendered in a different 3D style (s11, from the Three.js fallback).

The cause: the blender-artist writes raw coordinates, and nothing checks the scene before it renders. Separately, research on Shorts endings says a separate "follow for more" ending works against replays, so the ending should loop back into the hook instead.

## Goals
1. **Safer building blocks:** `assets/blender/studio.py` gets helpers that make the common mistakes hard to make.
2. **Pre-render audit:** every Blender scene is checked automatically before it renders, and broken geometry fails the scene with a clear message.
3. **Visual review:** a cheap contact sheet of each scene, with its spoken line, is reviewed by an agent that can see images; a failing scene goes back to the blender-artist once.
4. **Looping ending:** new scripts have no separate outro scene. The last line runs back into the hook, a small follow badge shows over the last ~1.5 s, and the call to action stays in the description.

## Non-goals
- Changing the 2D pipeline or the Three.js fallback renderer itself.
- Making the audit judge art quality. That is the visual review's job.
- Forcing old scripts to change: an existing `## Outro` still validates and renders.

## Approaches considered (owner picked A)
- **A. Helpers + in-Blender audit + visual review (chosen).** Prevention, then hard checks, then a human-like check for story fit. More work, but it catches both geometry and meaning.
- **B. Visual review only.** Cheapest, but it misses millimetre problems (sinking, floating) and needs an agent run every time.
- **C. Fixed scene templates instead of free-form scripts.** Safest, but it kills the story-specific art direction the owner wants.

## Design

### 1. studio.py helpers
- **Kind tags:** every helper root gets `obj["kind"]`, one of `character | prop | set | fx | ground`.
  - Steam, smoke and flames are `fx`, which are allowed to float.
  - A helper takes `container=True` for hollow things (tubs, jars) that a character or fill may sit inside.
- `place_on(obj, surface_obj_or_z)`: sets an object's bottom onto the top of the surface under it.
- `add_human_figure(..., stand_on=obj_or_z)`: feet on that surface.
- **New poses:**
  - `stomping`: legs apart, arms out for balance;
  - `carrying`: a jug on the right shoulder;
  - `serving`: both hands forward over a counter.
- `hold(person, prop, at="hand" | "nose" | "mouth" | "shoulder")` replaces `attach_to_hand`, which stays as an alias:
  - `nose` / `mouth` put the prop just in front of the face, parented to the head;
  - `shoulder` puts it on the right shoulder.
- **New props:**
  - `add_tub(name, loc, inner_w, inner_d, depth)`: hollow, open top, `container=True`;
  - `add_dolium(name, loc, fill_mat)`: a jar sunk into a counter, hollow mouth with a fill surface;
  - `add_fountain(name, loc)`: a basin, spout pillar and water surface.
- **Steam fix:** transparent materials use `surface_render_method="BLENDED"` (EEVEE in Blender 4.2+), or `blend_method="BLEND"` on older builds, plus no shadow. Steam wisps become soft stretched blobs and stay above their source.
- `story(beat, shows)`: the scene declares which named objects carry its line (e.g. `["Vespasian", "TaxCoin", "Son"]`).

### 2. Audit: `studio.audit()`
It runs automatically inside `render_scene` before any pixel is rendered. It checks the first, middle and last frames and writes `<out>.audit.json`. On errors, Blender exits with code 1 and prints `AUDIT FAILED <scene>: ...` lines, which Node turns into a `RenderFailedError`.

Errors:
- **Character floating or sunk:** a downward ray from the knee hits a support surface whose top is more than 3 cm from the feet.
- **Character inside a solid:** the lower legs overlap a non-container `set` or `prop` box by more than 30 % of the leg box.
- **Prop floating:** a `prop`'s bottom is more than 3 cm above the surface below it. Held props (parented under a person) and `fx` are exempt.
- **Subject out of frame:** a character or `story.shows` object's box leaves the frame horizontally by more than 2 % on any checked frame.
- **Head in the title or caption band:** a character's head centre is above 78 % or below 24 % of frame height.
- **Missing `story()` call, or `shows` names that don't exist.**

Warnings (printed, not fatal):
- more than 4 `prop` roots not in `shows` (filler);
- more than 2 vessels not in `shows`.

Tolerances are my calls and live as constants at the top of the audit.

### 3. `npm run check-scenes -- videos/<slug>/script.json [--sheet]`
- Runs the audit for every Blender scene without rendering video, using an `--audit-only` script argument.
- With `--sheet`, it renders 3 low-res stills per scene (25 % size, EEVEE 4 samples) and tiles them into `render/review/sheet.png`, with each scene's id and narration written beside its row by ffmpeg.
- Exit codes follow the CLI contract: 0 OK, 1 audit failed, 2 Blender missing, 3 bad input.
- Agents may run it during `/make-video`. It is added to the allowed commands list.

### 4. Visual review agent: `scene-reviewer` (Read, Write)
- It reads the sheet and `script.json`, and writes `render/review/review.md`.
- For each scene it gives PASS or FIX, answering three questions:
  - Does it show the line?
  - Is anything floating or cut off?
  - Is anything unrelated?
- **Coordinator loop:** blender-artist → `check-scenes` (fix up to 2 rounds) → `check-scenes --sheet` → scene-reviewer → one FIX round for the blender-artist → done.

### 5. Consistency rule
In 3D mode, if any scene uses Blender, every scene must. Validate reports `scene <id>: mix of Blender and non-Blender scenes`, so a Three.js-style scene can't slip in. The blender-artist also deletes `scene3d` from scenes it gives a Blender script, so stale `office`/`lab` data can't leak through.

### 6. Looping ending
- **Scriptwriter:** by default it writes **no `## Outro`**.
  - The final beat closes the story and ends on words that run naturally back into the hook question.
  - `channel.outroLine` is used only if the owner asks for a spoken outro.
  - The `## Outro` section stays documented as optional.
- **Publisher:** puts `channel.outroLine` in the description's last line (as a call to action).
- **Plan:**
  - With no outro scene, the last scene's tail is 0.1 s (constant `LOOP_TAIL`), so the restart is tight.
  - `plan.followBadge = { startFrame, text }` with text `channel.name`, starting ~1.5 s (45 frames) before the end and clamped to the last scene's start.
- **Remotion:** a small "+ Follow" pill with the channel name pops in at the bottom-right above the captions. There's no extra narration and no hard stop.
- Old scripts with an outro scene keep rendering as before, with no badge.

## Left to the builder
- Exact pose angles, prop dimensions and the badge's look, as long as it stays inside the "bright and bouncy" theme.
- Whether the audit casts rays through BVH trees or uses `scene.ray_cast` with self-exclusion.

## Verification
- **Blender tests** (run when Blender is installed): a synthetic scene with a floating coin, a sunk character, a character in a solid block and an off-frame subject fails with each message; a correct scene passes.
- **Unit tests:** consistency rule, `followBadge` and `LOOP_TAIL` in the plan, `check-scenes` exit codes with a fake runner, and agent-file contract tests.
- **Real run:** fix the Roman scenes with the new helpers, drop its outro, and re-render. Then compare the contact sheet with the earlier findings.

## Amendment (2026-11-26, owner): dedicated follow outro

After seeing the looping version, the owner asked for **a dedicated outro scene for the follow ask**. Section 6 changes:
- The scriptwriter always writes `## Outro` (`channel.outroLine` or a close variant) again.
- In 3D mode the outro is a Blender scene like the others: the hook's world, the hero `pose="waving"` left of center so the FOLLOW button (centre, ~40 % up) never covers the face.
- The follow badge and the 0.1 s loop tail stay as the fallback for scripts without an outro. The description still ends with `channel.outroLine`.
