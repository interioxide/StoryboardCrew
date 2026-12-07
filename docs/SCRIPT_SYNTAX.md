# Script Performance Tag Syntax

Inline tags make every script **data-driven**: the renderer strips tags cleanly before TTS (`src/script/tags.ts`) while converting them into lip-sync emotional sets, poses, emphasis highlights, head-accent bobs, SFX cues, and camera/music beats.

## Emphasis (`*word*`)
Wrap 1–2 punch words per sentence in asterisks:
```text
Obviously, the Romans *loved* this—until it *backfired*.
```
- **Captions:** Highlights the word in `captions.highlight_color` (`#FFE14D`) even before/after active speech.
- **Host Puppet (when enabled):** Triggers a head-accent bob and gesture pulse synced to the word's Whisper timestamp.

## Expression Tags (`config/expressions.yaml`)
Available tags (15 presets):
`[neutral]`, `[curious]`, `[shocked]`, `[mind_blown]`, `[thinking]`, `[smug]`, `[laughing]`, `[disgusted]`, `[scared]`, `[angry]`, `[sad]`, `[suspicious]`, `[sleepy]`, `[excited]`, `[deadpan]`

Each expression automatically selects the matching Preston Blair emotional mouth set (`talk_neutral`, `talk_happy`, `talk_angry`, `talk_scared`) and optional face FX overlay.

## Pose Tags (`config/poses.yaml`)
Available tags (18 presets):
`[present]`, `[point_object]`, `[point_viewer]`, `[point_up]`, `[count_fingers]`, `[shrug]`, `[facepalm]`, `[think_chin]`, `[whisper]`, `[gasp]`, `[arms_crossed]`, `[lean]`, `[hold_prop]`, `[run_panic]`, `[celebrate]`, `[sneak]`, `[collapse]`, `[peek_from_edge]`

## Audio & Ambience Tags
| Tag | Effect in Render Pipeline |
|---|---|
| `[sting]` | Fires a dramatic musical sting SFX (`sfx_sync_lead_frames` early) |
| `[riser]` | Fires a tension riser SFX leading into a twist |
| `[record_scratch]` | Fires a comic record-scratch interruption |
| `[reveal]` | Fires the signature `fact_ding` sonic brand & marks a music cut/switch |
| `[silence]` | Marks an intentional silent drop beat for punchline contrast |
| `[pause]` | Exempts the scene from automatic internal silence trimming (`max_silence_gap_s`) |
| `[ambience:<name>]` | Requests a licensed ambient bed (e.g. `[ambience:market]`, `[ambience:ocean]`) |

## Motion Control Tags
- `[freeze]`: Deliberately pauses the host's alive-layer motion for comedic freeze-frame timing (exempt from the QA gate's `max_static_s` check).

## Format & Duration (`brief.md` / `script.json`)
- **9:16 Vertical (default):** omit `Format:` in `brief.md` (`"format": "short-9x16"` in `script.json`), hook measured `1.0–3.0 s`.
- **16:9 Landscape:** `Format: 16:9` in `brief.md` (`"format": "landscape-16x9"` in `script.json`), hook up to `5.0 s` (from style bible `formats.landscape-16x9.hook_max_seconds`), `targetDurationSeconds` required, and always ends with `## Outro`.
- **Long-form (either format):** `Duration:` at or above the style bible's `pacing.long_form_from_s` (default `120s`). The body is split into chapters of `pacing.rehook_every_s` (default 45–60 s); the beat that opens a chapter carries a `Chapter: <title>` line (not spoken, like `Sources:`) and opens with a re-hook. `npm run validate` prints `warn long-form:` when chapters are missing or one runs too long.
- **Overlays:** optional `Overlays: captions-only` in `brief.md` (`"overlays": "captions-only"` in `script.json`; channel default `channel.json` `overlays`, `"full"`) draws only the captions (plus the top-right channel watermark) over the picture: no title card, on-screen items or source line. `"hideWatermark": true` drops the watermark too.
- **Logos:** `channel.json` `hideWatermark` and `hideOutroLogo` (both default `false`) set whether a channel's videos omit the top-right watermark and the outro-card logo; a `script.json` `"hideWatermark"` / `"hideOutroLogo"` overrides the channel for one video.
- **Ending:** optional `Ending: payoff` in `brief.md` (`"ending": "payoff"` in `script.json`; channel default `channel.json` `ending`, `"outro"`) ends a 9:16 video on its last payoff shot: no `## Outro`, no outro scene, no follow badge. 16:9 always ends on an outro.
- **Structure:** optional `Structure: explainer | top-n | versus | mystery | then-vs-now` in `brief.md` (`npm run new-video -- --structure <name>`) picks the scriptwriter's beat template.

```text
### b4
Chapter: Saan napupunta ang pera?
Pero heto ang tanong: kanino talaga napupunta ang perang iyon?
Sources: https://example.org/report
```

## Lines That Are Not Spoken (`script.md`)
Like `Sources:` and `Chapter:`, these lines are left out of the narration, its timing and its hash:
- `TitleCard: <3–8 words>` inside `## Hook` — the big text shown over the hook (see `docs/HOOK_FORMULA.md`). The hook scene's headline must show it word for word.
- `OnScreen: <kind>: <text>` in a beat (0–3 per beat) — scripted on-screen text the scene-director copies into that scene's `onScreen`:
  - `pop` — keyword, name or number said in the beat (≤ 6 words)
  - `label` — honesty or credit label such as `Illustration` or `Source: <publisher>` (≤ 8 words)
  - `list` — a `top-n` rank card such as `#3 Socotra, Yemen` (≤ 6 words)
  - `score` — a `versus` tally or verdict line (≤ 8 words)
- `Cta: comment` in a beat — a built-in comment call to action (long-form; set up in `channel.json` `cta`). CTA beats need no `Sources:`. (`Cta: subscribe` is not supported; follow/subscribe belongs in `## Outro`.)

In `script.json`, the scene that speaks a `Cta: comment` beat carries `"cta": "comment"` (draws the comment card), the scene that opens a chapter carries `"chapter"` (becomes a `0:00`-style timestamp in `upload.txt` when YouTube would accept the list: ≥ 3 stamps, each chapter ≥ 10 s), and `OnScreen:` lines become `"onScreen": [{ "kind", "text", "atWord" }]`. Scenes that show data get an automatic `Source: <publisher>` credit from their `sources`; `"sourceCredit": "World Bank, 2024"` overrides it and `""` hides it (on/off and the label word live in `channel.json` `sourceCredit`).

```text
## Hook
Not gold. Not oil. Sand is the resource we're running out of.
TitleCard: The World Is Running Out of Sand?

## Beats
### b5
Cta: comment
Which everyday material do you think will run out next?
```

## Numeric Figures (Years, Money, Measurements)
Always write years, currency amounts, counts, percentages, and measurements as **numeric figures** in scripts so on-screen captions display clean digits:
- Years: `2026`, `1946`, `476`
- Money: `$700`, `$1,500`, `$5 million`, `$1.5B`
- Measurements & counts: `30 tons`, `18,000`, `50,000 miles`, `20%`, `3nm`, `60mph`

The TTS pipeline (`expandNumbersForTts` in `src/render/numbers.ts`) automatically expands numeric tokens into natural spoken English for Kokoro while preserving the digits in captions and `script.md`.

## Full Example
```text
[curious][point_viewer] Why did Roman concrete *outlast* modern steel by two thousand years?
[smug][present] Most builders assume seawater *destroys* stone. [record_scratch]
[shocked][gasp] But Roman mortar actually *heals* itself every time rain hits a crack! [reveal]
[thinking][think_chin] Wait [pause] — [freeze] how did they even discover that? [sting]
```

### Character gaze (`lookAt`)

A character in a `scene3d` scene may set `lookAt`: `"camera"`, `"speaker"` (the character that lip-syncs), or another character's `id`. Reaction beats accept `lookAt` too, switching the gaze from that beat on. When unset, a silent character looks at the nearest other character and a speaking or lone character looks at the camera. Pupils move inside white eyes and make small deterministic saccades.

### Word-timed reactions (`atWord`)

Each item in a character's `reactions` needs exactly one of `atPct` (0..1 of the scene) or `atWord` (0-based index into the scene's narration words, `[tags]` not counted). At render time `atWord` becomes the moment 4 frames before that word is spoken; an index past the last word uses the last word.

### Orbit cameras

`orbit-left`, `orbit-right`, `orbit-around`, `orbit-reveal`, `arc-push` and `spiral-crane` circle the centre of the scene's characters. Indoors (`office`, `lab`, `diner`, `courtroom`) the camera never passes behind the back wall; the wide orbits (`orbit-around`, `orbit-reveal`, `spiral-crane`) are meant for outdoor sets.

### Cuts inside a scene (`scene3d.shots`)

`scene3d.shots` holds up to 4 cuts. Each has `camera`, optional `shot` and `followTarget` (inherits the scene's), and exactly one of `atPct` or `atWord`; an `atWord` cut lands exactly when that word starts. The scene's own `camera`/`shot`/`followTarget` are the opening shot. Characters keep moving on the scene clock across cuts; each shot's camera move runs over its own span. A cut that would cross the line between the first two characters is mirrored back (180° rule). Validation warns when shots average outside `pacing.shot_avg_s` (2.5–3.5 s), when one shot runs past `pacing.shot_max_s` (13 s), when a `static` shot runs past 3 s, when a video uses more than `camera.max_move_kinds_per_video` camera moves, on each `camera.impact_moves` use, and on more than `pacing.max_soft_transitions` soft transitions. A shot (or `scene3d`, for the opening shot) may set `"pushSpeed": "payoff"` so its push-in runs at the fast payoff speed (`camera.push_speed_pct_per_s`).

### Exploded view (`setPieces[].explode`)

`"explode": { "atPct": 0.4, "spread": 1, "holdS": 1.5 }` on a set piece makes its parts fly apart from the piece's centre at `atPct` of the scene (0.5 s), hold for `holdS` seconds, and fly back together (0.5 s). Build the object from its real parts (up to 12) and frame it with `macro-prop-orbit` + `focusSetPiece`.
Use `"atWord": 6` instead of `atPct` to land it on a spoken word.

### Insert shots (`inserts`)

A scene may hold up to 3 `inserts`: `{ "atWord": 7, "kind": "phone"|"document"|"sign"|"ledger"|"clock"|"counter"|"photo", "title": "...", "lines": ["..."], "holdS": 1.2, "accent"?: "#RRGGBB" }`. From that word, an illustrated object fills the frame for `holdS` seconds (0.5–3) over the blurred, dimmed scene, above the caption band. `clock` reads its time from `title` (`"3:00"`); ledger lines may end with `" | STATUS"` for a stamped tag; `counter` shows `title` as a glowing figure.

### In-world info displays (`scene3d.infoBoards`)

Up to 4 `{ "variant": "board"|"screen"|"billboard"|"tag"|"gauge", "title", "lines"?, "pos": [x, y, z], "rotY"?, "scale"?, "color"?, "accent"?, "value"? (gauge needle 0..1), "atWord"? }`. The text is painted on the object inside the set; a screen glows and lights up at `atWord`.

### Transitions

With no `transition`, every scene after the first opens with the style bible's `transitions.default` (`quick_dissolve`, 5 frames). `camera_carry` (8 frames) moves the outgoing 3D camera forward and brings the incoming one in from behind. Validation warns past `transitions.max_showy` showy kinds.

### One-take flight (`fly-between` + `flyTo`)

Camera `"fly-between"` with `"flyTo": [x, z]` (on `scene3d` or a shot) rises off the subject, arcs over the set and lands framing `flyTo`. Validation warns when `flyTo` is missing.

### Group reactions (`groupReactions`)

Up to 4 `{ "atWord", "who": "extras"|"all", "action"?, "expression"?, "fx"?, "lookAt"? }` per scene; the plan adds each to every targeted character's `reactions` (`extras` skips `speaking: true` characters; at most 6 beats per character).

### Flips, money and slow motion

- Part `animate.flip`: `{ "axis": "x"|"y"|"z", "turns": 1, "hop"?: 0.6, "atWord"|"atPct", "durationPct"?: 0.18 }` spins the part and hops it back down.
- VFX `"money-burst"`: banknotes fly up and flutter down.
- `scene3d.slowmo`: `{ "atWord"|"atPct", "durationPct"?: 0.25, "rate"?: 0.3 }` slows the 3D world (characters, props, set pieces, animals, VFX, crowds), then ramps it back into step over 10 frames. Camera, voice and captions keep real time.

### Crowds (`scene3d.crowd`)

Up to 3 `{ "pos": [x, z], "rows"?: 3, "cols"?: 6, "spacing"?: 0.85, "colors"?, "rotY"?, "cheerAtWord"? }` blocks of simple instanced figures that idle and cheer from `cheerAtWord`.
