# Document reveal ("zoom in so the viewer can read it")

Reference: @RicksClips3000 Short `jpFJ8Z_F-qU`, *This Knight Found the Ultimate Loophole* (40.7 s, 720×1280).

**Owner decisions (2026-12-08):** build all 3 styles (`push-read`, `raise-unroll`, `quill-macro`), with the document as an in-world 3D object, not a 2D overlay.

**Status (2026-12-08):** implemented, steps 1–5, not yet committed.
- Code: `remotion/lib/docReveal.ts` (timing and placement), `remotion/lib/docTexture.ts` (textures), `remotion/three/Document3D.tsx`.
- Wiring: `Scene3D` (camera push, depth-of-field focus, holder pose, held prop), `plan.ts` (holder prop, sounds), `checks.ts` (`docRevealErrors`).
- Tests: `tests/remotion/docreveal.test.ts`.
- Verified with rendered stills of all 3 styles at 1080×1920: text is readable and stays clear of the captions.
- Deviation: the push-read hold is one continuous move (the paper lifts from the hand to the lens) rather than a dissolve to a separate frontal shot.

## 1. What the reference does

The pardon document is shown three times, each time in a different way. In every one the document is a real, legible object in the world. The narration is timed to it, and it holds on screen just long enough to read.

| # | Time | Shot | How it works |
|---|---|---|---|
| A | 1.8–3.75 s | **Push-to-read** | The knight holds the paper at the stall in a medium shot, and the camera pushes in toward it (~1.5 s). The shot then quick-dissolves to a **flat, frontal view of the same paper filling ~85 % of the frame width** ("Pardon", "One Crime", "Next Week", a red FORGIVEN stamp, "Fee paid ~~40 coins~~ 40 coins!"). It holds ~0.5 s with a slow drift, then dissolves to the next scene. |
| B | 19.5–20.6 s | **Quill macro** | A low, grazing macro view along the paper with very shallow depth of field and the stall blurred behind it. A quill writes "One Crime … Next Week" in handwriting, word by word, as the narrator says it ("planning … next … week"). The camera slides along the line. |
| C | 35.8–38.6 s | **Raise and unroll** | The knight raises a rolled scroll ("held up the paper"). The scroll flies toward the camera and unrolls downward, ending upright, frontal and ~70 % of the frame width above the captions. Its lines appear as they are spoken ("The crime" → *One Crime*, "to be" → *Next Week*). The **FORGIVEN stamp slams in on the word "forgiven"**. It holds ~1 s, then dissolves out. |

All three versions:

- show the exact same document design every time (a continuity anchor);
- use few words in big type: a title with a drop cap, 2–3 handwritten key lines, one stamp, and one bit of small print for texture;
- show each line on the word that says it, so the viewer reads along with the voice;
- keep the document above the caption band and inside the safe zones;
- show 1–3 s of the document, never a long static hold, with constant gentle motion;
- leave the world behind the document in place, blurred or dimmed, so it never becomes a flat card on a blank background.

## 2. Where we are now

- Held `document` and `scroll` props (`remotion/three/Character2D3D.tsx:606`, `:652`) are flat shapes with **grey bars instead of text**, so nothing can be read even in close-up.
- `prop-ecu` can frame a **dressing** item and `macro-prop-orbit` a **setPiece**, but neither can frame **a prop held in a character's hand**, and neither aims to fill the frame for reading.
- The 2D `inserts` overlay (`InsertShot.tsx`, a document drawn over a blurred scene) was **removed in 4118363**. Showing a word is now done in-world, so this feature stays in-world too: the document is a 3D object in the scene, lit and blurred by the same camera and depth of field.
- We already have what we need: canvas textures (`sealTextures.ts`, `cashTextures.ts`), depth of field (`PostFx.tsx`), word timing (`atWord`), quick dissolves, the `[reveal]` sound cue, and the camera rig in `remotion/lib/camera3d.ts`.

## 3. Design

### 3.1 Script field: `scene3d.docReveal`

One per scene (at most 2 per video so it stays special):

```json
"docReveal": {
  "atWord": 6,
  "style": "push-read",            // "push-read" | "raise-unroll" | "quill-macro"
  "holder": "knight",              // character id holding it; omit = the focusDressing / desk paper
  "kind": "scroll",                // "scroll" | "paper" | "letter" | "newspaper" | "contract" | "ledger" | "telegram"
  "title": "Pardon",
  "lines": [
    { "text": "One Crime",  "atWord": 8,  "hand": true },
    { "text": "Next Week",  "atWord": 11, "hand": true }
  ],
  "smallPrint": "absolves the bearer of the sin of",
  "stamp":  { "text": "FORGIVEN", "atWord": 14, "color": "#B91C1C" },
  "strike": { "text": "40 coins", "replace": "40 coins!" },
  "holdS": 1.6
}
```

The text is written in the channel's language. `lines[].atWord` is optional: when it's left out, all the lines appear when the document lands.

### 3.2 Rendering: `remotion/three/Document3D.tsx` and `remotion/lib/docTexture.ts`

- **Texture:** a high-resolution (1024×1408) `CanvasTexture` showing aged paper (fibres, a darker edge, slight colour variation) with a drop-cap title, a set-in-type small-print line, handwritten lines, the stamp and a strike-through. It is cached per reveal state, so it only redraws when a line, stamp or quill step changes.
- **Fonts (OFL, offline, logged in `assets/LICENSES.csv`):** `@fontsource/im-fell-english` for period print and `@fontsource/caveat` for handwriting. Modern documents (`newspaper`, `contract`, `telegram`) use the style bible's UI font and a typewriter font.
- **Mesh:** an ink-outlined plane with a slight paper curl (a gentle bend in a subdivided plane). A `scroll` has two roller cylinders, and **unrolling** moves the lower roller down while scaling the texture's UV height, so the text is revealed rather than squashed.
- **Ink reveal:** each handwritten line is revealed by a moving clip over ~0.35 s (B: driven by the quill tip position). The stamp slams in over 3 frames (from scale 1.6 and rotated −8°) with a small paper bounce.
- The same texture is also drawn on the **held** `document` / `scroll` prop. Even wide shots then show the real document, which gives the continuity anchor seen in A.

### 3.3 The three shot styles

| Style | Document motion | Camera (`camera3d.ts`) |
|---|---|---|
| `push-read` | stays in the holder's hand (or on the desk) | new `doc-read` pose: solve camera distance from the frame aspect so the document fills `fill_width` (0.82) and its centre sits at `center_y` above the caption band. Push from the current shot over `push_s`, then quick-dissolve to the frontal hold with a slow 4 % push and drift. |
| `raise-unroll` | uses the `raise_high` pose, then moves from the hand to a camera-space target (ease-out over 0.45 s) and unrolls over 0.5 s | stays put (the document comes to the camera), with a slight push-in on the landing |
| `quill-macro` | flat on the desk; a `quill` setPiece follows the handwriting path | new `doc-macro` pose: grazing angle 12–18°, fov 28, slides along the line as it's written, strong depth of field focused on the quill tip |

In all three styles, depth of field focuses on the document (`focusDistance` = the camera-to-document distance), so the background goes soft as in the reference. At the end of the hold, the planner inserts a quick dissolve to the next shot.

### 3.4 Planner (`src/render/plan.ts`)

- Convert `atWord` values to frames and compute the timing: push in (`push_s`), land, reveal each line, stamp, hold, then out.
- Hold = max(`holdS`, `min_hold_s`, words on the paper ÷ `read_wps` + 0.4 s), clamped to the scene.
- New procedural sounds in `src/render/sfx.ts` (still FFmpeg `lavfi`, nothing to license): `paper_rustle` (rustling noise bursts), `unroll` (a soft noise sweep), `stamp_thud` (low thump plus a click) and `quill_scratch` (scratchy high noise matched to the written lines). They fire on landing, unroll, stamp and writing.
- Captions stay on; the document sits in the zone above them.

### 3.5 Style bible (`channels/<id>/style_bible.yaml`)

```yaml
document_reveal:
  fill_width: 0.82        # fraction of frame width at the read pose (portrait)
  center_y: 0.40          # document centre, fraction of frame height
  push_s: 1.2
  min_hold_s: 1.2
  read_wps: 3.5
  max_lines: 4
  max_line_chars: 22
  paper: "#EFE1C4"
  ink: "#2B1D12"
  stamp: "#B91C1C"
  dof_aperture: 0.025
  max_per_video: 2
```

### 3.6 Validation (`src/script/checks.ts`)

- `holder` must exist in the scene and hold a `document`/`scroll` prop (it is set automatically when left out).
- `lines` ≤ `max_lines` and each line ≤ `max_line_chars`. The smallest text height at the read pose must be ≥ 3.2 % of the frame height (computed from `fill_width` and the font size).
- The document's on-screen box must not overlap the caption band or the UI safe zones (`safe_zones`).
- The hold must be long enough to read (see 3.4), with at most 2 `docReveal`s per video.
- `quill-macro` needs a desk or table surface (dressing or setPiece).

### 3.7 Agents and docs (then run `npm run sync-agents`)

- **scene-director:** use `docReveal` when the narration names something written that matters to the story (a pardon, letter, law, decree, contract, headline, telegram, receipt, will). Choose `raise-unroll` for the reveal or punchline, `push-read` the first time it's shown, and `quill-macro` when someone is writing or planning. Copy the exact key words from the narration into `lines`.
- **scene-reviewer:** fail a scene if the document's text is not readable on the contact sheet, or if a line appears before its word.
- **visual-auditor:** check that the document's wording, seals and typography fit the period, with nothing anachronistic.
- **audio-engineer:** add the four new sounds.
- **Docs:** add a *Document reveal* section to `docs/SCRIPT_SYNTAX.md` and update *Show the word* in `docs/STYLE_GUIDE.md`.

## 4. Build order

1. **Readable document texture and prop:** `docTexture.ts`, `Document3D.tsx`, and the held `document`/`scroll` drawing the real texture; fonts and their license rows. *Result: documents are readable in every close-up already.*
2. **`push-read`:** the `doc-read` camera solve, the schema and planner timings, line reveals and the stamp.
3. **`raise-unroll`:** moving the document from the hand to the camera, plus the roller unroll animation.
4. **`quill-macro`:** the `doc-macro` camera, the quill following the handwriting, and depth-of-field focus.
5. **Sounds, checks, style-bible keys, agents and docs.**

## 5. Tests and verification

- Unit tests: the `doc-read` pose fills `fill_width` within ±3 % in both portrait and 16:9; the timeline converts `atWord` correctly; the hold covers reading time; the checks reject too many lines, overflow into the caption band and a missing holder; the planner places the new sounds.
- A test video (`videos/wizzy-en/doc-reveal-test/`) with one scene for each style, rendered and checked with `npm run qa`. On the contact sheet every line must be readable at 720×1280.
- Run `npm run typecheck`, `npm test` and `npm run sync-agents` before committing.
