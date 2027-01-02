# Design

## Context

See proposal.md for motivation. What shapes the approach:

- `resolveActorState` already exposes `expression`, `prevExpression` and `headBlend`. `headPopScale` in `remotion/lib/actor3d.ts` already gives a 7% pop that peaks at `headBlend = 0.5` on every expression change.
- `PhotoHead2D` creates its `delayRender` handle once, for the first `src`. A later `src` change loads without holding the capture.
- `fetch-refs` and `cut-heads` work per ID and exit 1 on any failure.
- IDs such as `person_young` are already used for age versions of a person, so an underscore alone can't mean "variant".
- Side views are drawn facing right and mirrored for left through `facingFlip`.

## Goals / Non-Goals

**Goals:**
- Reactions work from the `expression` and `facing` beats writers already use.
- Missing photos degrade to today's behaviour.

**Non-Goals:**
- Lip-sync, blinking or eye movement on photos.
- Any generated, warped or retouched expression.
- A per-beat field to force a particular photo.
- Automatic detection of a photo's expression or identity; agents check these by eye.

## Decisions

### 1. A closed list of variant names
Variants are `happy`, `serious`, `shocked`, `left`, `right`. An ID counts as a variant only if it ends in one of these **and** its base ID is also listed. `person_young` and an unpaired `someone_left` stay separate people.
*Alternative:* one variant per expression. Rejected: there are 25 expressions and few people have that many usable photos.

### 2. Explicit `variants` map in the script
`photoHead.variants` maps a name to `{ src, scale?, offsetX?, offsetY?, flipX?, anchorY? }`. Adjustments belong to each photo and are not inherited from the main one; `outline` is shared.
*Alternative:* find `heads/<id>_*.png` automatically at render time. Rejected: the script would no longer say what is on screen, and one bad crop couldn't be left out.

### 3. Expression first, then angle
A pure function in `remotion/lib/photoHead.ts` picks the photo:

| Variant | Expressions |
|---|---|
| `happy` | happy, excited, laughing, grin |
| `serious` | determined, angry, suspicious, worried, sad |
| `shocked` | shocked, surprised, mind_blown, scared, terrified |
| none | all others |

1. If the expression maps to an available variant, use it.
2. Otherwise, in side or three-quarter view, use the angle variant for that direction, or the opposite one mirrored.
3. Otherwise use the main photo.

Expression wins because the reaction is the story beat. Unmapped expressions stay neutral so we don't show a misleading face.
*Alternative:* angle first. Rejected: a reaction in side view would disappear.

### 4. Angle photos are not mirrored twice
`left` and `right` mean the direction the face points in the image as the viewer sees it. A matching angle photo draws unmirrored, ignoring `facingFlip`; the opposite one draws mirrored. Expression variants and the main photo keep the current `facingFlip` and `flipX` behaviour.

### 5. Swap at the peak of the existing pop
Until `headBlend` reaches 0.5, choose using `prevExpression`; after that, use `expression`. No new animation or timing constant is needed. A view-only change swaps on the frame the drawn view changes, as the body does.
*Alternative:* crossfade. Rejected: two half-transparent faces look like a morph, which we want to avoid.

### 6. Preload the whole set
`PhotoHead2D` receives every photo for the character and holds one `delayRender` until each has loaded or failed. The texture shown is read from the cache for the current `src`, not from state set by an effect. A variant that fails to load uses the main photo.

### 7. Variant failures are warnings
Both CLIs report a failed variant and record it, but only main-photo failures affect the exit code. If the main photo is unusable, its variants are skipped, since there would be nothing to fall back to. A variant linking to the same URL as another of that person's photos is skipped as a duplicate.

### 8. Manifests and staging
Manifest entries for variants gain `person` and `variant`. Staging copies variant PNGs the same way as the main photo and adds `variants` metadata under the character's existing `photoHeadMeta` entry.

## Risks / Trade-offs

- [Photos differ in age, hair or lighting, so the swap looks like another person] → The researcher picks from the same period, and the art-director leaves out poor matches.
- [Head size jumps because hair or crop height differs] → Chin anchoring keeps the neck seated, and each variant has its own `scale` and offsets.
- [The contact sheet shows scene midpoints, so it may miss a swap] → The scene-reviewer also opens each wired variant PNG beside the main one.
- [A real photo can suggest the person reacted that way to the event described] → Agents must not pair an expression with a real event unless the research supports it.
- [Few historical people have usable variants] → Expected; they keep the main photo, head motion and symbols.
- [More textures per scene] → At most six per character, each already limited to 512 px.
