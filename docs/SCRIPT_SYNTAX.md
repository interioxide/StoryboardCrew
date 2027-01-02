# Script Performance Tag Syntax

Inline tags make every script **data-driven**: the renderer strips tags cleanly before TTS (`src/script/tags.ts`) while converting them into lip-sync emotional sets, poses, emphasis highlights, head-accent bobs, SFX cues, and camera/music beats.

## Emphasis (`*word*`)
Wrap 1–2 punch words per sentence in asterisks:
```text
Obviously, the Romans *loved* this—until it *backfired*.
```
- **Captions:** Highlights the word in `captions.highlight_color` (`#FFE14D`) even before/after active speech.
- **One-takes whose place changes (`Shot: world`):** only marked words are coloured. `*word*` is a key word (yellow), `[danger]*word*` a threat or break (red), `[water]*word*` water or cold (blue). Mark each word of a group, with no space after the tag. Validation warns when two coloured groups would show at once.

## Expression Tags (`config/expressions.yaml`)
Available tags (16 presets):
`[neutral]`, `[curious]`, `[shocked]`, `[mind_blown]`, `[thinking]`, `[smug]`, `[laughing]`, `[disgusted]`, `[scared]`, `[angry]`, `[sad]`, `[suspicious]`, `[sleepy]`, `[excited]`, `[deadpan]`, `[grin]`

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
| `[silence]` | Marks an intentional silent drop beat for punchline contrast (a note only: it mutes nothing; use `"sfx": false` on the scene for that) |
| `[pause]` | Exempts the scene from automatic internal silence trimming (`max_silence_gap_s`) |
| `[ambience:<name>]` | Requests a licensed ambient bed (e.g. `[ambience:market]`, `[ambience:ocean]`) |

## Motion Control Tags
- `[freeze]`: Deliberately pauses the characters' alive-layer motion for comedic freeze-frame timing (exempt from the QA gate's `max_static_s` check).

## Format & Duration (`brief.md` / `script.json`)
- **9:16 Vertical (default):** omit `Format:` in `brief.md` (`"format": "short-9x16"` in `script.json`), hook measured `1.0–3.0 s`.
- **16:9 Landscape:** `Format: 16:9` in `brief.md` (`"format": "landscape-16x9"` in `script.json`), hook up to `5.0 s` (from style bible `formats.landscape-16x9.hook_max_seconds`), `targetDurationSeconds` required, and always ends with `## Outro`.
- **Look:** `Look: realistic` or `Look: illustrated` in `brief.md` (`"look": "realistic"` in `script.json`; the two must match). `npm run new-video` writes it from the channel's `render_flags.look`, or from `--look <name>`. It is kept with the video, so changing the channel later never changes a finished video; a video that names no look is illustrated. In the realistic look the same words in `scene3d` (`ground`, `backdrop`, `weather`, `water`, `lighting`, `vfx`, `props`, `setPieces`) draw natural land, sky, water, smoke, fire and materials without outlines. Maps, infographics, captions and the outro keep their design, and so do 2D people and crowds.
- **Finish:** `Finish: cinematic` or `Finish: standard` in `brief.md` (`"finish": "cinematic"` in `script.json`; the two must match). It needs the realistic look. `npm run new-video` writes it for realistic videos from the channel's `render_flags.finish`, or from `--finish <name>`. A video that names no finish is standard and keeps its drawing. The cinematic finish needs no other words in the script; its strengths and the film grade of each lighting mood are in `finish_3d` in the style bible.
- **Characters (3D is the default for new realistic videos):** `Characters: 2d` or `Characters: 3d` in `brief.md` (`"characterStyle": "3d"` in `script.json`; the two must match). 3D people need the realistic look and never take a `photoHead`. `npm run new-video` writes the line: what `--characters` names; without it, `2d` for the illustrated look and with `--photo-heads`, `3d` for other one-takes, and otherwise the channel's `render_flags.characters`. 2D people and photo heads work in a one-take with `Shot: places`. With `Shot: world` they don't: validation fails for `PhotoHeads: on`, and for `Characters: 2d` in the realistic look. A video that names none has 2D people. In a 3D video every character with an `id` needs `"gender": "female"` or `"male"`, which shapes the body and face; validation names the ones without. 2D people ignore it. Faces and hair: see "3D faces and hair" below. Example:

  ```json
  { "look": "realistic", "characterStyle": "3d", "scenes": [{ "characters": [{ "id": "ana", "role": "citizen", "gender": "female" }] }] }
  ```

- **Camera:** `Camera: one-take` (no cuts), `one-take-cuts` (1 to `world.max_cuts` cuts) or `scenes` (neither `world` nor `oneTake`). A one-take is either a `world` that changes, or one shot through the places of its scenes (`"oneTake"`, the same value as `Camera:`); set in `brief.md`, from `npm run new-video -- --camera <style>`. Validation fails when the script does something else; a brief without the line is not checked.
- **Long-form (either format):** `Duration:` at or above the style bible's `pacing.long_form_from_s` (default `120s`). The body is split into chapters of `pacing.rehook_every_s` (default 45–60 s); the beat that opens a chapter carries a `Chapter: <title>` line (not spoken, like `Sources:`) and opens with a re-hook. `npm run validate` prints `warn long-form:` when chapters are missing or one runs too long.
- **Overlays:** set per video with `Overlays: captions-only|full` in `brief.md` (`"overlays"` in `script.json`); channels have no setting. The default, `captions-only`, draws only the captions (plus the top-right channel watermark) and the infographic cards over the picture: no title card, bullets or on-screen items (see Cinematic infographics below). `"hideWatermark": true` drops the watermark too.
- **Logos:** `channel.json` `hideWatermark` and `hideOutroLogo` (both default `false`) set whether a channel's videos omit the top-right watermark and the outro-card logo; a `script.json` `"hideWatermark"` / `"hideOutroLogo"` overrides the channel for one video.
- **Pronunciation overrides:** optional top-level `"pronunciation": { "Baste": "Bas-te" }` in `script.json` overrides TTS pronunciation for that video only (merged over `channels/<id>/pronunciation.yaml`) while keeping captions and `script.md` spelled as written.
- **Ending:** optional `Ending: payoff` in `brief.md` (`"ending": "payoff"` in `script.json`; channel default `channel.json` `ending`, `"outro"`) ends a 9:16 video on its last payoff shot: no `## Outro`, no outro scene, no follow badge. 16:9 videos with separate scenes always end on an outro; a 16:9 one-take ends on its last picture.
- **Calm outro:** `"calm": true` in the outro scene's `templateProps` (`call-to-action`) drops the rays, sparkles and drifting motes for sober stories. Leave it out for the normal card.
- **Shoutout (manual via prompt only):** omitted by default and never auto-added. When explicitly requested with profile screenshot image(s) saved in `videos/<channel>/<slug>/`, add `## Shoutout` in `script.md` (spoken narration, no `Sources:` line) and a `role: "shoutout"`, `template: "shoutout"` scene in `script.json` with `templateProps: { image: "profile.png" }` or `templateProps: { images: ["p1.png", "p2.png"], title?: "Shoutout!" }`. It renders over the outro's dark spotlight + festive VFX backdrop with no logo, no Follow button, and no captions, cycling multiple screenshots sequentially across the scene.
- **3D Jump Altitude, Attached/Hollow Set Pieces & Tracking Cameras:** `characters[].choreography[]` accepts optional `y` (`-4..30`) for smooth takeoff-crouch + parabolic airborne leaps with automatic takeoff/landing dust clouds; `scene3d.setPieces[]` accepts `attachTo` (character id/role to ride with crouch compression & flight bank) and `hollow: true` (non-ejecting furnaces/cages/bars); `scene3d.camera` / `shots[].camera` supports `"front-follow"` (hero front-facing flight/run tracking) and `"orbit-follow"` (smooth mid-flight orbital tracking); `characters[].action` includes `"eat_fruit"` (with animated bite mark & falling food residue).
- **Going out of sight:** `characters[].hideAtPct` (0..1) removes a character who has gone down a chimney, into a hole or through a doorway. They shrink toward their feet for 0.3 s before it, so end their choreography at the opening just before that point. Moving a character behind the object is not enough: they still show around it. A character's own `y` is added to the choreography `y`, so set the height in one place only.
- **Structure:** optional `Structure: explainer | top-n | versus | mystery | then-vs-now` in `brief.md` (`npm run new-video -- --structure <name>`) picks the scriptwriter's beat template.

```text
### b4
Chapter: Saan napupunta ang pera?
Pero heto ang tanong: kanino talaga napupunta ang perang iyon?
Sources: https://example.org/report
```

## Lines That Are Not Spoken (`script.md`)
In a one-take whose place changes (`Shot: world`) a beat may also carry `Turn: problem`, `Turn: fix` or `Turn: result`, or several in order (`Turn: fix, problem`). `npm run validate` prints `warn one-take:` when fewer than 3 problems are answered, more than 12 s pass without a turn, the script is over the channel's word limit, or it has an outro.

Like `Sources:` and `Chapter:`, these lines are left out of the narration, its timing and its hash:
- `TitleCard: <3–8 words>` inside `## Hook` — the big text shown over the hook (see `docs/HOOK_FORMULA.md`). The hook scene's headline must show it word for word.
- `Direction: <cue>` in a beat (optional) — non-spoken cinematic note for `scene-director` and `audio-engineer` (mood, camera/visual focus, ironic contrast, or sound intent).
- `OnScreen: <kind>: <text>` in a beat (0–3 per beat) — scripted on-screen text the scene-director copies into that scene's `onScreen`:
  - `pop` — keyword, name or number said in the beat (≤ 6 words)
  - `label` — honesty or credit label such as `Illustration` or `Source: <publisher>` (≤ 8 words)
  - `list` — a `top-n` rank card such as `#3 Socotra, Yemen` (≤ 6 words)
  - `score` — a `versus` tally or verdict line (≤ 8 words)
- `Cta: comment` in a beat — a built-in comment call to action (long-form; set up in `channel.json` `cta`). CTA beats need no `Sources:`. (`Cta: subscribe` is not supported; follow/subscribe belongs in `## Outro`.)

In `script.json`, the scene that speaks a `Cta: comment` beat carries `"cta": "comment"` (draws the comment card), the scene that opens a chapter carries `"chapter"` (becomes a `0:00`-style timestamp in `upload.txt` when YouTube would accept the list: ≥ 3 stamps, each chapter ≥ 10 s), and `OnScreen:` lines become `"onScreen": [{ "kind", "text", "atWord" }]`. Always store **full article URLs** in `research.md` and `script.md` `Sources:` lines (never bare homepage domains); video/upload source credits stay **homepage-only** — on-screen `Source: <publisher>` badges use the publisher/domain (`src/render/sources.ts`), and `metadata.description`'s `Sources:` list uses unique homepage-only origins (e.g. `https://www.bworldonline.com/`). `"sourceCredit": "World Bank, 2024"` overrides the on-screen credit and `""` hides it (on/off and the label word live in `channel.json` `sourceCredit`).

- **Rolling numeric tickers (`scene.numberTickers`):** up to 4 NumberFlow-style rolling-digit callouts per scene (`{ from?: 0, value, decimals?, prefix?, suffix?, label?, atWord?, durationS?: 0.9, holdS?, position?: "upper-center" | "top-left" | "above-captions", color?, sfx?: true }`). Renders in both `full` and `captions-only` overlay modes; same-position tickers in one scene automatically hand off when the next one starts.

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

The TTS pipeline (`expandNumbersForTts` in `src/render/numbers.ts`) automatically expands numeric tokens into natural spoken English for Kokoro while preserving the digits in captions and `script.md`. Tagalog ages are the exception: `14 anyos` is said "katorse anyos" (the caption still shows `14 anyos`). On Tagalog channels, narration writes counts from 1 to 10 as Tagalog words instead of figures: `tatlong pulis`, `limang minuto` (see `docs/TAGALOG_GUIDE.md` §10).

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

### Holding in both hands (`characters[].holding`)

`"holding": { "kind": "gold" }` puts something in front of the character with both hands on it: `gold` (open casket), `frankincense` (lidded censer), `myrrh` (flask) or `gift-box`; `color` is optional. The arms stay on it whatever the action, so use head and face reactions. Never fake a held item with a floating set piece.

To hand it over, add `"passTo": "<character id>"` (with `passAtPct`, default 0.35, and `passDurationPct`, default 0.45): the giver reaches out, the receiver takes it and keeps it. Stand the two about 1.0–1.2 apart at nearly the same `z`, facing each other.

### Coca-Cola bottle (`appearance.weaponOrProp`)

`{ "style": "cola-bottle", "scale": 1.4 }` puts a glass bottle with the real Coca-Cola wordmark in the character's hand. The wordmark is a trademark (see `assets/LICENSES.csv`): use it only where the story is about the brand.

### Illustrated objects (`setPieces[].object`)

A set piece can name a ready-drawn object instead of listing `parts`:

```json
{ "name": "rice_sack", "pos": [1.2, 0, -0.5], "object": { "name": "sack" } }
```

Names: `chair`, `table`, `bed`, `shelf`, `lamp`, `pot`, `book`, `rug` (household); `stone-house`, `nipa-hut`, `wooden-house`, `concrete-house`, `bahay-na-bato`, `mudbrick-house`, `market-stall`, `wall`, `door`, `window`, `stairs`, `column`, `lantern-post` (buildings and street); `clay-jar`, `sack`, `crate`, `basket`, `barrel`, `pouch`, `coins`, `bread` (food, goods, containers); `lantern`, `hammer`, `shovel`, `sword`, `shield`, `drum`, `bell`, `candle-stand`, `scroll` (tools and special items). Optional: `size` `[width, height, depth]`, `color`, `secondaryColor` (bands, tie, roof or awning stripe), `seed` (small differences between copies). An unknown name fails validation, which suggests the closest ones. The sword stands point down and the bell hangs in its own stand. **Houses.** In the realistic look the six houses are built in full: set-back windows with rooms behind them, planked doors, and roofs of real thatch, tiles, shingles or metal sheet. `color` paints the walls and `secondaryColor` the roof. Windows are lit at night; `lit: true` or `false` decides it yourself, and `lightsOn: { "atWord": 13 }` keeps them dark until that word. The same houses fill towns, villages and wide shots. In the illustrated look the five new names share the `stone-house` drawing. `npm run validate` warns when a realistic video builds a house from `parts`. A spoken building never triggers the automatic close-up in the realistic look.

A hand-built piece is never swapped for a library object because of its name.

Hand-built parts are drawn by the same rules: parts whose `material` is matte, plastic, ceramic, wood, stone, rock, plaster, stucco, metal or fabric (or unset) get rounded edges, a surface pattern sized in metres, shading at the foot and joints, and an ink edge (`inkOutline: false` turns it off). Other materials and special shapes keep their own look.

### Gravity (set pieces)

At render, a set piece that floats is lowered onto what is under it (a piece or the floor), and one sunk into a tabletop or the floor is raised. Its contact shadow falls on whatever it rests on. `npm run validate` warns about each move and about a stack whose middle is not over its support.

Left where authored: pieces that already touch something, ride a character (`attachTo`), animate, appear, vanish or explode, are tilted (`rotX`/`rotZ`), hang or fly by name (lamp, lantern, sign, flag, painting, screen, cloud, roof and the like), stand by a prop, dressing item or character, hang high indoors, or are in water, space or vehicle interiors. To keep any other piece in mid-air, set `"placement": "free"` on the piece or the scene.

### Offline geographic maps (`geoMap`)

A scene may set `geoMap` (instead of `scene3d`) to render an offline Natural Earth 50m/10m vector map with `from → to` camera fly-in, `pins`, `zones`, and `theme` (`"vice-twilight" | "editorial-parchment" | "satellite-dark" | "paper-atlas"`):
- **Projection, 2.5D tilt, route-following & continuity:** Set `projection: "globe"` for a shaded 3D orthographic globe, or `pitch` (`0..45`) and `bearing` (`-45..45`) on `from`/`to` for 2.5D tilted Mercator flyovers. Optional `followRoute: "auto" | true | false` (default `"auto"`) smoothly rotates the globe or pans the map along the primary tracking line whenever pins/waypoints are too far apart to frame comfortably in one view. Set `continuesShot: true` on consecutive `geoMap` scenes with matching projection and theme to flow seamlessly from the previous scene's final camera pose.
- **3D globe renderer (`renderer`):** `"svg"` (default) is the SVG map above. `"globe3d"` draws a lit WebGL paper-relief globe: raised land with side-lit relief and inked borders, sea in depth bands that deepen away from every coast, a hairline graticule that switches to finer steps as you zoom, and a log-scale globe-to-region dive from `from` to `to`, landing on `to`'s `pitch` and `bearing`. Close views (high `to.zoom`) bake extra 10m coastline detail for that region. Pins, routes, zones, factions, territories, labels, widgets and `atWord` timing work the same; anything on the far side of the globe is hidden. It is always a globe: `projection: "mercator"` with it fails validation, and a `continuesShot` scene must keep the previous scene's `renderer`. Fully offline; the first frame of a render tab takes a few seconds to bake its textures.
- **`paper-atlas` theme:** ochre paper land, slate sea, gold / cyan / vermilion accents and cream labels. Made for `globe3d`, and also works on the SVG map; `globe3d` accepts every theme.
- **High-res & physical layers:** Set `detail: "high"` for 10m coastlines, `showOceans: true` for italic ocean/sea labels, `showRivers: true` for curated major world rivers, and `showLakes: true` for lakes (Natural Earth 10m; flat map only). Without `showLakes`, inland lakes look like land.
- **Zoom:** `zoom` runs from `0.6` (world) through about `18` (a large island) to `360` (one city; flat map only). A city-region map such as Metro Manila needs about `150`-`200`. Coastlines are 10m data, so don't use the map for street-level detail.
- **Plain place names (`labels`):** Up to 8 `{ text, lat, lon, size?: "md" | "lg", anchor?: "start" | "middle" | "end", color?, atWord? }`, drawn as text with no pin (flat map only). `anchor: "start"` runs the text to the right of the point and `"end"` to the left. Use them when pins would crowd each other or suggest an exact spot. They are not moved to avoid overlaps, so check a still.
- **Multi-color factions (`factions`):** Up to 6 groups `{ countries, color, label?, spread?: "simultaneous" | "sequential", atWord? }` (takes precedence over legacy `highlightCountries`).
- **Verified sub-national regions (`regions`):** Up to 8 regions `{ country, name, color, borderColor?, label?, atWord? }` resolved from offline Natural Earth 10m Admin-1 boundaries (`assets/maps/admin1-10m.json`) and macro-region aliases (`config/map-regions.json`, e.g., `Philippines`: `Mindanao`, `Visayas`, `Metro Manila`, `Balance Luzon`, `Luzon`, or any global state/province). Always prefer `regions` over guessed rectangular `territories` for real modern places.
- **Custom territories (`territories`):** Up to 6 custom polygons `{ points: [[lon, lat], ...], color, borderColor?, label?, atWord? }` for historical empires or custom non-modern zones (≥3 distinct vertices; winding is auto-normalized).
- **Multi-waypoint routes (`routes`):** Up to 6 routes `{ waypoints: [[lon, lat], ...], color?, label?, showDistance?, marker?: "arrow" | "ship" | "plane" | "army" | "train" | "dot" | "none", line?: "dashed" | "solid", atWord? }` (for a fixed feature such as a fault line or border, use `marker: "none"` with `line: "solid"`; legacy singular `route` remains supported).
- **Editorial widgets & host PiP:** Set `widgets: { legend?, scaleBar?, yearTicker?: { from, to?, era? } }`, `pin.flag` (ISO-2 badge), and `hostOverlay: { corner: "bottom-left" | "bottom-right", size?: "sm" | "md" }` (mounts the scene's `characters[0]` in a framed lip-synced PiP card).
- **Word sync & SFX:** Optional `atWord` on pins, zones, routes, factions, and territories resolves to exact scene-local frames in `src/render/plan.ts`. Automatic offline map SFX (fly-in glide, pin pops, route draw, zone ping) are scheduled unless `sfx: false`.

### Cinematic infographics

Infographic templates (`category: "infographic"` in `config/templates.json`: `data-chart`, `size_comparison`, `stat-pop`, `timeline`, `comparison-split`, `then-vs-now`, `myth_vs_fact`, `did-you-know`, `map-pin`, `ranking-race`, `gauge`, `process-flow`, `pictogram`) draw an animated card over the scene's 3D or map picture. Colors, springs, stagger and depth come from the style bible's `infographics` block.
- **Always on:** infographic templates draw in every video, `captions-only` (the default) and `full`, in both presentations; there is no per-scene switch (an old `"infographic": true` is ignored). Other templates (`title-card`, `character-bullets`, `whiteboard-sketch`, `host_plus_*`, `full_cutaway`) follow the overlay mode as before, so a plain story beat with nothing to chart can use one of them and stay a clean 3D shot in `captions-only`. On-screen `Source: …` credits on data scenes follow the video's `SourceCredit: show` choice (`brief.md`; hidden by default); a data scene without `sources` needs `sourceCredit` (`validate` warns).
- **Element timing (`atWord`):** each element can appear on a spoken word (0-based, scene-local): `stat-pop`, `gauge`, `pictogram`, `size_comparison` take `atWord` (pictogram also `highlightAtWord`); `timeline` events and `process-flow` steps take `atWord`; `data-chart` takes `labelAtWords[]` (one per label), `series[].atWord` and `highlight.atWord`; `ranking-race` takes `stepAtWords[]`; `comparison-split`, `then-vs-now` and `myth_vs_fact` take `leftAtWord` / `rightAtWord`. Without them, elements stagger in after the card. `validate` warns when an `atWord` is past the scene's last word.
- **Charts (`data-chart`):** `chartType` is `bar`, `stacked-bar`, `line`, `area`, `pie` or `donut`; up to 6 `labels` and 3 `series` (`{ name, values, color?, atWord? }`); optional `unit` and `highlight: { index, note (≤24 chars), atWord? }` (a callout on one label).
- **New templates:** `pictogram` (`{ label, total 2–100, count, icon?, highlightCount?, highlightIcon?, highlightLabel?, countLabel?, valueText? }`), `gauge` (`{ label, value, max? (100), style?: "ring" | "semicircle", unit?, prefix?, decimals?, bands? }`), `ranking-race` (`{ title, steps (2–6), items: [{ name, values (one per step), color?, icon? }] (3–8), unit? }`) and `process-flow` (`{ title?, steps: [{ label, icon? }] (2–6) }`).
- **Icons:** `icon` names come from `config/infographic-icons.json` (bundled Phosphor icons, MIT), e.g. `person`, `people`, `coin`, `house`, `plant`, `drop`, `calendar`, `grain`. Unknown names fail validation. `validate` warns when a pictogram's icons would be smaller than `infographics.min_icon_px`.
- **Preview:** the Remotion Studio compositions `InfographicGallery` (9:16) and `InfographicGalleryWide` (16:9) show every infographic template with sample data.

### Document reveal (`scene3d.docReveal`)

Zoom in on a document so the viewer can read it (reference Short `jpFJ8Z_F-qU`). One per scene, at most `document_reveal.max_per_video` (2) per video.

```json
"docReveal": {
  "atWord": 6,
  "style": "push-read",
  "holder": "knight",
  "kind": "scroll",
  "title": "Pardon",
  "smallPrint": "absolves the bearer of the sin of",
  "lines": [{ "text": "One Crime", "atWord": 8, "hand": true }, { "text": "Next Week", "atWord": 11, "hand": true }],
  "stamp": { "text": "FORGIVEN", "atWord": 14 },
  "strike": { "text": "40 coins", "replace": "400 coins!" },
  "holdS": 1.6
}
```

- `style`: `push-read` (the camera pushes toward the paper in the holder's hand, then the paper lifts to face the lens), `raise-unroll` (the holder raises a scroll that flies to the lens and unrolls; needs `holder`), `quill-macro` (a low close-up of a quill writing the lines on paper at a grazing angle, background blurred; in `vintage`, `modern` and `futuristic` scenes the quill is a ballpoint pen).
- `kind`: `scroll` | `paper` | `letter` | `newspaper` | `contract` | `ledger` | `telegram` | `phone` | `id-card` | `receipt`.
  - Paper by era: ancient to early-modern get parchment, period type and a boxed drop cap; `vintage` gets white paper and typewriter type; `modern` and `futuristic` get white paper in clean print (Montserrat). Telegrams stay typewritten in every era.
  - `phone`: a phone in the hand; the camera reads its chat screen. `title` is the contact's name, `smallPrint` their status (`"online"`), and each line is a chat bubble that pops in on its word with a ping; `"me": true` puts the bubble on the right in blue (sent by the holder). No `stamp` or `strike`. Bubbles hold about 15 characters.
  - `id-card`: an ID, licence or badge with a coloured header band (`title`, e.g. `"Driver License"`), a photo silhouette, the key lines beside it (`smallPrint` = the card number) and a chip. A `stamp` such as `"VOID"` lands under the lines. No `strike`.
  - `receipt`: a till receipt with a torn foot, typewritten: shop name (`title`), date line (`smallPrint`), the key lines between dashed rules, then the struck figure, the stamp (e.g. `"PAID"`), item rows and a barcode.
  - `phone`, `id-card` and `receipt` cannot use `quill-macro` (they are not written by hand).
- `lines`: 1–4 key lines of at most 22 characters (`document_reveal.max_line_chars`). A line with `atWord` inks on that word; lines without it are already printed (written one after another in `quill-macro`). `hand: true` writes the line in handwriting. On a `push-read` document that its `holder` is really holding (except a `phone`), every line is already written, so line timings do nothing.
- `lines[].crossOut`: `{ "atWord": 6 }` draws a red pen stroke through that line on its word (just after the paper lands when untimed). Not for `phone`.
- `stamp.onLine`: puts the stamp on that key line (1 = the first) instead of below them all, and moves the key lines to the left so both stay readable, e.g. `"BINURA"` on the date that was erased.
- `holder` gets a `document`/`scroll` prop automatically and shows the same document. In `push-read`, a holder facing front shows a paper sheet or scroll in both hands at the chest until it lifts. A quill left over from an earlier scene is put away, unless the holder writes in this one (`write`, `sit_write`, `sign_law`); any other held item keeps the hands busy, and the paper then appears only as it lifts. The paper holds until it has been on screen long enough to read (`read_wps`, `min_hold_s`, or `holdS`), then drops out of frame.
- Sounds are added automatically: a paper rustle as it lifts, an unroll, a quill scratch per handwritten line, a message ping per phone bubble, and a stamp thud.
- `npm run validate` checks the holder, the line count and length, that the text is at least `min_text_height_pct` of the frame height, and that the word timings are in order and inside the narration.

### Character acting & seated poses (`characters[].action`)

In addition to standing actions, characters at desks, computers, tables, classrooms, courtrooms, or press benches should use seated acting poses: `sit_idle`, `sit_talk`, `sit_type`, `sit_write`, `sit_read`, `sit_shocked`, `sit_raise_hand`, `sit_cheer`, `sit_sleep`, `sleep_desk` (plus `seated_perch`, `seated_lounge`, `feet_on_desk`, `spin_chair`, `seated_slumped`), with a `chair`/`armchair`/`bench` dressing item behind them. Give the sitter the chair's `x` and a `z` 0.21 in front of its centre (chair z −0.36 → sitter z −0.15): a sitter who gets up (`slam_desk`, `sign_law`, any standing action) steps to the front of their chair by itself and returns to the same spot when they sit again, so don't move them for it; validation warns when the seat would cover their legs, and about a sitting character with no chair, armchair, sofa, bed, bench, stool or throne under them.

Scenario actions also include diplomacy/conflict (`handshake`, `surrender`, `argue`, `shove`, `pat_shoulder`, `beckon`, `cover_ears`, `cover_eyes`), media/court/tech (`phone_call`, `scroll_phone`, `podium_speech`, `gavel_bang`, `megaphone_shout`, `take_photo`), science/espionage (`binoculars`, `telescope_look`, `eavesdrop`, `pour_flask`, `read_map`, `steal_grab`), travel/labor (`steer_wheel`, `ride_mount`, `ride_moto`, `march`, `dig_shovel`, `climb_ladder`, `swim_stroke`), rest (`sleeping` — horizontal bed/floor sleep with slow breathing, closed eyes, and floating `zzz` FX), body/hand gestures (`peace_sign`, `ok_sign`, `double_thumbs_up`, `finger_guns`, `stop_hand`, `chef_kiss`, `rock_on`, `air_quotes`, `hand_to_heart`, plus `nod`, `head_shake`, `shrug`, `thumbs_up`, `thumbs_down`), and social/comedy beats (`toast_drink`, `double_take`, `count_money`, `wipe_sweat`, `beg_plead`, `mic_drop`, `faint`, `big_laugh`). `big_laugh` is a full-body belly laugh with a 2.8 s cycle (head back holding the belly, then doubled over slapping a knee) and its own laughing face, for standing characters.

You can also pass `gesture` on a character, `reactions[]` beat, or `groupReactions[]` (`"none"`, `"nod"`, `"head_shake"`, `"shrug"`, `"thumbs_up"`, `"thumbs_down"`, `"peace_sign"`, `"ok_sign"`, `"double_thumbs_up"`, `"finger_guns"`, `"stop_hand"`, `"chef_kiss"`, `"rock_on"`, `"air_quotes"`, `"hand_to_heart"`) to layer head, one-arm, or two-arm gestures on top of any standing, seated, or walking base `action` without breaking its posture.

### Authored arm moves & hand reaches (`motionSegments`, `handTargets`, `inkPath`)

Walking, sprinting and hopping legs are solved with 2-bone inverse kinematics: the lower foot stays planted on the floor, the other swings on a lifted arc, knees bend backward, and the stride eases in from standing and out to a stop (about 0.15 s). Nothing to set.

- `motionSegments` (up to 8): `{ "arm": "right"|"left"|"both", "pose": "rest"|"reach"|"offer"|"receive"|"retract", "start", "end", "ease"?, "phaseStart"?, "phaseEnd"? }`. `start`/`end` are scene fractions with `end > start`. The arm eases from wherever it was to the key pose (each pose is for that arm, raised outward), holds between segments and after the last. `phaseStart`/`phaseEnd` (0..1) play only part of a move. Eases: `smooth` (default), `linear`, `inCubic`, `outCubic`, `inOutCubic`, `outBack`, `outElastic`.
- `handTargets` (up to 6): `{ "arm", "atPct"|"atWord", "point": [x, y], "space"?: "partner"|"rig", "durationPct"?, "ease"? }`. `point` is the hand's position from that shoulder in rig units (the arm is 0.72 long), y up. `"partner"` (default) measures x toward the side the character acts toward; `"rig"` uses the character's own right (+). The hand eases on over 0.08 of the scene, holds `durationPct` (default 0.2), then eases back. `atWord` lands 4 frames before the word, like `reactions`.
- `turnsPage` (3D people): `{ "arm"?: "right"|"left", "piece": "<set piece name>" }`. The hand turns that page: fingers under it and thumb on top at the free edge, over the top, then flat fingers lay it down, with a paper rustle as it lifts. The set piece is the page alone: its first part is a thin box with `pivot` on the spine (negative x) and `"animate": { "flip": { "axis": "z", "turns": 0.5, "hop": 0, "atPct", "durationPct" } }`. Place and timing come from there, so never copy them into `handTargets`; a `handTargets` entry may still say where that hand is before and after. Turn the piece so that the page starts on that hand's side.
- Arms stay inside anatomical joint limits (a soft clamp), and an elbow never rides above the shoulder while the hand hangs below it.
- `inkPath`: `{ "mode": "continuous", "sag"?: 0..0.25 }` draws each arm as one curved ink stroke that sags by `sag` (clamped to a quarter of the arm) instead of bending at the elbow; `{ "mode": "two-bone" }` keeps the elbow. Without it, open `reach`/`offer`/`receive` segments ease into a gentle curve automatically. 2D people only; validation warns when a 3D video uses it.
- `npm run validate` plays these moves frame by frame and warns when a joint jumps more than half its bone length in one frame (a reaction's built-in cartoon pop may reach 0.6). Fix it with a longer segment or a gentler ease.

### Carrying a character into the next scene (`continues`)

Set `"continues": true` on a character whose `id` was also in the previous scene. They start with the action, expression and face effect they ended that scene with, so someone crying is still crying after the cut and someone who fell is still down.

- Any action, expression or `fx` you set replaces the carried one, easing in from it. `standing` and `neutral` count as not set; to recover, add a reaction to them.
- **Clothes and held items** carry over too. Set one part (a hat, a coat) to change only that; `appearance.weaponOrProp.style: "none"` puts the item down.
- **Place:** between two 3D scenes in the same place (same `ground`, `water`, `enclosure` and `backdrop`), they start where they ended. Set `x`, `z`, `position` (left or right) or a waypoint at `atPct: 0` to place them yourself.
- **Movement:** someone still walking, running, hopping or swimming as the scene ends (last waypoint at `atPct: 1`, or `running` with no waypoints) doesn't stop at the cut. They head for the next scene's waypoints. With none, they keep going the same way and stop at the edge of the stage; a new `action`, or a position with no waypoints, stops them.
- **A new place:** someone walking comes in from the matching side, and people in a chase keep their distance. Someone standing is placed by the scene.
- `memory_fade` and `time_sweep` jump in time, so place and movement don't carry over them.
- Validation fails if the character wasn't in the previous scene. It warns about a time jump, a character who jumps or turns back at the cut, and one who reaches the edge of the stage.

```json
{ "id": "s4", "characters": [{ "id": "thief", "role": "citizen", "choreography": [{ "atPct": 0, "x": -5, "z": 2 }, { "atPct": 1, "x": 3, "z": 2, "mode": "sprint" }] }] },
{ "id": "s5", "characters": [{ "id": "thief", "role": "citizen", "continues": true }] }
```

### Fading a character in (`emerge`)

`"emerge": { "startPct": 0.3, "endPct": 0.6, "initialOpacity"?: 0.3 }` hides a character until `startPct`, then fades them in until `endPct`, for example a clone stepping out of someone's body.

### Story actions

Full-body acting with its own legs, face and props. Each one eases in, loops without a seam, and eases out.

| Use | Actions |
|---|---|
| Everyday emotion | `fan_self`, `shock_bill`, `empty_pockets`, `weep`, `hug`, `kneel_hug`, `cradle_baby`, `cradle_baby_guard`, `point_laugh`, `trip_fall`, `crawl`, `interview_mic` |
| Filipino life | `mano_po`, `karaoke_sing`, `eat_kamayan`, `sign_of_cross`, `jeepney_hang` |
| History and work | `plant_rice`, `carry_on_head`, `hammer_forge`, `push_cart`, `ring_bell` |
| Crime and conflict | `handcuffed`, `dragged_away`, `punch`, `dodge`, `hide_under` |
| Body and health | `cough_sick`, `shiver_cold`, `limp`, `yawn_stretch`, `wake_startled` (seated) |
| Modern life | `selfie`, `livestream`, `check_watch`, `cast_vote` |
| Seated | `sit_laugh`, `sit_eat`, `sit_weep` |

- **Bicycle and motorcycle riders (`ride_moto`):** the rider sits in side view with one leg on each side of the bike. Attach the bike to the rider (`attachTo`) and give the set piece a `footrest` so the feet land on it: `"footrest": { "pos": [-0.02, 0.5] }` for fixed footpegs, or add `"crank": 0.1` for pedals that turn as the bike travels. The renderer draws the pegs or pedals, so don't build them as parts. Put the seat height in the character's `y` (about `0.3` for a saddle top near `1.18`) and leave `y` out of `choreography`, which would lift the bike off the road. Set the bike's `pos` z to 0. Keep the footrest about 0.3 in front of the hips. Validation warns when a ridden bike has no footrest, the legs can't reach it, or the bike is lifted.
- A `hug` wraps around the other person's upper back, at a height that follows both builds, with one arm behind them. Don't give either hugger something to hold (`attachTo`) at the same moment, and hug back both ways so it reads as a hug.
- `hug`, `mano_po`, `punch`, `interview_mic` and `dragged_away` need a second character within 4 units; the actor moves to the right distance by itself. A lone character gets a warning.
- The other person reacts by themselves if they are only `standing`:

  | Done to them | They |
  |---|---|
  | `punch`, `shove` | `take_hit` |
  | `hug` | `hug` back |
  | `handshake` | `handshake` |
  | `mano_po` | `offer_hand` |
  | `dragged_away` | `pulling` |
  | `arrest` | `surrender` |
  | `pat_shoulder`, `interview_mic` | `nod` |

  Any action you script for them wins, and `"react": false` turns it off. You get a warning when no one can react.
- A held `prop`, `weaponOrProp` or `offhand` replaces the action's own hand prop.
- `cradle_baby_guard` holds a swaddled baby in one arm and guards with the other. It is the one action that keeps its baby when the character also holds a weapon. With `appearance.weaponOrProp` in the right hand (the default), the baby sits in the left arm. The right arm braces the spear or sword out in front at chest height, point angled toward the threat. With `appearance.weaponHand: "left"`, the baby is in the right arm and the left fist holds the weapon out to the side.
- `appearance.weaponHand` (`"right"` by default, or `"left"`) says which hand holds `weaponOrProp`. A left-hand spear still leans clear of the face.
- Actions with modern props (`selfie`, `karaoke_sing`, `check_watch` and so on) fail validation in scenes set before their era.

**Dancing:** use `dance` (a smooth, flowing sway), with `stand` or slow `walk` choreography. Never use `shake_panic` or `hop`: they look like frantic shaking. Each dancer keeps their own rhythm.

**Facing:** `facing` (16-way, 22.5° steps: `front`, `front-front-right`, `front-right`, `right-front-right`, `right`, `right-back-right`, `back-right`, `back-back-right`, `back`, `back-back-left`, `back-left`, `left-back-left`, `left`, `left-front-left`, `front-left`, `front-front-left`) on a character, a reaction, or a choreography waypoint, plus optional `facingMode: "world" | "screen"` on a character (default `"world"`). In `"world"` mode, 3D scenes resolve character orientation continuously across all 360° relative to the active 3D camera (morphing head silhouettes, smooth limb depth, receding-feature scale-out, and camera-pitch face parallax); set `facingMode: "screen"` to lock facing to the 2D billboard plane. In a one-take, 2D people in view while the camera swings round them need it, or they snap from one drawn side to another. Optional `appearance.facialFeatures.noseShape` (`"straight" | "button" | "aquiline" | "broad"`) customizes the front/3/4 nose contour. A walking character automatically faces its 16-way `(dx, dz)` travel direction unless `facing` is set. See `docs/CHARACTER_BIBLE.md`.

**Silhouettes:** set `appearance.silhouette: true` to draw a whole character as one flat ink shape, hiding face and clothing detail (for example a person with no confirmed portrait).

**3D faces and hair (`"characterStyle": "3d"`):** the same `hairStyle` and `facialFeatures` words work for 2D and 3D people. Six more in `facialFeatures` are for 3D people only:

| Field | Values | What it does |
|---|---|---|
| `faceShape` | `oval`, `round`, `square`, `long`, `heart`, `diamond` | outline of the head |
| `jaw` | `soft`, `strong`, `narrow` | jaw and chin |
| `lips` | `thin`, `medium`, `full` | how full the lips are |
| `cheeks` | `hollow`, `full`, `high` | cheeks and cheekbones |
| `heritage` | `southeast-asian`, `east-asian`, `south-asian`, `european`, `middle-eastern`, `african`, `american`, `pacific` | the region whose faces this one starts from |
| `eyeColor` | `#RRGGBB` | iris colour; left out, it suits the heritage |

`hairStyle.style: "loose-bun"` is hair pinned up softly with short curls that come loose, as around 1900; 2D people wear a plain bun for it.

Anything left out is chosen from the character's `id`, so the same person has the same face in every scene and people without settings differ from each other. Without a `heritage` a person suits the region most of the script's cast names, then the channel's `people_3d.heritage`. Always give a real person's `skinTone`: a region never decides it over the script. `hairStyle.length` makes hair shorter or longer, and hair lies flat under headwear by itself. Example:

```json
{ "id": "lola_ising", "role": "citizen", "gender": "female", "age": "elder", "build": "slim", "appearance": {
  "hairStyle": { "style": "bun", "color": "#8F8B86" },
  "facialFeatures": { "heritage": "southeast-asian", "faceShape": "heart", "cheeks": "high", "lips": "thin", "skinTone": "#A9744F", "ageLines": "deep", "eyewear": "round" }
} }
```

**Clothes and held items:** the table lists every name, when it was in use and where it belongs.

- In videos with 3D characters, `npm run validate` **rejects** an item that was not in use in the scene's `scene3d.era` and suggests ones that fit. It **warns** about an item from a part of the world that the topic and narration don't name; when two cultures meet, name both in the text. Each scene is checked against its own era.
- Items marked "no" under 2D only exist for 3D characters. In a 2D video they are rejected; the name in brackets is the nearest 2D item.
- A 3D character with no clothes, or only some, gets what was worn in that era and place. Write clothes for anyone who matters to the story.
- **Warnings about people:** `npm run validate` checks everyone with an `id` in a 3D video and prints `warn characters:` for
  - someone too plain: no hair or headwear, no upper or lower clothing, no footwear, or nothing that shows who they are;
  - two people in one scene who look alike: same gender, age, hair, headwear and main clothing colours. Give people who are dressed alike on purpose the same `"uniform": "palace guard"`;
  - someone who looks different from their last scene. Repeat the same look, use `continues`, or give the reason where it changes: `"newLook": "ten years later"`. Later scenes are compared with the new look.

  `uniform` and `newLook` are only checked, never drawn. Background people without an `id`, dark outlines and the people of a one-take `world` are not checked.
- Held things are drawn at real size (`scale` 0.5 to 1.8 changes it). Long guns, laptops and most instruments take both hands, so an `offhand` item beside them isn't drawn.

<!-- items:start -->
| Field | Item | What it is | In use | Where | 2D |
|---|---|---|---|---|---|
| `headwear.style` | `morion` | crested steel helmet of Spanish soldiers | 1540 to 1660 | europe, philippines, americas | yes |
| `headwear.style` | `kabuto` | samurai helmet with a neck guard and crest | 1000 to 1870 | japan | yes |
| `headwear.style` | `salakot` | wide domed hat of split cane | from 1500 | philippines | yes |
| `headwear.style` | `conical-hat` | pointed straw hat | from 300 BC | china, japan, korea, southeast-asia, philippines, mongolia | yes |
| `headwear.style` | `jingasa` | lacquered war hat of foot soldiers | 1450 to 1870 | japan | yes |
| `headwear.style` | `headband` | strip of cloth tied round the brow | any time | anywhere | yes |
| `headwear.style` | `putong` | cloth wound round the head, its end hanging | from 900 | philippines | yes |
| `headwear.style` | `turban` | long cloth wound over a cap | from 500 BC | middle-east, south-asia, africa, southeast-asia | yes |
| `headwear.style` | `crown` | ruler's gold crown with points and stones | any time | anywhere | yes |
| `headwear.style` | `tiara` | light jewelled band worn at the front of the hair | any time | anywhere | yes |
| `headwear.style` | `mitre` | tall pointed hat of a bishop | from 1050 | europe, philippines, americas | yes |
| `headwear.style` | `hood` | cloth hood with a shoulder cape | any time | anywhere | yes |
| `headwear.style` | `tricorne` | felt hat with its brim turned up on three sides | 1690 to 1830 | europe, americas, philippines | yes |
| `headwear.style` | `top-hat` | tall silk hat | from 1795 | europe, americas, philippines | yes |
| `headwear.style` | `beret` | soft round flat cap | from 1400 | europe, americas | yes |
| `headwear.style` | `cap` | cap with a stiff peak | from 1860 | anywhere | yes |
| `headwear.style` | `helmet` | plain round helmet | from 900 BC | anywhere | yes |
| `headwear.style` | `chinese-general-helmet` | plumed helmet with neck flaps | 200 BC to 1911 | china | yes |
| `headwear.style` | `wide-brim` | felt hat with a wide flat brim | from 1400 | europe, americas, philippines | yes |
| `headwear.style` | `gat` | black horsehair hat tied under the chin | 1300 to 1920 | korea | yes |
| `headwear.style` | `feathered-hat` | wide felt hat with a plume | 1450 to 1900 | europe, americas, philippines | yes |
| `headwear.style` | `laurel-wreath` | wreath of laurel leaves | 800 BC to 500 | mediterranean | yes |
| `headwear.style` | `visor-helmet` | closed helmet with a see-through visor | from 1955 | anywhere | yes |
| `headwear.style` | `cyber-visor` | glowing band over the eyes | from 2030 | anywhere | yes |
| `headwear.style` | `headscarf` | scarf tied over the hair | any time | anywhere | yes |
| `headwear.style` | `hijab` | scarf round the head, neck and shoulders | from 620 | middle-east, south-asia, southeast-asia, africa, philippines | yes |
| `headwear.style` | `santa-hat` | red cap with white fur and a ball | from 1865 | anywhere | yes |
| `headwear.style` | `hard-hat` | builder's safety helmet | from 1919 | anywhere | no (`cap`) |
| `headwear.style` | `police-cap` | flat-topped peaked cap with a badge | from 1900 | anywhere | no (`cap`) |
| `headwear.style` | `surgical-cap` | cloth cap of an operating room | from 1900 | anywhere | no (`cap`) |
| `upperClothing.style` | `tunic` | belted tunic to the thighs | any time | anywhere | yes |
| `upperClothing.style` | `cuirass` | steel or bronze breastplate | 700 BC to 1918 | mediterranean, europe, middle-east, south-asia, philippines, americas | yes |
| `upperClothing.style` | `chinese-general-armor` | armour of small plates with a chest mirror | 200 BC to 1911 | china | yes |
| `upperClothing.style` | `samurai-do` | laced samurai armour | 1000 to 1870 | japan | yes |
| `upperClothing.style` | `kimono` | crossed robe with a wide sash | from 794 | japan | yes |
| `upperClothing.style` | `hanfu` | crossed robe with wide sleeves | from 500 BC | china, southeast-asia, korea | yes |
| `upperClothing.style` | `doublet` | padded buttoned jacket | 1340 to 1670 | europe, philippines, americas | yes |
| `upperClothing.style` | `robe` | long open-sleeved robe | any time | anywhere | yes |
| `upperClothing.style` | `baro` | loose collarless shirt | from 1550 | philippines | yes |
| `upperClothing.style` | `coat` | long coat with lapels | from 1650 | anywhere | yes |
| `upperClothing.style` | `shirt` | buttoned shirt with a collar | from 1500 | anywhere | yes |
| `upperClothing.style` | `vest` | sleeveless vest over a shirt | from 1660 | anywhere | yes |
| `upperClothing.style` | `toga` | large wool cloth draped over a tunic | 700 BC to 500 | mediterranean | yes |
| `upperClothing.style` | `uniform-jacket` | buttoned military jacket | from 1650 | anywhere | yes |
| `upperClothing.style` | `hoodie` | sweatshirt with a hood and front pocket | from 1975 | anywhere | yes |
| `upperClothing.style` | `blazer` | tailored jacket over a shirt | from 1860 | anywhere | yes |
| `upperClothing.style` | `spacesuit` | pressure suit with a neck ring and chest pack | from 1961 | anywhere | yes |
| `upperClothing.style` | `exo-suit` | powered frame over a dark suit | from 2030 | anywhere | yes |
| `upperClothing.style` | `blouse` | light blouse | from 1860 | anywhere | yes |
| `upperClothing.style` | `dress` | one-piece dress | any time | anywhere | yes |
| `upperClothing.style` | `filipiniana` | sheer blouse with bell sleeves and a folded shawl | from 1820 | philippines | yes |
| `upperClothing.style` | `t-shirt` | short-sleeved cotton shirt without a collar | from 1913 | anywhere | no (`shirt`) |
| `upperClothing.style` | `polo-shirt` | short-sleeved knitted shirt with a collar | from 1926 | anywhere | no (`shirt`) |
| `upperClothing.style` | `scrubs` | loose V-necked hospital top | from 1950 | anywhere | no (`shirt`) |
| `upperClothing.style` | `lab-coat` | long white coat over a shirt | from 1890 | anywhere | no (`coat`) |
| `lowerClothing.style` | `trousers` | straight trousers | from 1000 BC | anywhere | yes |
| `lowerClothing.style` | `breeches` | full trousers gathered at the knee | 1500 to 1850 | europe, americas, philippines | yes |
| `lowerClothing.style` | `hakama` | wide pleated trousers | from 700 | japan | yes |
| `lowerClothing.style` | `bahag` | woven loincloth with hanging ends | any time | philippines, southeast-asia, americas, africa, oceania | yes |
| `lowerClothing.style` | `robe-skirt` | long lower part of a robe | any time | anywhere | yes |
| `lowerClothing.style` | `sarong` | cloth wrapped round the waist | any time | southeast-asia, philippines, south-asia, oceania, africa, mediterranean | yes |
| `lowerClothing.style` | `skirt` | skirt from the waist | any time | anywhere | yes |
| `lowerClothing.style` | `shorts` | short trousers | from 1900 | anywhere | yes |
| `lowerClothing.style` | `armor-tassets` | plates that hang over the thighs | 700 BC to 1870 | anywhere | yes |
| `lowerClothing.style` | `leggings` | close-fitting leg covers | from 1960 | anywhere | yes |
| `lowerClothing.style` | `exo-greaves` | powered leg frame | from 2030 | anywhere | yes |
| `lowerClothing.style` | `jeans` | denim trousers with seams and pockets | from 1873 | anywhere | no (`trousers`) |
| `footwear.style` | `boots` | leather boots to the calf | from 1000 BC | anywhere | yes |
| `footwear.style` | `sandals` | open sandals with straps | any time | anywhere | yes |
| `footwear.style` | `shoes` | low leather shoes | any time | anywhere | yes |
| `footwear.style` | `waraji` | straw-rope sandals | 700 to 1930 | japan | yes |
| `footwear.style` | `barefoot` | no footwear | any time | anywhere | yes |
| `footwear.style` | `greaves` | metal shin guards over sandals or shoes | 700 BC to 1650 | anywhere | yes |
| `footwear.style` | `sneakers` | laced shoes with a rubber sole | from 1917 | anywhere | yes |
| `footwear.style` | `combat-boots` | high laced boots with a thick sole | from 1917 | anywhere | yes |
| `outerwear.style` | `cape` | cloak from the shoulders | any time | anywhere | yes |
| `outerwear.style` | `sash` | cloth band across the chest | any time | anywhere | yes |
| `outerwear.style` | `shoulder-mantle` | short cape over the shoulders | any time | anywhere | yes |
| `outerwear.style` | `bandolier` | cartridge belt across the chest | from 1550 | anywhere | yes |
| `outerwear.style` | `apron` | apron tied at the waist | from 1200 | anywhere | yes |
| `outerwear.style` | `pauldron` | plate shoulder guards | 1300 to 1870 | europe, japan, china, korea, middle-east, philippines, americas | yes |
| `outerwear.style` | `safety-vest` | bright vest with reflecting bands | from 1964 | anywhere | no (`sash`) |
| `accessories[].style` | `necklace` | string of beads | any time | anywhere | yes |
| `accessories[].style` | `pendant` | single jewel on a chain | any time | anywhere | yes |
| `accessories[].style` | `rosary` | prayer beads with a cross | from 1200 | europe, philippines, americas, africa | yes |
| `accessories[].style` | `medallion` | large disc on a chain or ribbon | from 500 BC | anywhere | yes |
| `accessories[].style` | `earrings` | earrings | any time | anywhere | yes |
| `accessories[].style` | `scarf` | scarf round the neck | from 200 BC | anywhere | yes |
| `accessories[].style` | `brooch` | ornamental pin | from 1500 BC | anywhere | yes |
| `accessories[].style` | `badge` | badge on the chest | from 1100 | anywhere | yes |
| `accessories[].style` | `epaulettes` | fringed shoulder ornaments | from 1750 | anywhere | yes |
| `accessories[].style` | `wristband` | band round the wrist | any time | anywhere | yes |
| `accessories[].style` | `gloves` | gloves | from 1000 BC | anywhere | yes |
| `accessories[].style` | `belt-pouch` | pouch on the belt | any time | anywhere | yes |
| `accessories[].style` | `satchel` | shoulder bag | from 100 BC | anywhere | yes |
| `accessories[].style` | `face-mask` | cloth mask over nose and mouth | from 1897 | anywhere | yes |
| `accessories[].style` | `blindfold` | cloth over the eyes | any time | anywhere | yes |
| `accessories[].style` | `stethoscope` | doctor's stethoscope round the neck | from 1851 | anywhere | no (`necklace`) |
| `accessories[].style` | `tool-belt` | belt with pouches and tools | from 1900 | anywhere | no (`belt-pouch`) |
| `accessories[].style` | `backpack` | pack on the back with two straps | from 1880 | anywhere | no (`satchel`) |
| `accessories[].style` | `handbag` | small bag on the forearm | from 1850 | anywhere | no (`satchel`) |
| `facialFeatures.eyewear` | `round` | round wire glasses | from 1290 | anywhere | yes |
| `facialFeatures.eyewear` | `square` | square glasses | from 1930 | anywhere | yes |
| `facialFeatures.eyewear` | `monocle` | single lens | from 1790 | anywhere | yes |
| `facialFeatures.eyewear` | `sunglasses` | dark glasses | from 1929 | anywhere | yes |
| `facialFeatures.eyewear` | `cyber-visor` | glowing band over the eyes | from 2030 | anywhere | yes |
| `weaponOrProp.style` | `katana` | curved Japanese sword | from 1185 | japan | yes |
| `weaponOrProp.style` | `rapier` | slim sword with a guard of bars | 1500 to 1750 | europe, americas, philippines | yes |
| `weaponOrProp.style` | `kampilan` | long single-edged sword with a forked hilt | from 1400 | philippines, southeast-asia | yes |
| `weaponOrProp.style` | `kris` | dagger with a wavy blade | from 1300 | southeast-asia, philippines | yes |
| `weaponOrProp.style` | `pike` | very long spear | 400 BC to 1720 | europe, mediterranean, china, philippines | yes |
| `weaponOrProp.style` | `spear` | spear | any time | anywhere | yes |
| `weaponOrProp.style` | `matchlock` | gun fired by a slow match | 1450 to 1870 | europe, japan, china, korea, middle-east, south-asia, philippines, southeast-asia | yes |
| `weaponOrProp.style` | `musket` | long gun fired by a flint | 1620 to 1890 | anywhere | yes |
| `weaponOrProp.style` | `bow` | bow | any time | anywhere | yes |
| `weaponOrProp.style` | `baton` | short staff of command | from 500 BC | anywhere | yes |
| `weaponOrProp.style` | `staff` | walking staff | any time | anywhere | yes |
| `weaponOrProp.style` | `halberd` | axe and spike on a pole | from 1300 | europe, china, philippines | yes |
| `weaponOrProp.style` | `dagger` | dagger | any time | anywhere | yes |
| `weaponOrProp.style` | `scroll` | rolled paper | any time | anywhere | yes |
| `weaponOrProp.style` | `book` | bound book | from 100 | anywhere | yes |
| `weaponOrProp.style` | `crozier` | bishop's staff with a curled head | from 500 | europe, philippines, americas | yes |
| `weaponOrProp.style` | `scepter` | ruler's short staff | any time | anywhere | yes |
| `weaponOrProp.style` | `lantern` | lantern on a ring | from 200 BC | anywhere | yes |
| `weaponOrProp.style` | `astrolabe` | brass instrument for the stars | 300 to 1800 | middle-east, europe, mediterranean, south-asia | yes |
| `weaponOrProp.style` | `quill` | feather pen | from 600 | europe, americas, philippines, middle-east | yes |
| `weaponOrProp.style` | `briefcase` | leather briefcase | from 1850 | anywhere | yes |
| `weaponOrProp.style` | `document` | sheet of paper | from 100 | anywhere | yes |
| `weaponOrProp.style` | `gavel` | judge's hammer | from 1700 | anywhere | yes |
| `weaponOrProp.style` | `smartphone` | smartphone | from 2007 | anywhere | yes |
| `weaponOrProp.style` | `laptop` | laptop | from 1990 | anywhere | yes |
| `weaponOrProp.style` | `tablet` | tablet | from 2010 | anywhere | yes |
| `weaponOrProp.style` | `laser-tool` | glowing cutting tool | from 2030 | anywhere | yes |
| `weaponOrProp.style` | `hologram-pad` | pad with a floating picture | from 2030 | anywhere | yes |
| `weaponOrProp.style` | `violin` | violin and bow | from 1550 | anywhere | yes |
| `weaponOrProp.style` | `drum` | hand drum | any time | anywhere | yes |
| `weaponOrProp.style` | `lute` | round-backed lute | from 500 BC | europe, middle-east, china, mediterranean | yes |
| `weaponOrProp.style` | `guitar` | six-string guitar | from 1790 | anywhere | yes |
| `weaponOrProp.style` | `flute` | flute | any time | anywhere | yes |
| `weaponOrProp.style` | `trumpet` | trumpet | from 1500 BC | anywhere | yes |
| `weaponOrProp.style` | `tambourine` | tambourine | any time | anywhere | yes |
| `weaponOrProp.style` | `cola-bottle` | glass Coca-Cola bottle | from 1916 | anywhere | yes |
| `weaponOrProp.style` | `bolo` | broad Philippine work knife | from 1500 | philippines | no (`kampilan`) |
| `weaponOrProp.style` | `sickle` | curved harvest knife | any time | anywhere | no (`dagger`) |
| `weaponOrProp.style` | `hammer` | claw hammer | from 1500 | anywhere | no (`gavel`) |
| `weaponOrProp.style` | `wrench` | spanner | from 1850 | anywhere | no (`baton`) |
| `weaponOrProp.style` | `clipboard` | clipboard with a form | from 1908 | anywhere | no (`document`) |
| `offhand.style` | `round-shield` | round shield with a boss | 1000 BC to 1750 | anywhere | yes |
| `offhand.style` | `kalasag` | tall wooden Philippine shield | 900 to 1920 | philippines | yes |
| `offhand.style` | `kite-shield` | long pointed shield | 1000 to 1350 | europe, middle-east | yes |
| `offhand.style` | `buckler` | small metal shield | 1100 to 1650 | europe | yes |
| `offhand.style` | `lantern` | lantern on a ring | from 200 BC | anywhere | yes |
| `offhand.style` | `scroll` | rolled paper | any time | anywhere | yes |
| `offhand.style` | `torch` | burning torch | any time | anywhere | yes |
| `offhand.style` | `scabbard` | sheath of a sword | any time | anywhere | yes |
| `offhand.style` | `tablet` | tablet | from 2010 | anywhere | yes |
| `offhand.style` | `holo-shield` | shield of light | from 2030 | anywhere | yes |
<!-- items:end -->

**Photo-head cutouts (opt-in):** on documentary videos with 2D people created with `--photo-heads` (`PhotoHeads: on` in `brief.md`), in separate scenes or a one-take through places, set `appearance.photoHead` to attach a cropped real-life face-and-hair PNG cutout to a real person's head bone: `{ "src": "heads/<id>.png", "scale"?: 0.5..1.8, "offsetX"?: -0.4..0.4, "offsetY"?: -0.4..0.4, "flipX"?: boolean, "outline"?: boolean, "anchorY"?: 0..0.5 }`. Remote URLs and non-PNG files are rejected by `npm run validate`; files under `assets/images/` require a license row in `assets/LICENSES.csv`. Keep `hairStyle` and `facialFeatures.skinTone` set so back views fall back cleanly. Reaction symbols (`exclamation`, `question_mark`, `lightbulb`, etc.) always render as the top overlay above both the photo head and headwear.

**Santa hat:** `"style": "santa-hat"` is a floppy red velvet hat with a fur trim and pompom; `color` changes the velvet and `trimColor` the fur. Use it instead of building one from `customAccents`.

**Throwing:** a character with `"action": "throw"` holds an object, winds up, lets go, and the object spins through the air and lands ahead of them, once every 1.6 s. Choose it with `"throwObject": { "kind": "stone" | "pouch" | "ball" | "coin" | "bottle" | "none", "color"?, "distance"? }` (a stone when unset). Don't also animate a set piece or projectile for the same throw.

**Crown:** `appearance.headwear: { "style": "crown" }` is a jewelled gold crown with a velvet cap, drawn for front, side and back views. `color` changes the metal (gold when left out, not the outfit colour) and `crestColor` the velvet.

**Tiara:** `"style": "tiara"` is a slim silver tiara with diamonds and a centre drop stone, worn over the full hairstyle; `color` changes the metal and `crestColor` the stone. It is not the pope's three-tiered crown: for that use `"hair": "papal_tiara"` (or `costume: "papal_vestments"`).

**Photo-head reactions (`photoHead.variants`):** add other real photos of the same person and the head switches between them by itself, from the `expression` and `facing` you already write:

```json
"photoHead": {
  "src": "heads/jane_doe.png",
  "variants": {
    "happy": { "src": "heads/jane_doe_happy.png" },
    "shocked": { "src": "heads/jane_doe_shocked.png", "scale": 1.05, "offsetY": 0.02 },
    "left": { "src": "heads/jane_doe_left.png" }
  }
}
```

- Names: `happy`, `serious`, `shocked`, `left`, `right` (the way the face points in the image). `src` is the neutral photo.
- Each variant takes its own `scale`, `offsetX`, `offsetY`, `flipX` and `anchorY`; nothing is inherited from the main photo. `outline` is shared.
- Expression comes first, then direction, then the main photo. Which expressions use which photo: `docs/CHARACTER_BIBLE.md`.
- `npm run validate` checks every variant file like the main one. Repeat `variants` in each scene that shows the person.

**Held instruments, masks, blindfolds, and tattoos:** hold instruments with `appearance.weaponOrProp` (`violin`, `drum`, `lute`, `guitar`, `flute`, `trumpet`, `tambourine`); validation rejects ones faked from `customAccents` ovals and strips. Wear a medical mask with `accessories: [{ "style": "face-mask" }]` and a full-width wrapped blindfold with `accessories: [{ "style": "blindfold" }]`. Use `appearance.tattoos` (`placement`: `"neck" | "left-arm" | "right-arm" | "both-arms" | "chest" | "face" | "back"`, `style`: `"blackwork" | "tribal" | "batok" | "sleeve" | "band" | "minimal"`) for skin tattoos (arm tattoos auto-hide under long sleeves).

### Worlds (`scene3d.enclosure`)

| `type` | World | Goes with |
|---|---|---|
| `open` (default) | outdoors | any `ground` |
| `room` | indoors; `MS`, `CU` or `ECU` only | `windows`: `none`, `stained-glass`, `tall`, `shuttered`, `arched`, `curtained`, `industrial` (early-modern on), `panoramic`, `blinds` (vintage on), `lattice` (paper screens for historical East Asian rooms, where tall, panoramic, industrial and blinds windows fail validation) |
| `prison` | a closed stone cell; `MS`, `CU` or `ECU` only | `ceiling`: `flat`, `vaulted` or `beamed`, never `none` |
| `car-interior`, `aircraft-interior`, `cockpit`, `train-interior`, `bus-interior` | inside a vehicle; `CU` or `ECU` only | |
| `space` | outer space | `ground.kind: "none"`, `weather: "space-dust"`; props `planet` (`planetStyle`, `hasRing`), `sun`, `moon`, `black-hole`, `asteroid`, `comet`, `nebula-cloud`, `spaceship`, `space-station`, and for the universe at large `galaxy`, `galaxy-field`, `horizon-sphere`, `cmb-sphere`, `cosmic-web`, `light-wave`, `observable-universe`, `balloon-universe` |
| `underwater` | under the sea | `ground.kind: "seabed"`, `weather: "bubbles"`; props `jellyfish`, `octopus`, `sea-turtle`, `manta-ray`, `anglerfish`, `submarine`, `coral-reef`, `kelp-forest`, `shipwreck`, `hydrothermal-vent` |
| `fluid`, `vessel` | inside the body (`vessel` is a tunnel: `radius`, `pulseRate`) | `ground.kind: "tissue"` or `"none"`, `weather: "micro-particles"`; props `red-blood-cell`, `white-blood-cell`, `virus`, `bacteria`, `dna-helix`, `neuron`, `cell`, `body-silhouette` (`highlightOrgan`), `organ-heart`, `organ-lungs`, `organ-brain`, `organ-digestive` |

**Rooms in the realistic look.** Windows are real openings with the outdoors behind them (`backdrop` and `weather` show through), and the sun or moon shines in and falls across the floor and furniture. Rooms get a ceiling, skirting and mouldings on their own; `ceiling: "beamed"` adds timber beams. Lamps in `dressing` light up when `lighting` is dark. Windows keep clear of anything hung on the back wall.

`"house"` finishes a room like the inside of a library house: `nipa-hut` (woven walls, bamboo floor, thatch overhead), `wooden-house`, `concrete-house`, `bahay-na-bato` (sliding capiz screens), `mudbrick-house` or `stone-house`. It brings its own walls and windows, so leave out `windows` and `wallColor`. The illustrated look ignores it.

```json
"enclosure": { "type": "room", "house": "bahay-na-bato" }
```

A `prison` becomes a real cell: bare stone with iron rings in older eras, painted concrete blocks in modern ones, with the `ceiling` you choose. Any `windows` value gives it small barred openings high in the wall; leave it out for a cell with no daylight.

A `tv`, `clock`, `electric-fan` and `chandelier` are built in full too. A chandelier's chain always reaches the ceiling, and its candles and a TV light the room when `lighting` is dark. `flora: "arid"` grows ribbed, spiny cactuses among rocks set into the sand.

The `car`, `bus`, `jeepney`, `airplane`, `fighter-jet`, `helicopter` and `train` props, the `car` and `motorcycle` dressing, and the `sedan-car` and `bus` models are built in full, with seats behind real glass. `color` sets the paint, and their lamps are on when `lighting` is `night`, `noir` or `storm`. A `train` standing on the ground outdoors (no `y`) gets a straight track under it, about 55 units each way along its length at `scale` 1, so turn it with `rotY` to point the track and keep people and buildings off that line. A motorcycle made from `setPieces` parts is drawn as the full motorcycle too when it is `attachTo` a `ride_moto` rider, has a `footrest` without `crank`, and its `name` contains `motor`, `moto`, `scooter` or `habal`: it takes its length (within limits) and its colour from the parts, turns with the rider, and its wheels roll as it travels. Any other name keeps the parts as written.

Boats are built in full too: `wooden-skiff`, `fishing-boat`, `ship` (a galleon in `ancient` to `early-modern` eras, a cruise ship otherwise), `warship` (a larger galleon with more guns, or a modern grey ship), `turtle-ship`, `panokseon` and `atakebune`, and the `wooden-boat`, `sail-ship`, `galleon-ship`, `cruise-ship`, `container-ship`, `battleship` and `yacht` models. Decks, `boarding` and sizes stay as in the vehicle table, so people stand on them as before. A `ship` or `warship` is larger than the old simple model at the same `scale`: a `ship` is 16 to 20 units long. Part of the hull is under the water at the usual height (no `y`), with foam along the side of the boat props. `color` paints the hull; cabin windows are lit at night.

The `firework-burst` effect throws out hundreds of burning stars with fading trails and drifting smoke, in each `burstPattern`; `count` is not used in this look, and its light comes up gently instead of flashing.

`tank`, `rocket` and `satellite` are built in full too; `color` paints the armour, the rocket's body or the satellite's foil. A `rocket` on the ground outdoors (no `y`) stands on a launch mount with a service tower, engines off. From `y: 1.5` up it is flying and its engines burn; tilt it with `rotZ`. A `satellite` floats 4.4 units above its `y`, so use a negative `y` to bring it into a close shot.

The `flowers`, `pumpkin`, `fence`, `sign`, `trash-can`, `streetlight`, `calendar`, `wall-phone` and `sticky-note` dressing, the `building` and `tower` props, the `spaceship` and `space-station` props, and the tall city blocks of high shots are built in full too. City windows, and a `streetlight`, light up after dark. `color` paints the spaceship and the station's modules.

The other `space` props are drawn from real 3D gas and rock in this look: a `black-hole` bends the light of its own disc over and under it, a `nebula-cloud` has depth, a `comet` has a straight gas tail and a curved dust tail, the `sun` has loops on its edge and a faint corona, and the planets, `moon` and `asteroid` have relief and a dark night side. Earth shows its cities at night. `color` still tints the sun, black hole, nebula, gas tail, moon, asteroid and `exoplanet`. Places and sizes stay as they were.

The vehicle interiors (`car-interior`, `bus-interior`, `train-interior`, `aircraft-interior`, `cockpit`) are built in full as well, with scenery passing the windows and the sun coming in through them. `wallColor` sets the walls and `trimColor` the seats. `backdrop` chooses the view: `skyline`, `town`, or trees when it is left out (a bus drives through a city); an airplane always flies above the clouds. Seats, poles and controls stand where they did, so people keep their places: the car seats are at x ±0.82 and z -1.05, and the driver sits on the left of the picture.

What the science worlds do on their own:

- **Space:** stars are steady and planets, suns and black holes never bob. `planetStyle: "earth"` uses real coastlines and starts on Africa and Europe; the Moon shows its near side.
- **The universe at large:** these look the same in both looks, need no characters, and are centred on their own `x`, `y`, `z` (radius 2.5 at `scale` 1; `galaxy` 2.4).
  - `galaxy`: a barred spiral with real depth; `color` tints the arms, `rotX`/`rotZ` tilt it.
  - `galaxy-field`: a ball of 1,500 galaxies. `expand` (0 to 0.5) grows the space between them each second and reddens them. `reach` (0.05 to 1) turns those beyond that fraction of the radius to `color` (dark red by default), from `reachAtPct` on. `hollow` (0 to 0.95) leaves the middle empty for another object. For open space with no visible edge, use `scale` 4 to 5 so the camera is inside it.
  - `observable-universe`: the whole observable universe to scale, a ball round us sliced open to show its layers by distance: today's web of galaxies, younger and redder ones, the farthest galaxy seen (33.8 billion light-years), the first stars, the dark ages, the first light (45.3) and the Particle Horizon (46.5). `cutaway` (0 whole, 1 the front half, the default) sets the slice and `cutAtPct` opens it during the scene. `reach: 0.355` with `reachAtPct` marks the Cosmic Event Horizon (16.5) and turns everything past it red. Only the thickness of the web's threads is exaggerated.
  - `balloon-universe`: the balloon picture of growing space. From `revealAtPct` it is blown up over 30% of the scene; the galaxies on it move apart but stay the same size.
  - `drift: [x, y, z]` (units per second) moves any prop steadily, for example a `jeepney` pulling away.
  - `horizon-sphere`: a clear glowing bubble for a limit such as the Particle Horizon or Cosmic Event Horizon. `revealAtPct` makes it open.
  - `cmb-sphere`: the Cosmic Microwave Background, open on the near side so you can put a `galaxy-field` inside.
  - `cosmic-web`: threads and knots of galaxies; `color` and `expand` work here too.
  - `light-wave`: light along x, from short blue waves to long red ones. `revealAtPct` draws it in.
  - `drift: [x, y, z]` moves any space prop at a steady speed (units per second).
  - Frame one with `{ "camera": "macro-prop-orbit", "focusProp": <index> }` on a cut. To cut between places far apart in one scene, add `"smooth": false`, or the camera flies through the empty space between them.
- **`vessel`:** red blood cells stream away from the camera and surge with each heartbeat (`pulseRate`; `0` stops them), so add `red-blood-cell` props only for cells you want to feature.
- **Organs:** drawn from the front, so the body's right side is on the viewer's left. A prop `color` tints the main organ and leaves vessels and neighbouring organs in their own colours.

### Engineering scenes (`scene3d.machine`)

A ready-built, moving **four-stroke engine** on a studio stage, with cuts, gas flow, heat colours, arrows, labels and measurements. Use it only to explain how that machine works. Set `"enclosure": { "type": "engineering" }`, and put `machine-sheet.json` beside `script.json`.

```json
{
  "enclosure": { "type": "engineering" },
  "lighting": "day",
  "machine": {
    "type": "four-stroke-engine",
    "motion": { "startDeg": 360, "shownRpm": 20 },
    "cut": { "parts": ["cylinder-block", "cylinder-head"], "atPct": 0.08 },
    "flow": true,
    "strokeName": true,
    "arrows": [{ "kind": "torque", "part": "crankshaft", "atPct": 0.5 }],
    "dimensions": [{ "value": "stroke", "atPct": 0.6 }],
    "labels": [
      { "part": "piston", "text": "Piston", "value": "bore", "atPct": 0.2 },
      { "part": "intake-valve", "text": "Intake valve", "spotlight": true, "atPct": 0.3, "untilPct": 0.55 }
    ]
  }
}
```

| Field | What it does |
|---|---|
| `azimuth` | camera angle in degrees, −90 to 90 (16 when left out) |
| `displayScale` | how many times life size (default 6); a note says so on screen |
| `motion` | `startDeg` (0 = top dead centre, start of power; power 0–180, exhaust 180–360, intake 360–540, compression 540–720), `shownRpm` (default 20, `0` holds still), `atWord`/`atPct`, `holdAtDeg` with `holdAtWord`/`holdAtPct` |
| `cut` | section cut of `parts`; `axis` `x`/`y`/`z` (default `z`), `at` in real mm from the crank centre. Shafts, pins, valves, springs and the rod stay whole unless listed in `allowWhole`. On a four-stroke engine, cutting `cylinder-block` also opens the `crankcase`, and `cylinder-head` the `head-cover` (the same goes for `seeThrough`); a cut with no `atWord`/`atPct` is open from the first frame |
| `seeThrough` | fades the named `parts` to a shell |
| `explode` | exploded view of all or some `parts`; the engine must be holding still. Prefer a few parts in 9:16: a full one is very small |
| `flow` | gas in the ports and cylinder |
| `heat` | relative heat colours and a legend (`atWord`/`atPct`) |
| `strokeName` | names the current stroke |
| `motorcycle` | puts the engine in a motorcycle: `"whole"` shows all of it, its side opening to the engine; `"fade"` starts on it and fades to the engine alone. With or without it the engine lies on its side, head to the right, as it does in a real step-through. Four-stroke engine only; leave it out for any other machine |
| `exhaust` | `true` adds the exhaust pipe and muffler, smoking (four-stroke engine only) |
| `arrows` | `force` on `piston`, `connecting-rod`, `intake-valve`, `exhaust-valve` (shown only while something pushes); `torque` on `crankshaft`, `camshaft` |
| `dimensions` | a measurement line for `bore`, `stroke`, `rodLength`, `intakeValveDiameter`, `exhaustValveDiameter`, `ivoBtdc`, `ivcAbdc`, `evoBbdc`, `evcAtdc` or `sparkBtdc` |
| `labels` | `part`, plus `text` and/or `value` (a sheet id); `spotlight` dims the other parts |

**Camera on a four-stroke engine** (`scene3d.camera`): `low-angle-push` looks up from below then rises, `orbit-right`/`orbit-left` sweep round it, `dolly-in`/`close-up-push` come down from above and in, `pull-back-reveal`/`dolly-out` open out from close. Any other value drifts slowly. `motorcycle: "whole"` always opens low by the front wheel and comes round to the engine. Add `zoom` to end close: on `piston` it keeps the valves in view.

**One stroke per scene:** when the line describes a stroke, start just inside it and set `shownRpm` to about 27 ÷ the scene's seconds (about 5 for a 5 s scene). At the default 20 a stroke lasts 1.5 s and the picture runs ahead of the voice. The QA never-still gate skips engine scenes, so slow is fine.

Timed items take `atWord`/`atPct` and `untilWord`/`untilPct`. **Parts:** `cylinder-block`, `crankcase`, `cylinder-head`, `head-cover`, `crankshaft`, `connecting-rod`, `piston`, `piston-pin`, `piston-rings`, `camshaft`, `intake-rocker`, `exhaust-rocker`, `timing-drive`, `intake-valve`, `exhaust-valve`, `valve-springs`, `spark-plug`, `intake-port`, `exhaust-port`.

Validation fails when more than the style bible's `engineering.max_labels` show at once (4 in 9:16, 8 in 16:9), when a label types a measurement, when a shown value is not `sourced` or `derived`, or when the valves would hit the piston. It warns when a label is too brief to read.

**`machine-sheet.json`** is the only source of numbers. Every `source` URL must also appear in `research.md`.

```json
{
  "version": 1,
  "machine": "four-stroke-engine",
  "name": "Honda Wave110 engine",
  "values": {
    "bore": { "value": 50, "unit": "mm", "basis": "sourced", "source": "https://example.com/manual/specs", "label": "Bore" },
    "stroke": { "value": 55.6, "unit": "mm", "basis": "sourced", "source": "https://example.com/manual/specs", "label": "Stroke" },
    "displacement": { "unit": "cm3", "basis": "derived", "formula": "displacement", "label": "Displacement" },
    "rodLength": { "value": 93, "unit": "mm", "basis": "typical", "source": "https://example.com/engine/geometry", "note": "Typical rod ratio, not this engine's figure", "label": "Rod length" }
  },
  "materials": { "piston": "aluminium", "cylinder-block": "cast-iron" }
}
```

- `basis`: `sourced` (published for this machine), `derived` (computed by `formula`), `typical` (a general figure, never shown as a number; only rod length and timing) or `illustrative` (never shown). `bore` and `stroke` must be `sourced`.
- Required values: `bore`, `stroke`, `rodLength`, `speed`, `ivoBtdc`, `ivcAbdc`, `evoBbdc`, `evcAtdc`, `sparkBtdc`, `intakeValveDiameter`, `exhaustValveDiameter`, `valveLift`. The example above is shortened.
- Engine values may use any unit of the right kind. Optional `coolestTemp` and `hottestTemp` (`degC`, sourced) put numbers on the heat legend.
- `materials`: `forged-steel`, `cast-iron`, `aluminium`, `copper`, `brass`, `rubber`.

#### Sheet units, and sheets for models

**Units** (mixed units are converted before any calculation):

| Kind | Units |
|---|---|
| length | `nm`, `um`, `mm`, `cm`, `m`, `km` |
| volume | `cm3`, `L`, `m3` |
| time, rotation, frequency | `ms`, `s`, `min`, `h`, `day`, `year`; `rpm`; `Hz`, `kHz`, `MHz`, `GHz` |
| mass, density | `g`, `kg`, `t`; `kg/m`, `kg/m3` |
| speed, flow | `m/s`, `km/h`, `mm/year`; `m3/s` |
| force, torque, pressure | `N`, `kN`, `MN`; `Nm`; `Pa`, `kPa`, `MPa`, `GPa`, `bar` |
| power, energy | `W`, `kW`, `MW`, `GW`; `J`, `kJ`, `MJ`, `kWh` |
| electricity | `V`, `kV`; `mA`, `A`, `kA`; `mohm`, `ohm`; `C`, `mAh`, `Ah` |
| other | `deg`, `ratio`, `count`, `percent`, `degC` |

A sheet that serves a **model** leaves out `"machine"`. It must hold every value `model.json` names, and every part size must be a length. A size or operating value may be `typical` (with `source` and `note`) when nothing is published; the values a model lists in `defining` must be `sourced` or `derived`. Only `sourced` and `derived` values appear as numbers on screen.

A `displayScale` below 1 is stated on screen as a scale (`1:500`). `exaggerate` (`{ "of": "height" | "sway" | "bending" | "movement", "times": 3 }` on `scene3d.model`) is stated too, and labels keep the real values.

**`model.json`** describes what a model is made of; sizes are sheet ids, never typed numbers:

```json model.json
{
  "version": 1,
  "models": {
    "pump": {
      "parts": [
        { "id": "body", "kind": "housing", "size": { "diameter": "bodyDiameter", "length": "bodyLength", "wall": "wallThickness" }, "fixed": true },
        { "id": "shaft", "kind": "shaft", "size": { "diameter": "shaftDiameter", "length": { "ref": "bodyLength", "times": 1.5 } } }
      ],
      "connect": [{ "kind": "bearing", "from": "body.axis", "to": "shaft.middle" }],
      "drives": [{ "id": "input", "part": "shaft", "action": "turn", "value": "shaftSpeed" }],
      "defining": ["bodyDiameter"]
    }
  }
}
```

```json machine-sheet.json
{
  "version": 1,
  "name": "Example pump",
  "values": {
    "bodyDiameter": { "value": 120, "unit": "mm", "basis": "sourced", "source": "https://example.com/pump/specs", "label": "Body diameter" },
    "bodyLength": { "value": 0.2, "unit": "m", "basis": "sourced", "source": "https://example.com/pump/specs", "label": "Body length" },
    "shaftDiameter": { "value": 20, "unit": "mm", "basis": "typical", "source": "https://example.com/shafts", "note": "Common shaft size", "label": "Shaft diameter" },
    "wallThickness": { "value": 8, "unit": "mm", "basis": "typical", "source": "https://example.com/pump/walls", "note": "Common cast wall", "label": "Wall" },
    "shaftSpeed": { "value": 1450, "unit": "rpm", "basis": "sourced", "source": "https://example.com/pump/specs", "label": "Speed" }
  }
}
```

### Model scenes (`scene3d.model`)

A machine or structure assembled from parts, on the same studio stage as the engine. Set `"enclosure": { "type": "engineering" }`, and put `model.json` and `machine-sheet.json` beside `script.json`. A scene uses `machine` or `model`, never both.

```json scene3d
{
  "enclosure": { "type": "engineering" },
  "lighting": "day",
  "model": {
    "name": "pump",
    "cut": { "parts": ["body"], "atPct": 0.1 },
    "arrows": [{ "kind": "torque", "part": "shaft", "atPct": 0.4 }],
    "dimensions": [{ "value": "bodyDiameter", "atPct": 0.6 }],
    "labels": [{ "part": "shaft", "text": "Shaft", "value": "shaftSpeed", "atPct": 0.2 }]
  }
}
```

| Field | What it does |
|---|---|
| `name` | a model in `model.json` |
| `displayScale` | how many times life size (below 1 shrinks it); picked to fill the frame when left out, and stated on screen |
| `motion` | `atWord`/`atPct` starts the drives, `holdAtWord`/`holdAtPct` eases them to rest; `processTime` (a sheet time) states how much faster or slower the shown process runs; `processSpan` (two sheet times) states a range instead |
| `states` | `[{ "state", "atWord"\|"atPct" }]`: settings from the model's `states` |
| `loadPath` | a part id: the chain carrying the drive to it stays bright, the rest dims |
| `highlight` | `[{ "parts", "atWord"\|"atPct" }]`: those parts stay bright and the rest dims, until the next entry |
| `cut`, `seeThrough`, `explode`, `heat`, `flow`, `labels`, `arrows`, `dimensions` | as for the engine; parts are model part ids, or `id[0]` for one copy |
| `exaggerate` | `{ "of": "height"\|"sway"\|"bending"\|"movement", "times" }`, stated on screen |

- **Speed:** drives turn at the sheet's real speed, slowed until it can be followed; the scene says how much. The fastest drive in a model sets it, so show the outside of a machine with a slow and a fast shaft as its own model, or the slow part looks still.
- **Exploded view:** parts come away from what holds them, outermost first. A moving model must be held first.
- **Arrows:** `torque` on a turning part, `force` on a sliding one.
- **Flow** runs along parts stretched between two points (pipes); **heat** uses each part's `heat` (0–1) in `model.json`. Both are marked "Illustrative".
- A scene over 4 s with nothing but the camera moving gets a warning.

**Parts and connections.** Parts: `shaft`, `housing`, `plate`, `block`, `pipe` (needs `ends`), `bolt`. Connections: `fixed` (move as one), `bearing` (each turns by itself), `slider`, `coupled` (shafts at one speed). A connection places the `to` point on the `from` point, plus `offset` along the holder's axis and `rise` upward. `repeat` makes copies (`offset` then spaces them). Exactly the parts marked `fixed` stay put.

**Gears.** Parts `gear`, `helical-gear`, `ring-gear`, `bevel-gear` take sizes `module` and `width` and values `teeth`, `pressureAngle` (and `helixAngle`). Connect two with `mesh`, `internal-mesh` or `bevel-mesh`: the second is placed and phased from the first. `carried` puts a gear on a rotating arm (planets, differential). `clutch` and `collar` join two parts while `options.engaged` is not `"false"`; a state switches them with `"<from part>.engaged"`. `options.sleeve` on a collar names the part that slides to the gear, and `options.plate` on a clutch the part that pulls back during a change. A change takes 1.2 s: clutch open, collar slides, clutch closed. Two selections that would give one shaft two speeds fail validation.

**Turbines.** Parts `blade-row` (sizes `tip`, `hub`, `chord`; values `blades`, `stagger`; options `job` of `fan`, `compressor`, `turbine` or `wind` and `row` of `rotor` or `stator`; `repeat` makes stages), `cone` (`diameter` to `end`: spinner, nozzle) and `stream` (needs `ends`; `weight` is its share of the gas, `gas` is `air`, `hot` or `steam`). With `"flow": true` markers run along each stream, as many as its share, so a bypass ratio of 10 shows ten times as many outside the core. Casings, combustors and nacelles are `housing` parts, and a turbine tower is a `shaft`. The sheet formula `windPower` (from `airDensity`, `rotorDiameter`, `windSpeed`) gives the power in the wind, and a `ratedPower` above 59.3% of it fails.

**Motors and generators.** Parts `stator-core` (`diameter`, `bore`, `length`, `slotDepth`; value `slots`), `winding` (one per `options.phase` of `a`, `b`, `c`; values `slots`, `poles`, `turns`, `drawn` — the real and the drawn turn count, with a "Simplified windings" note when they differ), `rotor-core`, `rotor-magnets` (one per `options.pole`; value `poles`), `cage` (an induction rotor; value `bars`) and `field-lines` (drawn from the poles; illustrative). Ready-made: `ev-motor`, `induction-motor`, `generator`. Coils light with their phase's share of the current. A state sets `"<part>.braking": true` to generate: the torque arrow turns round and, with `"flow": true`, `power` streams run back. Sheet formulas `fieldSpeed` (`frequency`, `poles`), `inductionSpeed` (also `slip`) and `supplyFrequency` (`shownSpeed`, `poles`) work out the speeds.

**Circuits and home wiring.** Parts `supply` (values `voltage`, `frequency`; 0 Hz is direct current), `wire` (`ends` are two terminals; `options.role` `live`, `neutral` or `earth`), `switch`, `breaker` (values `rating`, `instant` — the multiple of the rating that trips at once — and `trip`, seconds at double), `blade` (the lever a switch or breaker lifts, named in its `options.blade`), `lamp` and `appliance` (values `power`, `voltage`), and `fault` (value `resistance`). Ready-made: `home-circuit`. Currents are solved from the wiring; a source shorted by wires alone fails validation. States set `"<switch>.open"`, `"<fault>.active"` and `"<breaker>.reset"`; a breaker that is overloaded trips by itself a moment later. Dots show the current (swinging for alternating current) under the note "Dots show current, not electron speed". Wires with `options.insulation: "region"` take the colours in the sheet's `wiring` block: `{ "region", "live", "neutral", "earth"?, "source" }`, colours from `brown`, `blue`, `black`, `white`, `red`, `green`, `green-yellow`; the source must be listed in `research.md`. These videos explain how wiring works and never give steps for working on it.

**Transformers and the grid.** Parts `transformer` (terminals `p1`, `p2`, `s1`, `s2`; values `primaryTurns`, `secondaryTurns`, `resistance` of the primary — alternating current passes in the turns ratio, steady current not at all), `coil` (`turns`, `drawn`), `line` (a power line with `resistance`), `gauge` with a `needle` (a state sets `"<gauge>.demand"` to `more`, `less` or `matched`; the needle falls when demand passes supply, by an illustrative amount) and the symbols `pylon`, `plant` and `house`. A model with symbols says "Sizes and distances are not to scale" and states no scale. Ready-made: `transformer`, `power-grid`. Sheet formulas `lineCurrent` (`linePower`, `lineVoltage`) and `lineLoss` (also `lineResistance`) give the figures for narration and labels: ten times the voltage wastes a hundredth as much.

**Batteries.** Parts `cell` (a supply; value `voltage`; a state sets `"<cell>.level"` 0 to 1, `"<cell>.charging"` or `"<cell>.failing"`), `layer` (one per `options.layer`: `copper`, `anode`, `separator`, `cathode`, `aluminium`), `casing` (`options.form` `cylindrical`, `pouch` or `prismatic`; `"<casing>.open": true` lifts it off), `roll` (the wound layers inside a cylindrical cell) and `pack` (values `series`, `parallel`). Lithium ions are drawn inside the cell and keep their number; electrons run only along the outside wires, the other way on charge. A failing separator spreads heat rings and the scene is marked "Illustrative"; explain cause and prevention only. Ready-made: `battery-cell`, `battery-charging`, `cylindrical-cell`, `battery-pack`. Sheet formulas `chargeUsed` (`loadCurrent`, `hours`, `cellCapacity`), `packVoltage` (`cellVoltage`, `series`) and `packCapacity` (`cellCapacity`, `parallel`). No voltage curve is drawn.

**Computers and chips.** Parts `computer-case`, `motherboard` (ATX outline and, on `standoffs`, its nine holes, from the Intel ATX 2.2 specification), `processor`, `cooler`, `memory` (DDR4 size), `drive` (M.2 2280), `graphics-card`, `power-supply` (ATX size), `datapath` (`ends` are two parts' `data` points, value `rate` in GB/s; a state sets `"<path>.active": true`), `die` (a simplified chip plan), `transistor` (`options.type` `n` or `p`, value `gate` — the real gate length; a state sets `"<transistor>.gate"` to `on` or `off`) and `gate-electrode`. No brand marks. An `explode` view lifts outer parts first, so the cooler leaves before the processor. A model view may set `zoom: { part, direction: "in" | "out" }` to close in on a part at the end of a scene or open out from one at its start, for the step from computer to chip to transistor; each scene states its own scale. Ready-made: `desktop-computer`, `processor-die`, `transistor`.

**Structures and suspension bridges.** Parts `foundation`, `column`, `slab`, `joint` (`options.support` `pin`, `roller` or `fixed`), `beam` (a member between two joints; `options.joint` `pinned` or `rigid`; value `modulus`), `truck` (value `mass`), `bridge-tower`, `main-cable` (a parabola with a `sag`; value `load`, the whole deck's weight for each metre), `hanger` (its second end may be `"<deck>.under"`, straight below the first), `bridge-deck` and `anchorage`. A model view may set `forces: { atWord }`: from that word pulled and pushed parts take two colours with arrows and a legend. Forces are calculated as a flat frame (the structure has to be stable, or validation fails) or from the cable's span, sag and load; every such scene says it is simplified. `exaggerate: { "of": "bending", "times": 20 }` bends members visibly and states it, while labels keep real values. `build: [{ parts, atWord }]` puts parts up on spoken words; a part may not go up before what it `restsOn`, unless a `temporary` part already holds it. Cables and hangers in a ready-made bridge are drawn thicker than real and say so. Ready-made: `suspension-bridge` (sheet formula `cableTension` from `deadLoad`, `mainSpan`, `sag`).

**Houses and tall buildings.** Parts `house-wall` (one wall layer with a door and window; `options.build` `solid`, `studs` or `blocks`), `gable-roof`, `stairs`, `water-pipe`, and the storey parts `floor-slabs`, `column-grid`, `girders`, `service-core`, `stair-flights` and `curtain-wall` (value `storeys`; sheet formula `buildingHeight` from `storeys` and `storeyHeight`). `peel: [{ parts, atWord }]` takes layers off on spoken words, outermost first; taking one off while something rests on it fails validation. A connection's `forward` places a part toward the camera. Home wiring uses the circuit parts and needs the sheet's `wiring` block. Ready-made: `house-timber`, `house-block`, `office-tower`.

**Dams.** A model with a `dam` block (`gravity-dam`, `arch-dam`, `embankment-dam`) takes `pressure: { atWord }`, arrows that grow with depth plus the dam's answer (weight for a gravity dam, force along the curve into the valley walls for an arch), and `water: { atWord, gates, turbines, hoursPerSecond, depthShare }` (`hoursPerSecond` up to 720), where the gate opens at the word and the reservoir level follows inflow and outflow; the scene says time is sped up. Sheet formulas: `waterPush` (`waterDepth`, `damWidth`), `bottomPressure` (`waterDepth`), `hydroPower` (`turbineFlow`, `head`, `efficiency`); areas are in `m2`. A gravity dam whose weight cannot hold its water fails validation with both forces. Labels show a number only when its inputs are sourced or typical. Compare a computed power with a published one through the value's `published` figure.

**A gravity dam cut open.** Add `section: { through, show: [{ item, atWord, untilWord }] }` to a gravity dam's view and it fills the frame from bedrock to sky, with the insides drawn as the narration names them. Prefer it over the plain model for any gravity-dam explainer.

- `through`: `"powerhouse"` (default; the machines) or `"spillway"` (needed for `water.gates: true`).
- `show` items: `river` (arrows; the river itself while `build` has not yet put the dam up), `battery` (bars that fill with the lake), `triangle` (the wall's outline), `weight`, `seepage`, `uplift`, `grout` and `drain` (each shrinks the uplift arrows), `penstock`, `turbine` (it turns, with the generator's magnets), `lights` (power line and house), `storm`, `flood-line` (the fullest level) and `overtop` (a red "what if" over the wall; give it an `untilWord`).
- `section.move` flies the camera, with the same moves as a river pier's `works.move` below: `dive`, `plunge`, `rise`, `orbit`, `push`, `reveal`, `hero` or `steady` (default). Keep `azimuth` within about ±10. The picture trembles while water goes over the wall or through a gate.
- `pressure` draws the water's push only; the dam's answer is the `weight` item. Without gates, `water.atWord` is when the lake starts to fill.
- `labels[].spot` points at an exact place: `water`, `surface`, `deep`, `crest`, `body`, `weight`, `uplift`, `grout`, `drain`, `bedrock`, `gate`, `spill`, `penstock`, `turbine`, `generator`, `lights`, `river`, `flood-line`. `dimensions` measures the base, crest and water depth values.
- `zoom` goes straight to the part (`reservoir`, `dam`, `rock`, `gate`, `powerhouse`) and takes an `atWord`. `cut`, `explode` and `heat` do not apply. Everything inside is illustrative; only the wall, water and gate sizes come from the sheet.

**A bridge pier built in a river.** The ready-made `river-pier` model (or any model with a `pier` block) takes `works: { show: [{ item, atWord, untilWord }] }`: a full-frame cutaway from bedrock to sky where each step comes in on its word. Give no timing to a step that already stands when the scene opens, and an `untilWord` to one that leaves (barge, sheets). A step told over two scenes takes `to` in the first and the same number as `from` in the second (0 to 1).

- `show` items, in building order: `flow`, `shallow` (an older pier on a shallow footing, which sinks and leans once `scour` digs beside it; end it before the new works), `scour` (the current digging a hole), `barge` (with its crane), `casing`, `drill`, `cage`, `tremie` (concrete rising from the bottom), `sheets` (the steel wall), `seal`, `uplift` (arrows under the box floor), `pump` (inside runs dry), `push` (the river's push on the walls, growing with depth), `brace`, `cap`, `pier`, `deck`, `traffic`, and `load` (arrows carrying the weight down). A step needs the ones it stands on listed too: `pump` needs `sheets` and `seal`, `tremie` needs `drill`, `deck` needs `pier`.
- `labels[].spot`: `river`, `surface`, `shallow`, `bed`, `soil`, `bedrock`, `barge`, `crane`, `casing`, `drill`, `cage`, `tremie`, `pile`, `pile-tip`, `sheets`, `seal`, `dry`, `brace`, `cap`, `pier`, `deck`. `dimensions` measures the water depth, pile length, pile diameter and seal values.
- `move` flies the camera: `dive` (down from the air to the cut), `plunge` (falls down the work), `rise` (up from below), `orbit`, `push` (slow, then right in), `reveal` (back and up over the site), `hero` (low, looking up) or `steady` (default). It adds to `azimuth`, so keep that within about ±10, and works together with `zoom`. The picture shakes a little while steel is driven, holes are bored or girders land. Vary the move from scene to scene.
- `zoom.part`: `site`, `bed`, `pile`, `tip`, `cofferdam`, `cap`, `pier` or `bridge`, with `atWord`. `section`, `cut`, `explode` and `heat` do not apply.

**Tunnelling.** A model with a `tbm` block (`tunnel-boring-machine`) takes `bore: { atWord, cycleS, from }`: the machine pushes one ring width off the last ring, stops, draws its jacks back, builds the next ring and repeats; `cycleS` is the video seconds per cycle and the scene says time is sped up. It is drawn cut along its length, in layered ground under buildings sized from the sheet. Sheet formula `soilVolume` (`boreDiameter`, `ringWidth`, `loosening`) is the loose soil of one ring.

**Ground and plates.** A layered block with two or more kinds of rock shows a key of each rock's colour and pattern. Parts `stratum` (one rock layer; `options.rock`) and `ground-mark` build a model with a `terrain` block: `layers` (lowest first, with optional ages), `fault`, `boundary` and `waves`. View settings: `quake: { strainAtWord, breakAtWord }` bends the ground while the fault is locked and snaps it by the sheet's slip; `exaggerate: { of: "slip", times }` enlarges it and says so; `waves: { atWord, secondsPerSecond }` spreads P and S fronts from the focus and shows each computed arrival at the station; `drift: { atWord, years }` moves the plates at the sheet's speed with a time and distance readout; `place: { name }` follows a map of the same place, opening from above with north up and stating the block's width. Sheet formulas: `energyRatio` (`magnitude`, `comparedMagnitude`), `waveGap` (`stationDistance`, `pSpeed`, `sSpeed`). A younger layer below an older one fails unless `terrain.overturned` cites why. Ready-made: `rock-layers`, `fault-normal`, `fault-reverse`, `fault-strike-slip`, `spreading-ridge`, `plate-collision`, `subduction-zone`, `quake-region`. A block's land varies left to right, not front to back. Magnitude is one number for a quake and intensity is the shaking at a place; labels keep them apart, and no script says when a quake will come.

**Volcanoes.** Parts `volcano-ground`, `volcano-layer`, `volcano-skin`, `magma-chamber`, `conduit` and `eruption-volume` draw a volcano cut open. Peel `skin` to show the inside. A model's `volcano` block names the pipe, the outline flows run down, and the sheet's `silica`, `gas` and column height. View setting `erupt: { atWord, hazards: ["lava", "ash", "pyroclastic", "mudflow"] }` erupts as the magma makes it (silica 57% and gas 2% or more explodes, a teaching rule); a `style` against that warns unless `cause` cites why. Eruption motion is labelled illustrative. Ready-made: `shield-volcano`, `stratovolcano`, `cinder-cone`, `caldera`, `shield-and-strato`, `eruption-compare`.

**A volcano in its landscape.** The ready-made `stratovolcano` model takes `volcano: { show, shots, light }`: a full-frame, realistic mountain, whole or cut open down to its magma, with its own camera. It draws true proportions and prints nothing, so it takes no labels, arrows, dimensions or `exaggerate`, and it cannot be combined with `section`, `works`, `cut`, `explode`, `heat`, `erupt`, `zoom` or `seeThrough`. Other kinds of volcano still use `erupt`.

```json
{
  "enclosure": { "type": "engineering" },
  "lighting": "day",
  "model": {
    "name": "v",
    "volcano": {
      "show": [{ "item": "open", "atWord": 2 }, { "item": "magma", "atWord": 6 }],
      "shots": [
        { "look": "mountain", "move": "skim" },
        { "look": "zone", "move": "descend", "atWord": 5, "join": true }
      ],
      "light": "day"
    }
  }
}
```

- **`show`** starts each event on its word (`atWord` or `atPct`). An event with no timing is already under way when the scene opens. `open` cuts the front half away (an `untilWord` closes it at once, for a cut to an outside shot in the same scene), `magma` climbs the pipe, `gas` grows bubbles as they rise, `trap` holds them under a plug, `steam` drifts from the crater, `lava` fills the crater and spills downhill through a break in its rim, `erupt` throws out ash and rock, `grow` builds the mountain up over the scene (stop it with `untilWord`).
- **`shots`** (1 to 6) name the place each shot ends on; the camera works out where to stand so that place sits above the captions in either screen shape. Outside: `mountain`, `summit`, `crater`, `vent`, `flank`, `lava`, `column`. Inside, which need `open`: `whole`, `cut`, `pipe`, `gas`, `zone`, `pocket`, `layers`.
- **`move`** is how it gets there: `drift` (default), `skim` low over the forest, `dive` from above, `descend` from the summit down the cut, `rise` up from the magma, `orbit`, `push`, `pull-back`, `hero`. `join: true` carries on from the shot before in one unbroken move instead of cutting.
- **`light`** is `day` (default), `golden` or `storm`.

**An aerial firework.** The ready-made `aerial-shell` model takes `fireworks: { show, pattern, colours, bursts, shots }`: a full-frame, realistic night launch site with a rack of mortars, a paper shell that can be cut open, and the bursts in the sky, with its own camera. The sheet gives the shell's width, the mortar's bore and length, and the burst's height and width. It takes `labels`, but no arrows, dimensions or `exaggerate`, and cannot be combined with `section`, `works`, `volcano`, `cut`, `explode`, `heat`, `zoom` or `seeThrough`. Never state powder amounts, mixtures or assembly steps.

```json
{
  "enclosure": { "type": "engineering" },
  "lighting": "night",
  "model": {
    "name": "f",
    "fireworks": {
      "pattern": "heart",
      "colours": ["red", "gold"],
      "show": [{ "item": "open" }, { "item": "lift", "atWord": 3 }, { "item": "burst", "atWord": 8 }],
      "bursts": [{ "pattern": "willow", "colours": ["gold"], "at": [-0.8, -0.2], "atWord": 9 }],
      "shots": [
        { "look": "tube", "move": "push" },
        { "look": "display", "move": "pull-back", "atWord": 7 }
      ]
    }
  }
}
```

- **`show`** starts each event on its word (`atWord` or `atPct`). An event with no timing began before the scene opened. `open` cuts the front of the mortar and shell away, `lift` fires the shell, which slows as it climbs, `fuse` burns the delay fuse, `burst` opens the shell in the sky, `glow` lights the colour stars on the crate, `bleach` washes the blue one out (it needs `glow`). The launch lights the delay fuse unless `fuse` has its own timing. With `lift` untimed, or `burst` alone, the shell is already near the top.
- **`pattern`** is `peony` (default), `chrysanthemum`, `willow`, `ring` or `heart`; a ring or heart shell has its stars laid out on card inside. **`colours`** (1 to 4) are `red`, `green`, `yellow`, `blue`, `gold`, `silver`, `orange` or `purple`; the first is the main one.
- **`bursts`** (up to 8) are other shells in the sky. `at` is how far right of and above the main burst, in burst widths; `tilt` turns a ring or heart away from the viewer in degrees; `size` is its share of the full width.
- **`shots`** (up to 6; chosen from `show` when left out) name the place each shot ends on. At the site: `site`, `rack`, `mortar`, `stars` (the colour stars on the crate). The shell, wherever it is: `shell`, `climb`. Inside, which need `open`: `tube`, `lift`, `fuse`, `charge`, `pattern`. The sky: `sky` (the main burst), `display` (every burst above the city).
- **`move`** is how it gets there: `drift` (default), `push`, `pull-back`, `orbit`, `descend`, `rise`, `follow`, `hero`. `join: true` carries on from the shot before in one unbroken move instead of cutting.
- **Launch speed.** A shot of `mortar`, `tube` or `lift` plays the launch in slow motion, because a real shell is gone in a single frame; other shots play it at its true speed.
- **`labels`** name a part (`tube`, `casing`, `lift`, `fuse`, `charge`, `stars`) or, with `spot`, one exact place: `star-1` to `star-4` for the colour stars on the crate, left to right, `burst`, or `card` in an open ring or heart shell. Their lines follow the shell and the camera.
- **Sounds.** `lift` and every timed burst bring their own thump and boom, so add none by hand. At most three bursts a second open with a flash, for viewers with photosensitive epilepsy; the rest open without one.

**Tsunamis.** Ready-made `coast-tsunami` (part `seabed`) is a sea from deep ocean to beach; `tsunami: { atWord, minutesPerSecond }` lifts the floor and sends waves both ways. Speed comes from depth and height grows as the water shallows; both are read out, with how much taller than real the depths and wave are drawn. Flooding is illustrative. On a map, `geoMap.arrivals: { lat, lon, hours: [3, 6, 9], atWord }` (renderer `svg`) draws where the wave has got to, computed over `assets/geo/etopo2022-third-degree.i16` (NOAA ETOPO 2022, CC0) with no network. The lines hold for open ocean only: quote a coastal arrival time or wave height only from a source. Any warning-sign or safety advice must cite an official source (for example ready.gov or weather.gov); the sea does not always pull back first.

**Rivers, caves and sinkholes.** Ready-made `river-valley`, `waterfall` and `limestone-cave` come with `river`, `waterfall` and `karst` blocks. `erode: { atWord, years }` wears the land at the sheet's rate: steep, soft reaches cut fastest, what is removed settles at the mouth, and a fall with hard rock over soft is scooped out and moves upstream; the years and distance are read out. `dissolve: { atWord }` grows the cave and `collapse: { atWord }` drops what lies over it, leaving a hole the size of the space. A river that climbs fails, as does a cave in rock water does not dissolve (only limestone). All motion is labelled illustrative.

**Earthquakes.** `shake: { atWord, damper, isolated, fromS }` shakes a model that has a `sway` block (`office-tower` has one). The sway is computed floor by floor from the sheet's storeys, natural period, damping, floor mass and ground period and movement, so views with and without a damper or isolators get identical inputs. `fromS` starts a scene with that many seconds of shaking already gone by; `exaggerate: { of: "sway", times }` enlarges the movement and says so on screen. The shaking is a computed wave, not a recording. Scenes with a building that can shake show no people. It explains; it does not assess a real building.

**Car engines.** `scene3d.machine` with `"type": "car-engine"` and a sheet with `"machine": "car-engine"` plus an `engine` block: `layout` (`inline`, 2 to 6 cylinders; `v`, 6 or 8 with `bankAngle`), `cylinders`, `firingOrder`, `valves` (2 or 4 per cylinder), `fuel` (`petrol` or `diesel`, which needs `injectionBtdc` instead of `sparkBtdc`) and the `source` page. A firing order the crank cannot give fails. Parts: `cylinder-block`, `cylinder-head`, `water-jacket`, `crankshaft`, `connecting-rod`, `piston`, `piston-pin`, `piston-rings`, `camshaft`, `tappets`, `intake-valve`, `exhaust-valve`, `valve-springs`, `spark-plug`, `fuel-injector`, `flywheel`, `oil-pan`. Cut at `x` = 0 to open every cylinder; `azimuth` sets the camera.

**Brakes.** Parts `piston`, `brake-disc`, `brake-pad` and `caliper`; connections `pad-gap` (a pad beside a disc with `offset` of gap), `against` (touching) and `hydraulic` (fluid from one piston to another, `offset` is the pad gap). Hydraulic options name the other moving parts: `pedal`, `ratio` (a sheet value), `rod`, `pad`, `far` and `body` (sliding caliper), `disc` (stops). A state sets `"<master>.pressed"`, and `"<master>.air"` for air in the line (illustrative). Give the scene `"exaggerate": { "of": "movement", "times": 10 }` so the gap and travel can be seen; the factor is shown. The sheet formulas `linePressure`, `clampForce` and `stopTime` work out figures from published inputs; the disc's slowing on screen is paced to be seen and marked illustrative.

**Motion that cannot be computed** goes in the model's `motions`, each with `"basis": "illustrative"`, a `source` listed in `research.md`, a sheet `value` for the full movement and `keys` (`at` 0–1 of the scene, `amount` −1 to 1). It may not replace motion a drive already computes.

Validation fails when parts are unconnected, placed or turned two different ways, or pass through each other, or when a size is typed instead of named.

### The cutaway toilet (`scene3d.toilet`)

One realistic flush toilet sliced open down its middle: tank, flapper, bowl, S-bend, floor and drain. It fills the frame, moves on the spoken words and needs no `model.json` or fact sheet. Set `"enclosure": { "type": "engineering" }` and leave `characters` empty: validation fails if people are listed.

```json
"toilet": {
  "from": "siphon",
  "steps": [{ "to": "lift", "atWord": 1, "overS": 2 }, { "to": "swallow", "atWord": 6 }],
  "shots": [{ "look": "bend" }, { "look": "leg", "atWord": 6 }],
  "marks": [{ "kind": "climb", "atWord": 1, "untilPct": 0.5 }]
}
```

| Field | What it does |
|---|---|
| `from` | the stage the scene opens in. It must be the stage the toilet scene before it ended in |
| `restart` | `true` when the scene begins again in another stage, such as a second way to pour |
| `steps` | the stages it goes to, each from its `atWord` (the first word is 0), in time order; `overS` is how long the change takes |
| `shots` | 1 to 5 places the camera glides to: `whole`, `low`, `tank`, `bowl`, `bend`, `crest`, `leg`, `outlet`, `drain`, `above` |
| `marks` | arrows and gas: `press` (air pushing on the bowl), `pull` (falling water), `climb` (the way up), `air` (air getting in), `gas` (sewer gas held back by the water) |

| Stages | What is seen |
|---|---|
| `closed`, `rest` | a whole toilet, then cut open with still water level with the top of the bend. Going from `closed` slices it open |
| `flush`, `rise`, `fill` | the flapper lifts and water rushes in; the bowl rises; the bend and down pipe fill |
| `siphon`, `lift`, `swallow`, `empty` | the full pipe pulls; the waste goes up the bend, over it and down the drain; the bowl runs low |
| `gulp`, `broken` | air breaks in with a gurgle; the suction has stopped |
| `refill`, `sealed` | fresh water fills the bowl and blocks the gas |
| `glass`, `trickle` | a glass of water, then poured slowly: a thin stream runs over and the waste stays |
| `pail`, `pour`, `pulled` | a pail, then thrown in fast: the bend fills and the waste is pulled over |

`flush`, `gulp`, `refill`, `trickle` and `pour` bring their own sound. The camera never stands still, so leave out `camera` and the scene's own `shots`. As the thumbnail's `heroSceneId`, a scene shows its first shot at the end of its first step.

### Callouts (`scene3d.callouts`)

Up to 4 pointer lines with a label, fixed to a point in the world: `{ "target": [x, y, z], "label", "sublabel"?, "side"?: "auto"|"left"|"right", "color"?, "atWord"|"atPct"? }`. Labels hold 24 characters, sublabels 32.

### Sculpted shapes

Use the real shape instead of building it from boxes; validation rejects crude shoes, drums, grain and crocodiles.

| Object | `setPieces` part `shape` | `props` type |
|---|---|---|
| Shoes | `shoe` | `shoes` |
| Drum | `drum` | `drum` |
| Grain | `grain-stalk`, `grain-patch` (`grainStyle`: `wheat`, `rye`, `rice`, `ergot-rye`) | `grain-field` |
| Crocodile | `crocodile` (`creatureState`: `alive`, `resting`, `dead`), `crocodile-skeleton` | `crocodile`, `crocodile-skeleton` |
| Santa's sleigh and reindeer | none | `reindeer-sleigh` (`reindeer`: 0–8, default 8; `y` above 0.4 flies) |
| TV / Computer screen | `screen` (`screenMotif`: `tv-news`, `tv-bw`, `chart`, `radar`, `cctv`, `medical`, `social`, `generic`, `terminal`, `email`, `alert`, `code`; `screenSubject`: `auto`, `anchor`, `firing-squad`, `courtroom`, `raid`, `crowd`, `protest`, `city`, `ship`, `rocket`, `factory`, `hospital`, `map`; up to 6 `screenLines`; `screenAccent`) | Also supported on `desk` props (`hasComputer: true`) and `tv` dressing |
| Painting / Fresco | `painting` (`paintingMotif`: `medieval-trial`, `portrait`, `landscape`, `religious`, `battle`, `maritime`; `paintingStyle`: `fresco`, `oil`, `tapestry`, `icon`; optional `text` ribbon) | |
| Official / Wax Seal | `seal` (`image` optional PNG file name in `assets/images/` logged in `assets/LICENSES.csv` to render a real transparent PD/CC0 logo in 3D; otherwise procedural `sealMotif`: `bsp`, `eagle`, `scales`, `globe`, `star-wreath`, `bank`, `crown`, `cross-keys`, `shield`, `sun-rays`, `torch`, `anchor`, `wax`; `text` top legend, `sealSubtitle` bottom legend, `sealAccent` ring color — PBR-lit embossed relief + 3D bezel) | |
| Paper talisman | `talisman` (East Asian paper charm; `text`, `secondaryColor` for the border ink) | |
| Starfruit | `starfruit` | |
| Desk | | `desk` (`deskStyle`: `executive`, `modern-table`, `study`, `conference`; `hasComputer`, vintage on) |
| Parametric lathe / hull / portal / organic | `lathe` (`lathePreset`: `vase`, `amphora`, `bottle`, `chalice`, `column`, `turned-leg`, `lamp-shade`, `bowl`, `barrel`, `plate`, `cup`, `jar`, `pot`, `flask`, `mortar`, `pestle`), `boat-hull` (`hullStyle`: `skiff`, `dugout`, `sampan`, `galleon`, `junk`, `cargo`, `warship`; optional `hollow`), `portal-doors` (`openAtPct`, `openDurationPct`, `openAngleDeg` hinged double leaves), or any part with `organicPreset` (`cushion`, `sack`, `boulder`, `foliage-clump`, `fruit-curved`, `food-mound`, `loaf`, `pastry`) | |
| Foods, utensils & small objects | Bottom-grounded (`y = 0`) multi-part shapes: `food-banana-bunch`, `food-plate-meal`, `utensil-spoon`, `utensil-fork`, `utensil-knife`, `utensil-ladle`, `utensil-chopsticks`, `cookware-pot`, `tableware-mug`, `bottle-labeled`, `dropper-vial`, `mortar-pestle`, `woven-tray`; culinary PBR materials: `terracotta`, `ceramic-glazed`, `wicker`, `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, `brushed-metal` | Optional `secondaryColor` tints accent parts (label, liquid, stem, entree) |

A `shoe` part is a laced leather shoe in the part's `color`; with `material: "wood"` it is a carved clog. The longer of its width and depth is its length. Without `rotY`, a part wider than it is deep is shown side-on, toe to the right.

**Surface finishes & lighting moods:** Every `setPieces` part accepts an optional `finish` (`"clean" | "worn" | "aged" | "wet"`). When omitted, surfaces dynamically derive their finish from the scene's `weather` (outdoor rain → `wet`) and `era` (`ancient`/`medieval` → `aged`, `early-modern`/`vintage` → `worn`, modulated by `render_flags.surface_wear`). `scene3d.lighting` and `lightingTo` support `"day"`, `"golden"`, `"night"`, `"dramatic"`, `"noir"`, `"overcast"`, `"candlelit"`, `"storm"`, `"clinical"`, and `"sunset"`, with optional `keyAzimuth` (`-180..180°`) and `keyElevation` (`5..85°`) overrides.

**Dogs, pigs and other animals** (`scene3d.animals`) also take `earStyle`, `collarColor`, `snoutState` (`intact`, `injured`, `healed`), and the behaviours `leap` and `lie_rest`. Dedicated anatomical rigs render canines (`dog`, `wolf`) and pigs (`pig` — sculpted snout/nasal disc, forward-drooping ears, bristly dorsal ridge, cloven trotters, and expressive sclera/pupil eyes). At render time, ground animals automatically keep clear of both standing characters and solid ground `setPieces` (cradles, desks, carts, tables — excluding open cages/platforms/flat rugs). `npm run validate` also warns when an animal clips a vertical cage bar/post or solid `setPiece`, when a `9:16` `CU`/`ECU` on a `setPiece` crops a nearby ground animal off-screen, or when floor furniture floats above `y = 0`.

### Physical set layout (`dressing`) & real-world habitat placement

Set dressing is solid. Before rendering, a layout pass:
- pushes overlapping floor furniture apart along the shortest direction (the smaller piece moves; a chair moves off a desk, not the desk off the chair), and out of set pieces and built-in props;
- carries what rests on a moved piece (a mug, a lamp, a propped `sticky-note` on a desk, crate or counter) and sets it exactly on the surface's top;
- grounds real-life-scale watercraft (`ship` 16.5–20u, `warship` 22u, `fishing-boat` 6.8u, `wooden-skiff` 3.8u) to the active water layout's waterline, elevates characters and deck props positioned within a vessel, `boat-hull`, sloped `boarding: "gangplank"` ramp, or island footprint onto `deckY` (tucking small-boat passengers inside the hollow cockpit), warns on flat square `box`/`rounded-box` boat/ship `setPieces`, and snaps indoor wall-mounted dressing flush against room walls.
- supports `shot: "ESTAB"` and `frameScale: "auto" | "vessel" | "characters"` on `scene3d` / `shots[]` to frame monumental ships, trains, buses, and aircraft at cinematic bounding-sphere distance while keeping on-board character shots clear of hull walls and gunwales.

`npm run validate` rejects physically impossible placements (ships with no water or on land, land vehicles/buildings/unsupported characters inside water, underwater/space objects in mismatched worlds, wall-mounted dressing with no room enclosure). Add `"placement": "free"` on `scene3d` or on an individual prop, dressing item, or animal when an intentionally surreal or metaphorical placement is desired.
- moves a character standing or sitting on a moved piece with it.

Rugs never collide, and wall items stay on walls. `npm run validate` prints each correction as `dressing <i> "<kind>" … renders at pos [x, y, z]`; copy those positions into the script so it matches the render.

### One shot through several places (`oneTake` and `passage`)

`"oneTake": "one-take"` at the top of `script.json` makes the whole video one shot through ordinary `scene3d` places, in 9:16 or 16:9. Every scene after the first has either `continuesShot` (same place) or a `passage` (another place). With `"one-take-cuts"`, 1 to `world.max_cuts` scenes have neither.

```json
{ "id": "s3", "passage": { "through": "doorway", "at": [1.6, 0.45, -3.08], "size": [0.95, 2.45] }, "scene3d": { "enclosure": { "type": "room" } } }
```

| `through` | What is seen | Fields |
|---|---|---|
| `doorway` | The camera flies at an opening in the place before, and the next place is seen inside it until it fills the picture | `at` (the middle of its sill, in the place **before**; required), `size` (width, height; default 1.7 × 3.4), `turn` (degrees; 0 faces the viewer) |
| `past` | Something close to the lens crosses the picture, with the next place behind it | `side` (`right` or `left`: the way the camera goes) |
| `dark` | The camera pushes into darkness and out of it | |
| `cloud` | It climbs into cloud and comes down into the next place | |

- A doorway has to be on something: a building or wall within 1 m, or a room. The dark opening and its frame are added for you, over any door the building has. Put it on the front face of the wall. Keep people out of the camera's way and their hands off the opening, because the next place is drawn in front of them.
- A passage has no transition and no cut sound. It can't join maps, cards, machines or models, and two scenes in the same place use `continuesShot` instead.
- No shot inside a one-take may cut: no `"smooth": false`, `crash-zoom`, `snap-zoom`, `zoom-out-shock` or `impact-shake` in `shots`.
- It ends on its last picture: `"ending": "payoff"`, no outro.
- These places can't be dug, flooded or cut open; that needs a `world`.
- `Shot: places` in `brief.md` tells the roles that a one-take is made this way, and `Shot: world` that it is a changing `world`. Without the line `validate` checks the script as a `world` story.
- **Leaving a room:** put `at` on a wall in view. The back wall's face is at z −8.25 and the side walls at x ±12.75, so use z −8.2 for the back wall; y is 0 for a door. A window is a `doorway` too: give its sill's height as y and its own `size`. To keep a lit window lit until the camera reaches it, put `at` about 0.2 m behind the face of its wall.
- **Where a library house has its door.** With `size` `[w, h, d]`, no turn, and the house at `pos`, add these to `pos` to get `at` (and about 0.05 to z, so the opening sits on the wall):

  | House | x | y | z | Door width × height |
  |---|---|---|---|---|
  | `wooden-house` | 0 | 0.08 h | 0.37 d | 0.19 w (at most 0.9) × 0.44 h |
  | `concrete-house` | −0.17 w | 0.05 h | 0.4 d | 0.18 w (at most 0.9) × 0.52 h |
  | `stone-house` | 0 | 0 | 0.41 d | 0.21 w (at most 0.85) × 0.48 h |
  | `mudbrick-house` | −0.13 w | 0 | 0.47 d | 0.24 w (at most 0.85) × 0.62 h |
  | `bahay-na-bato` | 0 | 0 | 0.39 d | 0.23 w (at most 1.25) × 0.32 h |
  | `nipa-hut` | −0.16 w | 0.2 h | 0.35 d | 0.21 w (at most 0.72) × 0.33 h |
- Timing and colours are in `passages` in the style bible. Validation warns when the same kind is used three times in a row.
- Full examples: `tests/fixtures/one-take-places/` and `tests/fixtures/one-take-places-wide/`.

### One unbroken shot over two scenes (`continuesShot`)

Set `"continuesShot": true` on a scene to play it straight on from the one before: no cut, transition or whoosh. The camera starts where it was and eases into the scene's own move over about 0.8 s.

- Both scenes must be 3D and in the same place, and the scene can't set a `transition`; otherwise validation fails.
- Validation warns about anything that would pop at the join: someone in only one scene, someone not marked `continues`, changed clothes, or different lighting, weather, era, props, furniture, animals or crowds. Copy those fields across unchanged.
- The two scenes count as one shot for the shot-length limits.

### Quiet scenes (`sfx: false`)

Every scene gets automatic sounds: a whoosh or swish at the cut, swishes on camera moves, and a pop or blip as items appear. Set `"sfx": false` on a scene to leave them all out, including document, map and number-ticker sounds. Use it on sober beats such as a death, so only the voice (and the music, if any) plays. Sounds you ask for with a tag (`[sting]`, `[riser]`, `[record_scratch]`, `[reveal]`) still play, and the next scene keeps its own cut sound.

### Transitions

With no `transition`, every scene after the first opens with the style bible's `transitions.default` (`quick_dissolve`, 5 frames). `micro_dive` (14 frames) plunges from a person or object into a microscopic world. `camera_carry` (8 frames) moves the outgoing 3D camera forward and brings the incoming one in from behind. Validation warns past `transitions.max_showy` showy kinds.

**Emotional transitions** mark a turn in the story's feeling. The scene that opens on the new feeling sets `transition` plus `transitionReason`, the story moment that earned it (not shown on screen):

```json
{ "transition": "color_drain", "transitionReason": "the town learns Kabang has died" }
```

| `transition` | For | Frames |
|---|---|---|
| `memory_fade` | Remembering or longing | 16 |
| `color_drain` | Grief or loss | 18 |
| `eyelid_close` | Death, sleep or losing consciousness | 16 |
| `shadow_creep` | Dread or a threat closing in | 20 |
| `dawn_rise` | Hope or recovery | 15 |
| `heartbeat` | Panic or suspense | 16 |
| `ink_bleed` (showy) | A secret, lie or order spreading | 14 |
| `fracture` (showy) | Betrayal or something breaking for good | 12 |
| `time_sweep` (showy) | Years passing or a long wait | 15 |
| `glitch_tear` (showy) | A digital scandal, hack or false image | 10 |

Validation warns when `transitionReason` is missing, when a kind is used twice or sits on the hook or outro, and past `transitions.max_emotional` (3) per video. An overlap never runs longer than a third of the shorter scene.

### Dive to the story's object (`object-dive` & dive variants)

Camera `"object-dive"` plunges onto the object the narration is about. Name it with `focusSetPiece` (a `setPieces[].name`) or `focusDressing` (an index into `dressing`); without either it dives onto the `followTarget` character. Additional dive presets: `"top-down-plunge"` (pure overhead vertical drop onto a desk, map, bed, or floor subject), `"corkscrew-dive"` (banked spiraling plunge onto a reveal/impact beat), and `"dive-past"` (sweeping dive that banks past a foreground subject to reveal what lies behind).

```json
"scene3d": {
  "camera": "dolly-in", "followTarget": "mia",
  "shots": [{ "atWord": 7, "camera": "object-dive", "focusDressing": 2 }]
}
```

- **As the opening shot** it starts high above the set, looking across it, then dives.
- **As a cut** (`shots[]` with `atWord`) it takes off from exactly where the previous shot's lens was, rises a little, and dives: one unbroken flight, no jump. Time `atWord` to the word that names the object.
- The flight is one curved path: a gentle lift-off, a long accelerating plunge (light speed lines and motion blur only at its fastest), and a feathered landing in front of the object, sized to it, that keeps creeping in so it never freezes. The lens narrows on its own softer curve and the camera banks slightly into the arc.
- Small tabletop objects (a mug, a phone, a coin) land from higher up, looking down over what stands in front of them; big ones (a chest, a ship) land lower and wider. `shot` tightens (`CU`, `ECU`) or widens (`WIDE`) the landing.
- A cut may name its own object; otherwise it uses the scene's `focusSetPiece` / `focusDressing`. Validation warns when a dive has no object and errors on a `focusDressing` index that isn't a dressing item.
- **Close-up on a placed prop (`focusProp`):** a `prop-ecu` or `object-dive` cut can frame an item from `props` by index, e.g. a phone held up to show its screen: `{ "atWord": 6, "camera": "prop-ecu", "shot": "ECU", "focusProp": 1, "smooth": true }`. The camera stands back far enough that the whole prop fills most of the frame's narrower side, so portrait Shorts never crop it. Validation errors on a `focusProp` index that isn't a prop.

### Automatic camera

Leave `camera` out of `scene3d` (or write `"auto"`) and the scene gets an opening camera that fits it:

| What the scene shows (first match wins) | Cameras it picks from |
|---|---|
| A blast on the first word or two | An impact move (`impact-shake`), once per video |
| The hook | `close-up-push`, `low-angle-push`, `follow-actor` |
| The outro | `dolly-out`, `crane-up` |
| A `battlefield`, outdoors | `diagonal-sweep`, `raking-bow` |
| A large crowd or a huge vehicle, outdoors | `drone-reveal`, `diagonal-sweep`, `raking-bow` |
| The main character on the move | `side-track`, `follow-actor`, `front-follow` |
| Grief, fear or longing (transition, expression or action) | `close-up-push`, `dolly-arc-settle`, `high-angle` |
| Hope or triumph | `low-angle-push`, `hero-reveal`, `crane-up` |
| An argument, or two people facing each other | `over-the-shoulder`, `dolly-arc-settle`, `low-angle-push` |
| Dark or tense lighting | `arc-push`, `dolly-arc-settle`, `close-up-push` |
| Anything else | `dolly-arc-settle`, `orbit-left`, `dolly-in` |

```json
"scene3d": { "ground": { "kind": "sand" }, "lighting": "overcast" }
```

- **It reads the staging, not the narration.** Give a sad line a sad `expression`, or it counts as an ordinary moment.
- **The main character** is the `followTarget`, else whoever has `speaking: true`, else the first in `characters`. On a `battlefield` the camera always aims at them, since the middle ground between the armies is empty.
- **It varies:** neighbouring scenes avoid the same move, and the video stays within `camera.max_move_kinds_per_video` in the style bible where a move already in use suits the scene. Moves that don't suit the set (a drone in a room, an orbit round people standing close) are skipped.
- A `continuesShot` scene plays on with the last scene's camera when it can.
- **`machine` and `model` scenes** keep a slow swing in an illustrated video. In a realistic one the camera moves round the subject with its labels in frame, and never the same way in two scenes running: low and towering on the hook, closing in on a cut, backing away as parts come apart or at the end, otherwise circling. To choose it yourself, set `camera` to `low-angle-push`, `orbit-right`, `orbit-left`, `dolly-in`, `dolly-out`, `crane-up` or `high-angle`. A `section` or `works` view without a `move`, and a `volcano` or `fireworks` view without `shots`, get them chosen from what `show` brings in, at the words where it happens.
- `npm run validate` prints each choice and why: `auto camera: scene s4 close-up-push (a moment of sadness)`.
- A `camera` you set is never changed. For the plain push that scenes without a camera used to get, write `"camera": "dolly-in"`. Cuts in `shots` always need their own `camera`.

### Automatic object zoom (`autoObjectZoom`)

When the narration names an object on the set, in English or Tagalog, the camera zooms in smoothly on it at that word. You don't set anything. It is skipped in a one-take, on the outro, in scenes that already have a cut or a `docReveal`, and when the opening camera is already on an object. Turn it off for a scene with `"autoObjectZoom": false` in `scene3d`.

### Picture on a model's screen (`screenImage`)

A `model` prop such as a phone can show your own picture: put it in `assets/images/` (and log it in `assets/LICENSES.csv`), then set `"screenImage": "<file name>"` on the prop. `rotX` and `rotZ` tilt a prop toward the camera, and `revealAtPct` (0–1) keeps it hidden until that point in the scene.

### One-take flight (`fly-between` + `flyTo`) & cinema moves

Camera `"fly-between"` with `"flyTo": [x, z]` (on `scene3d` or a shot) rises off the subject, arcs over the set and lands framing `flyTo`. Validation warns when `flyTo` is missing. Additional documentary cinema moves include `"rack-focus"` (holds a two-layer foreground/background frame while smoothly pulling DoF focus from primary to secondary subject), `"hero-reveal"` (glides up from low framing while pushing in onto the hero's face), and `"dolly-arc-settle"` (gentle 20° horizontal arc combined with a steady push-in and feathered settle), `"whip-push-in"` (rapid `easeOutBack` accordion push-in with automatic `swish` SFX), `"whip-pull-out"` (continuous accordion pull-back), `"sky-climb-follow"` (vertical launch-to-apogee chase cam tracking a climbing `focusSetPiece` while ground & skyline recede below), `"portal-push-through"` (pushes physically through a `portal-doors` threshold), and `"focus-shift"` with `"focusTo"` (character id/role, `"ally" | "enemy"`, or `[x, y, z]`) to sweep camera focus and DoF across wide scenes or battlefields. Set `scene3d.battlefield: { separation, axis }` (`12..60u`, `1u ≈ 1m`) with `faction: "ally" | "enemy"` on characters and crowds for realistic opposing-army standoff distance; props, set pieces, dressing, and VFX also accept full `±60u` XZ coordinates and up to `48u` Y altitude (up to `16` props and `14` VFX per scene), `crowd[].moveTo: [x, z]` advances or retreats 3D army formations smoothly across the field, `callouts` support `durationPct` and `attachToSetPiece` for tracking climbing/moving cutaway assemblies, and `vfx` supports `"firework-burst"` (`burstPattern`: `"peony" | "chrysanthemum" | "ring" | "willow" | "heart"`), `"dust-cloud"` (cavalry/infantry ground dust), and `"ember-haze"` (drifting battlefield embers and war smoke). Moving actions (`march`, `charge`, `cavalry_charge`, `running`, `run_panic`, `sneak`, `ride_mount`, etc.) automatically accelerate from Point A to Point B along their facing heading or to an explicit `moveTo: [x, z]` target. Optional scene-level `lightingWave` (`{ toMood, origin, atWord|atPct, durationSec }`) propagates a lighting mood and radial glow ring from a 3D origin; optional character `eyeGlance` (`{ direction, targetPos?, atWord|atPct, durationSec }`) adds targeted close-up pupil glances; `fx: ["comic_burst"]` adds a 12-ray starburst; `crt: true` (or `render_flags.crt_finish`) enables the opt-in retro CRT overlay below captions; and template `"whiteboard-sketch"` (`{ title?, items }`) renders single-pen stroke-by-stroke diagrams. Static scenes exceeding `alive_layer.max_static_s` without cuts, character motion, `lightingWave`, or `portal-doors` emit a non-blocking pacing warning. Actor-tracking moves automatically apply deterministic follow inertia and lead room, mid-scene swoops travel along curved Bézier arcs with subtle banking and DoF focus pulls, and single-character `MS`/`CU` shots add safe Rule-of-Thirds looking room.

### Group reactions (`groupReactions`)

Up to 4 `{ "atWord", "who": "extras"|"all", "action"?, "expression"?, "fx"?, "lookAt"? }` per scene; the plan adds each to every targeted character's `reactions` (`extras` skips `speaking: true` characters; at most 6 beats per character).

### Flips, money and slow motion

- Part `animate.flip`: `{ "axis": "x"|"y"|"z", "turns": 1, "hop"?: 0.6, "atWord"|"atPct", "durationPct"?: 0.18 }` spins the part and hops it back down.
- VFX `"money-burst"`: banknotes fly up and flutter down.
- `scene3d.slowmo`: `{ "atWord"|"atPct", "durationPct"?: 0.25, "rate"?: 0.3 }` slows the 3D world (characters, props, set pieces, animals, VFX, crowds), then ramps it back into step over 10 frames. Camera, voice and captions keep real time.

### Projectiles (`scene3d.projectiles`)

Arrow volleys and ordnance: `{ id?, kind: "arrow" | "bolt" | "bullet" | "cannonball" | "spear", from: [x, y, z], to: [x, y, z], arcHeight?, atWord? | atPct?, durationPct?, count? (1-24), spread?, color?, trailColor?, impactVfx?, landOn?, leadTarget? }`. With 3D people, a single arrow or bolt shot by a standing archer leaves level from their bow, whatever `from` says; give it an `arcHeight` to keep your own path.

- Arrows, bolts and spears (`impactVfx` `"stick"`, the default for them) fly tip-first and **plant in the ground** near `to`, nose down at their fall angle with the head buried, so none are left hanging in the air. Set `landOn: "aim"` only when the shot should stop at the exact `to` height (a wall, door, shield or post).
- **Moving targets are led:** when `to` is on a crowd block with `moveTo`, or a character with `moveTo` or `choreography`, the volley lands where that target is at impact time, not where it stood when the scene began. Aim `to` at the enemy's starting position. `leadTarget: false` turns this off.
- Archers with `draw_bow` / `loose_arrow` within 6 units of `from` aim and release in time with the volley (see `docs/CHARACTER_BIBLE.md`).

To ride along with a shot, use camera `"follow-projectile"`. It follows the first projectile, or the one whose `id` is in `followProjectile`. A scene holds up to 16 projectiles or volleys.

### Riders (`characters[].mount`)

`"mount": { "species": "horse", "color"?, "secondaryColor"?, "tack"?: true, "saddleColor"?, "bardingColor"?, "scale"? }` seats a character on a 3D horse that moves with them. Use the actions `cavalry_charge` or `mounted_archery`. `bardingColor` adds horse armor.

### Battles (`scene3d.battlefield`)

`"battlefield": { "separation": 24, "axis": "x" }` keeps two armies 12–60 units apart (1 unit ≈ 1 m). Mark each character and crowd with `"faction": "ally"` or `"enemy"`.

Unless the scene's `shot` is `CU` or `ECU`, validation fails when a `battlefield` scene lacks any of these:

- at least one `ally` crowd and one `enemy` crowd
- projectiles, or a character using `sword_swing` or `charge`
- 3 or more `vfx`, including `smoke`, `ember-haze` or `dust-cloud`; scenes with water also need `splash`
- fighting poses: no soldier or faction member in a relaxed action such as `standing`, `thinking` or `sit_talk`, and no crowd set to `watch` (the default), `sit`, `stroll` or `dance`
- at sea, a crew on every open-deck warship near the camera

Three cameras suit fleets and armies: `raking-bow` (low, from the front corner), `diagonal-sweep` (a high sweep across the field) and `deck-tracking` (along the length of a ship).

### Ships

| `props` type | What it is |
|---|---|
| `ship`, `warship`, `fishing-boat`, `wooden-skiff` | general vessels; `ship` and `warship` change with the scene's era |
| `panokseon`, `turtle-ship` | Joseon Korean warships |
| `atakebune` | Japanese Sengoku warship |

`"boarding": "gangplank"` or `"ladder"` adds a way aboard a `ship` or `warship`, on the `boardingSide` you choose (`starboard` or `port`). Validation rejects ships built by hand from set pieces, foreground ships scaled below 0.35, and hulls that overlap without a gangplank.

### Crowds (`scene3d.crowd`)

Up to 6 blocks of background people, drawn in the same style as the cast: 2D, or 3D in a script with `"characterStyle": "3d"`:

`{ "pos": [x, z], "rows"?, "cols"?, "spacing"?: 0.95, "y"?, "rotY"?, "colors"?, "behavior"?, "people"?, "props"?, "wardrobe"?, "lookAt"?, "faction"?, "moveTo"?, "cheerAtWord"? }`

```json
"crowd": [
  { "pos": [0, -2], "rows": 3, "cols": 6, "behavior": "protest", "people": "women", "props": "signs" },
  { "pos": [0, -7], "rows": 4, "cols": 5, "behavior": "march", "wardrobe": { "clothing": "armor-roman", "gear": "spear", "shield": "scutum" } }
]
```

- **Size:** `rows` × `cols`. In 2D each block draws at most 18 people. In 3D everyone is drawn, up to 240 in all the blocks of a scene together; over that, the biggest blocks lose people first.
- **`behavior`:** `watch` (default), `cheer`, `dance`, `protest`, `march`, `sit`, `stroll`, `panic`, `battle` or `archery`.
- **Movement:** `moveTo` (`[x, z]`) walks the block to a new place, and any crowd cheers from `cheerAtWord`.
- **On a ship:** people stand on the deck by themselves. Validation fails if any of them would hang over the water.
- **`wardrobe`** (all optional; left out, clothes follow the era). These values change the picture in 2D:

  | Field | Values |
  |---|---|
  | `clothing` | `civilian`, `tunic`, `robe`, `uniform`, `suit`, `workwear`, or armor: `armor-lamellar`, `armor-plate` and `armor-roman` (all three are drawn as the same armor) |
  | `headwear` | `auto`, `none`, `helmet-chinese`, `helmet-roman`, `helmet-medieval`, `helmet-modern` (the last three share one helmet), `conical-hat`, `cap`, `beret`, `headscarf` |
  | `cape`, `capeColor` | `none`, `auto`, `short`, `long`, `commander-only` (one cape length is drawn) |
  | `footwear` | `auto`, `shoes`, `boots` |
  | `gear` | `auto`, `none`, `spear`, `bow`, `musket`, `sword` (drawn as a halberd) |
  | `skinTones`, `hairColors` | 1–6 hex colors shared across the crowd; by default they match the cast |
  | `trimColor` | hex color |

**Not drawn in 2D:** the script format also allows `people`, `lookAt`, `props` (`signs`, `flags`, `phones`, `umbrellas`, `torches`), `wardrobe.shield`, `wardrobe.accessories`, and more `headwear` and `gear` values (such as `turban`, `hood`, `rifle`, `torch`). They pass validation but change nothing on screen in a 2D video. To show one of these there, use a named character.

**In 3D every one of these is drawn.** Crowds are simpler versions of the same 3D people, with the same clothes, grips and steps:

- **`people`:** `mixed`, `women` or `men`. Left out, armies are men and other crowds are mixed, with some elders and a few children.
- **Clothes:** follow the era and the places that the story names, as for the cast. `colors` are the colors of their tops; an army in `uniform` or armor wears the first one.
- **Nobody is like the person beside them:** they differ in face, clothes, color, height and timing.
- **`props`:** about half of the crowd carries the thing. `wardrobe.gear` gives it to everyone.
- **`wardrobe.shield`:** `round`, `kite`, `scutum` or `buckler` in the left hand, in `shieldColor`; `none` for none. It is left out with a bow, gun or halberd, which need both hands.
- **`wardrobe.accessories`:** `pauldrons`, `shoulder-pad`, `belt-plaque`, `sash`, `quiver`, `backpack`, `glasses`; `lantern` and `scabbard` go in the left hand when no shield is there.
- **`lookAt`:** `[x, z]` that they look at. Left out, they look ahead and now and then to the side.
- **`sit`:** people sit on a chair, bench or stool that stands at their place; where there is none, a plain wooden bench is drawn.

### Living worlds (`world`)

For how-it-works videos told in one place. A top-level `world` in `script.json` draws one 3D place behind every scene; spoken words change it, changes last, and one camera path runs from the first frame to the last. It is drawn in a realistic daylight look. `"draft": true` in `world` draws plain shapes with a "BLOCKOUT" mark instead, for checking story, camera and rhythm; `npm run qa` never passes a draft.

```json
{
  "world": {
    "place": { "kind": "river", "width": 16, "depth": 3.5, "soil": 4.5 },
    "things": [
      { "id": "log", "kind": "log", "size": [19, 0.7, 0.7], "at": [0, 0, 0] },
      { "id": "cart", "kind": "cart", "size": [2.8, 1.9, 1.6], "at": [-14, 0, 0], "standing": true }
    ],
    "events": [
      { "scene": "s1", "atWord": 0, "do": "drop", "thing": "log", "seconds": 0.8 },
      { "scene": "s2", "atWord": 0, "do": "cross", "thing": "cart", "over": "log", "end": [0, 0, 0] },
      { "scene": "s2", "atWord": 6, "do": "collapse", "thing": "log" }
    ],
    "stops": [{ "scene": "s2", "atWord": 5, "look": "log", "view": "detail", "side": "left" }]
  }
}
```

- **Measures** are metres: x along the bridge, y up from the bank (the river bed is at `-depth`, rock at `-(depth + soil)`), z toward the viewer and downstream. The slice cuts at z = 0.
- **`things`**: `size` is length, height, width; `at` is the middle of the underside once in place. `standing: true` is there from the start; anything else needs an arrival. Kinds: `log`, `beam`, `stones`, `wall-box` (open box that keeps water out), `footing`, `pier`, `deck`, `girder`, `cart`, `truck`, `person`, `bench`, `crane`, `house`, `boat`. A house comes apart into walls and roof halves; a boat floats and leans with the water under it, and settles on the ground when that goes.
- **`events`** start on a word (the first is 0) and take `seconds`, or the usual time in the style bible. They may run on into the next scene.

| Actions | What they do | Fields |
|---|---|---|
| `drop`, `crane-in`, `stack`, `pour` | Bring a thing in | `thing` |
| `remove` | Takes it away, broken or whole | `thing` |
| `bend`, `crack`, `collapse`, `wash-away` | Ways to fail; `bend` with `amount` 0 straightens. Only `log`, `beam`, `deck` and `girder` bend or crack | `thing`, `amount` (metres of sag) |
| `cross` | Walks or rolls to `end`, standing on `over` | `thing`, `end`, `over` (an id, or a list laid end to end), `carry` |
| `work` | A person does a job: `dig` (shovel), `hammer`, `point`, `look-up` or `wipe` (their forehead). It changes only the person; a hole still needs its own `dig` action on the same word | `thing`, `job`, `at` (for dig, hammer and point) |
| `react` | A person turns to something and shows a feeling, then goes back to what they were doing. Only with `"characterStyle": "3d"` | `thing`, `expression`, and `toward` (an id) or `at` (a spot) |
| `dig`, `scour`, `fill` | Make or close a hole; none goes into rock | `at`, `radius`, `depth` |
| `water` | River height from its usual level, and speed (1 = usual); what is left out stays as it was | `level`, `speed` |
| `pump-out` | Empties a `wall-box`; the river stays | `thing` |
| `slice`, `close-slice` | Open and close the ground along the bridge | |
| `arrow`, `gauge` | Shown only during the event | `at`, `end` / `text` |
| `daylight`, `rain` | Hour of the day (5 to 20); rain from 0 to 1 | `hour` / `amount` |
| `lift` | Raises the ground for good (lowers it when `height` is negative). With `broken` it breaks along a line running that many degrees from z, and only the x side of it moves. Only in a described place | `at`, `height`, `radius`, `broken` |
| `wave` | One wave over a sea or lake, from `at` to `end`, where it stops on land. `height` is metres above the water at the shore; it is lower and faster over deep water by itself. `"lead": "trough"` draws the sea back first; `ashore` (`scene`, `atWord`) sets the word on which it reaches the shore, and `shallows` the earlier word on which it gets to shallow water, where it slows and rises. Only in a described place | `water`, `at`, `end`, `height`, `lead`, `ashore`, `shallows` |
| `shake` | An earthquake, strong at first and dying away; `amount` 0 to 1 | `amount` |

- **People** (`"kind": "person"`) are 3D workers. `size` needs their height (the middle number); `wear` may set `clothes`, `band`, `trousers`, `skin`, `hair`, `hat` and `boots`. They start `standing`, walk with `cross`, and are never dropped in, hurt or washed away. Stand them 0.85–1.1 m from a spot to dig and 0.5–0.9 m from one to hammer, 0.45–1.35 m high. Validation warns above the style bible's `worker.walk_m_per_s_max`.
- **3D people:** with `"characterStyle": "3d"` and the realistic look, they are the same 3D people as in other videos. Each person may set `gender` (`female`, `male`), `age` (`young`, `middle`, `elder`), `build` (`slim`, `average`, `stocky`, `child`) and `appearance`, with the same choices as other characters (no `photoHead`). What is left out is mixed across the crew: women and men, with different faces, builds and hair. The same script always gives the same people.
- **Their clothes:** anyone without clothes in `appearance` is dressed for work in the story's year: plain working clothes of the time, a hard hat from 1919, a safety vest from 1964. `wear` still sets the colours. For another trade, give `appearance` an outfit. `year` in `world` sets the year people dress for; without it, the earliest year in `topic` counts, else today.
- **Reacting:** `expression` is `shocked`, `scared`, `surprised`, `worried`, `sad`, `angry`, `curious`, `thinking`, `happy` or `excited`. A reaction takes at least 1.2 s and can't overlap a walk or another reaction. During a job the job waits, tool in hand, then goes on, so let the job end at least 0.8 s after the reaction. People never speak or look at the camera.

```json
{
  "characterStyle": "3d",
  "world": {
    "year": 1995,
    "things": [
      { "id": "deck", "kind": "deck", "size": [18, 0.6, 4], "at": [0, 0, 0], "standing": true },
      { "id": "ben", "kind": "person", "size": [0.6, 1.72, 0.6], "at": [-14, 0, 3.4], "standing": true, "gender": "male", "age": "middle", "build": "stocky" }
    ],
    "events": [
      { "scene": "s1", "atWord": 0, "do": "work", "thing": "ben", "job": "dig", "at": [-15, 0, 3.4], "seconds": 7 },
      { "scene": "s1", "atWord": 6, "do": "collapse", "thing": "deck" },
      { "scene": "s1", "atWord": 7, "do": "react", "thing": "ben", "toward": "deck", "expression": "shocked" }
    ]
  }
}
```

- **Carrying:** a thing with `standing` and `from` lies at `from` until a `cross` with `carry` takes it to its `at`. Both must be 0.4–0.7 m straight ahead of where the walk starts and ends. Long things go across the way they walk (up to 2.4 m); picking up and setting down take 0.85 s each.

```json
{
  "things": [
    { "id": "ana", "kind": "person", "size": [0.6, 1.7, 0.6], "at": [-14, 0, 2], "standing": true, "wear": { "hat": "#F2C230" } },
    { "id": "plank", "kind": "beam", "size": [0.3, 0.08, 2], "from": [-13.5, 0, 2], "at": [-9.5, 0, 2], "standing": true }
  ],
  "events": [
    { "scene": "s1", "atWord": 0, "do": "cross", "thing": "ana", "end": [-10, 0, 2], "carry": "plank", "seconds": 4.5 },
    { "scene": "s2", "atWord": 0, "do": "work", "thing": "ana", "job": "hammer", "at": [-10, 1, 2.7], "seconds": 2.1 }
  ]
}
```

- **A described place** (`"kind": "land"`) is any outdoor land and water, put together from parts. x runs from left to right, z toward the viewer, y up from 0. `npm run -s world-places` lists what it can be made of once it is offered in `/make-video`; a script can use it at any time.

```json
{
  "place": {
    "kind": "land", "size": [120, 90], "base": -12,
    "forms": [
      { "id": "beach", "kind": "slope", "at": [10, 0], "size": [40, 10], "height": 14 },
      { "id": "hill", "kind": "hill", "at": [48, -20], "size": [30, 30], "height": 9 }
    ],
    "layers": [{ "material": "sand", "thick": 2 }, { "material": "rock", "thick": 10 }],
    "water": [{ "id": "sea", "kind": "sea", "level": 0, "rough": 0.3 }],
    "surfaces": [{ "material": "sand" }, { "material": "grass", "above": 1.5 }],
    "around": [{ "kind": "palms", "at": [36, -20], "size": [10, 40], "density": 0.4 }]
  }
}
```

| Part | What it is | Names |
|---|---|---|
| `forms` | Shapes added to `base`, and to each other where they overlap. `slope` and `cliff` rise along x and stay up beyond; `turn` turns a form (degrees). `channel` and `basin` go down, `hill` and `ridge` up | `plain`, `shelf`, `slope`, `cliff`, `channel`, `basin`, `hill`, `ridge` |
| `layers` | What a slice shows, from the top down; the last goes on for ever | `topsoil`, `sand`, `clay`, `gravel`, `rock`, `basalt` |
| `water` | Bodies of water at a `level`; `area` limits one, `flow` moves a river, `rough` is 0 to 1. Leave it out for dry land | `sea`, `river`, `lake` |
| `surfaces` | What lies on top. The first covers everything; later ones cover a patch (`at`, `size`, `turn`) or a height (`above`, `below`) | `grass`, `dry-grass`, `sand`, `snow`, `rock`, `mud`, `asphalt`, `concrete` |
| `around` | Things in the distance and along the sides, never in water or in the way | `trees`, `palms`, `pines`, `rocks`, `houses`, `buildings`, `mountains` |

  In such a place a stop may look at a form, a body of water, `wave` or `site`, and `across` sets the metres shown from side to side. Validation says how high the ground is where a thing hangs or is buried, and which way and how far to move a person whom water would reach.
- **`stops`** say where the camera is on a word. `look`: a thing's id, `river`, `bed` or `site`. `view`: `act` (close), `result` (higher and wider), `slice` (straight on, below ground), `reveal` (high and wide), `detail` (closest). Optional: `side` (`left` or `right`), `at` (a spot instead), `cut: true` (at most `world.max_cuts` in the style bible, 5; validation warns when nothing happens within a second of it). Events that no stop covers get their own; `npm run validate` prints them as `world camera:` lines.
- **Screen shape:** the same world works in 9:16 and 16:9 (`"format": "landscape-16x9"`, which needs `targetDurationSeconds`; use 60 for the limits of a vertical one). In 16:9 the camera stands further back than the width of the subject needs, so that its surroundings show, and it swings less far round while the ground is cut open.
- **Rules**: captions only, `"ending": "payoff"`, no outro, and no `scene3d`, `geoMap`, `transition` or `continuesShot` on the scenes. Validation fails when a thing is used before it has fully arrived or after it is gone or broken, when something it carries is left in the air, when two stops are closer than the shortest camera move, or when the camera would pass through something. It warns about a scene in which nothing changes, long still stretches, and events that had no time for a camera stop.
- **Thumbnail:** `metadata.heroSceneId` picks the scene whose break or arrival it shows, close up and caught as it happens; without one it shows the finished place from afar.
- **Sounds** need nothing in the script. Steps, tools, landings, breaks and splashes sound on contact and by material; the river, a flood, rain, truck engines and cart wheels play underneath and drop while someone speaks. `"sfx": false` on a scene silences its short sounds, not that background. To use your own recording, put it in `assets/sfx/` under the sound's name, such as `world-splash-1.wav` or `world-rain.wav` (all names: `SOUNDS` and `LOOPS` in `remotion/lib/world/sounds.ts`).
- Colours, usual times, sound levels, lens, drift and view angles are in `world:` in the channel's `style_bible.yaml`. Example: `tests/fixtures/living-world/`.
