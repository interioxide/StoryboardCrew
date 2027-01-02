# StoryboardCrew

An AI video-production studio that turns any topic or story idea into a finished **animated documentary, explainer, or original fiction video** — in **9:16 vertical** (YouTube Shorts, Reels, TikTok) or **16:9 landscape** (YouTube long-form), across one or more channels and languages.

You give it a topic (or `--fiction` story prompt). A coordinated crew of specialist agents researches verified facts (or crafts an original story), writes a measured hook and narration, audits the script, and stops once for your approval. After approval, the art and scene teams design a locked visual bible and build **100% modular Three.js 3D worlds** (`ground`, `water`, `enclosure`, `backdrop`, `weather`, `envPalette`, 21-shape composable `setPieces` with a library of 33 illustrated objects (furniture, buildings, goods, tools) and set-piece gravity, and modular 3D world-space `vfx` including explosions, lightning, fire, splashes, and custom particle emitters), **modular characters, bold-ink 2D or realistic 3D** (slot-by-slot outfits, headwear, weapons, 24-shape vector `customAccents`, lip-sync, gaze, and combat/dramatic choreography), and **offline `geoMap` world maps**, then independently fact-check every visual detail and review a rendered contact sheet before writing upload metadata.

Then `npm run video` renders the MP4 with voice, word-by-word captions, cinematic camera moves (quick dissolves, object close-ups, zoom-to-read documents, slow motion), sound effects, and ducked music — plus a thumbnail and `upload.txt` — and `npm run qa` verifies the final render before you publish.

Everything is free, open source, and runs locally on a CPU: Kokoro TTS (plus optional Edge TTS / ElevenLabs), whisper.cpp, Remotion, Three.js, FFmpeg, and Node. No paid APIs are required and no AI runs at render time. The agents run in the AI coding tool you already use: Claude Code, Antigravity, Codex, Cursor, Gemini CLI, or others.

## How it works

```
you: /make-video "the Great Fire of London"
 │
 ├─ choose channel, voice, story mode (documentary or --fiction), format (9:16 or 16:9), duration, structure, style, names, sources & overlays
 ├─ researcher        angle candidates + 5–10 facts with opened source URLs + structured visual cues & reference photos
 │                    (you pick the angle; skipped in --fiction mode, where scriptwriter creates story.md)
 ├─ scriptwriter      a measured 1–3 s hook + narration with inline audio/emphasis tags, validated with the real voice
 ├─ script-auditor    independently audits script.md against research.md for facts, abbreviations, and clarity
 │
 ├─ ⏸  YOU APPROVE THE SCRIPT  (or ask for changes; it revises and asks again)
 │
 ├─ art-director      locks 60-30-10 palette, lighting arc, modular 3D location blueprints & slot-by-slot character sheets
 ├─ scene-director    builds modular scene3d worlds, setPieces, 3D vfx, character choreography, cameras, shots & geoMap beats,
 │                    then validates them and fixes its own errors
 │                    (a one-take whose place changes: the world-director builds it instead of both)
 ├─ visual-auditor    fact-checks wardrobe, hair, props, sets, locations, flags, era & VFX (auto-triggers art-director fixes)
 ├─ scene-reviewer    renders and inspects a midpoint contact sheet of every scene against its spoken line
 ├─ publisher         writes 3 title + thumbnail options, description with sources, and hashtags (you pick the title)
 ├─ audio-engineer    checks audio settings, sound-effect cues and music licenses
 └─ validate          validates schema, timing, era accuracy & staging, routing any issues back to the right agent
 │
 ▼
videos/wizzy-en/the-great-fire-of-london/script.json
 │
 ▼  npm run video -- videos/wizzy-en/the-great-fire-of-london/script.json
 ▼  npm run qa    -- videos/wizzy-en/the-great-fire-of-london
the-great-fire-of-london.mp4 + thumbnail.png + upload.txt + qa_report.md
```

Every stage writes a file in `videos/<channel>/<slug>/`, so you can read or edit any stage, and an interrupted run can be resumed.

| File | Written by | What's in it |
|---|---|---|
| `brief.md` | `npm run new-video` + `/make-video` | topic, date, `Channel:`, and optionally `Mode: fiction`, `Voice:`, `Format: 16:9`, `Look:`, `Duration: <N>s`, `Structure:`, `Style:`, `Names:`, `SourceCredit: show`, `Overlays:`, `Ending:` (see [Brief options](#brief-options)) |
| `research.md` *(or `story.md`)* | researcher *(or scriptwriter in `--fiction` mode)* | angle candidates + sourced facts + structured visual cues, or original story premise, characters, setting & plot arc (`story.md`) |
| `script-outline.md` | scriptwriter | the one-sentence story, 3 scored hook drafts, the question → answer plan for each beat, what was left out, and a cold-read score per beat |
| `script.md` | scriptwriter | hook, beats (with sources in documentary mode), outro, measured Checks, `Status: draft/approved` |
| `script-audit.md` | script-auditor | PASS/FIX on facts, abbreviations and clarity before your approval |
| `style-bible.md` | art-director | 60-30-10 palette, lighting arc, exhaustive modular location/environment blueprints, slot-by-slot character model sheets, with a linked table of contents at the top |
| `visual-audit.md` | visual-auditor | PASS/FIX on wardrobe, props, sets, flags, places and era |
| `titles.md` | publisher | 3 title + thumbnail options and your `Chosen:` pick |
| `script.json` | scene-director, art-director, publisher | scenes, 100% modular `scene3d` (`ground`, `water`, `enclosure`, `backdrop`, `weather`, `setPieces`, `vfx`, `crowd`, `docReveal`, `callouts`), modular `characters[].appearance`, `geoMap`, and upload metadata |
| `qa_report.md` | `npm run qa` | PASS/WARN/FAIL per check and the claims to verify |

## The crew

Each role is a plain Markdown file in `.claude/agents/`. That's the hand-edited source: `npm run sync-agents` generates the copies Antigravity (`.agents/agents/`) and Codex (`.codex/agents/*.toml`) read. Never edit the generated copies; the tests fail while one is stale.

| Role | What it does |
|---|---|
| researcher | Finds one specific angle and 5–10 facts, each backed by a page it actually opened |
| scriptwriter | Outlines the story, drafts it, reads it cold and rewrites the weakest beats. Writes the hook and narration in the channel's voice, in simple everyday words anyone can follow in one listen, with clear, story-first explanations (framing details, motives, artifacts, and visual anchors), inline tags for emphasis/pauses, and real-voice timing checks |
| art-director | Locks the visual identity: 60-30-10 palette, lighting arc, recurring 3D set motifs, character model sheets. Later fixes whatever the visual-auditor finds |
| scene-director | Storyboards the script into shots: 3D worlds, characters, crowds, cameras, readable documents, maps and templates. Runs `validate` and fixes its own errors |
| world-director | For one-take videos whose place itself changes (dug, flooded, built on), in place of the art-director and scene-director: builds one lasting 3D place, what happens in it on each word, and the camera's path. Looks at its own stills and fixes them |
| scene-reviewer | Checks a contact sheet of every scene (or every camera stop of a one-take) against its spoken line |
| audio-engineer | Audio settings, voice chain, sound-effect placement, music ducking, mastering, licenses |
| script-auditor | Checks `script.md` against `research.md` before your approval: facts, simple wording (a retell test on every beat, with easier replacements suggested), explained abbreviations, and meticulous story-clarity ("why" logic, artifact purpose, visual alignment) |
| visual-auditor | Fact-checks everything on screen (wardrobe, hair, props, sets, locations, map places, flags, era) against `research.md` and sources it opens; also works on videos already made (`/visual-audit videos/<channel>/<slug>`) |
| publisher | 3 title + thumbnail options, description with sources, hashtags, in the channel's tone and language |
| qa-reviewer | Runs `npm run qa` and reviews the video like a viewer: hook, dead stretches, loop seam |

The coordinator that runs them in order is `.agents/skills/make-video/SKILL.md`.

## Visual Mode: Unified Three.js + Offline GeoMap

Every video renders through one unified single-pass pipeline (`npm run new-video -- [--format 9:16|16:9]`):

- **Aspect ratio:** **9:16 vertical Short** (`1080×1920`, default) or **16:9 landscape** (`1920×1080`, YouTube long-form — full-frame wide staging, landscape templates, `1280×720` thumbnail, no loop tail or follow badge).
- **Three.js (`scene3d`):** realistic **3D people** ([the default](#brief-options)) or flat, bold-ink **2D articulated characters** (Y-axis billboarding, full modular `appearance` + 24-shape `customAccents` with arm/hand/head/torso/waist/foot anchors, target-aware directional reaching, weapon swings, combat & social acting poses, 2-bone IK foot-planted walking, authored eased arm clips (`motionSegments`) and IK hand reaches (`handTargets`) with joint limits, optional curved ink-stroke arms (`inkPath`), and a validator that flags single-frame limb snaps) acting inside **100% modular 3D environments** (`ground`, `water`, `enclosure`, `backdrop`, `weather`, `envPalette` + regional `flora`, up to 14 composable `setPieces` with parametric lathe/organic presets, bottom-grounded multi-part foods, utensils, cookware & small tabletop objects, culinary PBR materials, `dressing`, `practicals`, world-space `vfx` including explosions, splashes, lightning, sparks, fire, smoke, muzzle-flash, shockwave, confetti, and custom `"particles"` emitters, plus curated local CC0 `.glb` props indexed in `assets/models/catalog.json`). Fast single-pass CPU-friendly render in Remotion.
- **Story modes (`--fiction` or documentary):** Supports both fact-checked documentary explainers (default, backed by `research.md` and `visual-auditor`) and **original AI-created fiction** (`--fiction` / `Mode: fiction`, using `story.md` with no web research or source URLs required).
- **Offline World Maps (`geoMap`):** Any scene can use `geoMap` to render a real-world Natural Earth vector map (offline 50m/10m TopoJSON + `d3-geo`, zero paid APIs) in flat Mercator, **2.5D tilted flyover** (`pitch`/`bearing`), or **3D orthographic globe** (`projection: "globe"`), or a lit **WebGL paper-relief 3D globe** (`renderer: "globe3d"`: raised land, depth-banded seas, zoom-adaptive graticule and a globe-to-region dive, with the new `paper-atlas` theme), with seamless `continuesShot` across consecutive map scenes, multi-color `factions` (including sequential spread), custom historical `territories` polygons, curated oceans & major rivers, pins with mini flags, radius zones, multi-waypoint `routes` with moving travel markers (`arrow`, `ship`, `plane`, `army`, `train`, `dot`) and auto-distance labels, editorial widgets (`legend`, `scaleBar`, `yearTicker`), host PiP (`hostOverlay`), word-synced `atWord` reveals, and automatic offline map SFX.
- **Real-world placement, real-life vehicle scale & grounding:** Procedural ships, boats, land vehicles, and aircraft render at true human-relative scale (`1u ≈ 1m`) with playable curved ship hulls (never square box platforms), `shot: "ESTAB"` / `frameScale` cinematic framing for monumental vessels, `npm run validate` enforcement of logical 3D spatial habitats and curved watercraft (set `placement: "free"` for intentional surreal scenes), and deterministic waterline, curved-deck/gangplank, and wall-frame grounding.
- **Automatic camera:** a 3D scene with no `camera` gets one that fits its mood, action and place, such as a slow push for grief or a drone reveal for a huge crowd; `npm run validate` lists each choice and why (see [Automatic camera](docs/SCRIPT_SYNTAX.md#automatic-camera)).
- **Cinematic look:** scenes cut with a 5-frame quick dissolve by default, with 10 emotional transitions for the story's turning points (grief drains the colour, a memory fades in warm, years sweep past like a clock hand), physically weighted 3D camera moves (damped Steadicam follow with lead room, `front-follow` hero face tracking, `orbit-follow` mid-flight orbital tracking, curved Bézier swoops with banking, 3-octave angular handheld breathing, Rule-of-Thirds looking room, automatic word-triggered object zoom-ins, and motivated DoF `rack-focus`, `hero-reveal`, `dolly-arc-settle`, `whip-push-in`, `whip-pull-out`, `sky-climb-follow`, `portal-push-through`, and `focus-shift` moves), 3D pyrotechnic `firework-burst` comet-trail bursts (`peony`, `chrysanthemum`, `ring`, `willow`, `heart`) and live setPiece-tracking 3D `callouts`, real-world battlefield army standoff (`battlefield` + `faction`, `±60u` props/sets/VFX, advancing `crowd[].moveTo` formations, and `dust-cloud`/`ember-haze` war atmosphere), accelerated Point-A-to-Point-B character locomotion (`moveTo` & automatic heading travel) and smooth altitude jumping (`choreography[].y` with takeoff anticipation crouch, airborne leap pose, and automatic takeoff/landing dust clouds), physics-aware character-attached set pieces (`attachTo`), hollow containment chambers (`hollow: true` for furnaces/cages/bars), animated hinged 3D `portal-doors`, scene-level radial `lightingWave` mood sweeps, close-up `eyeGlance` micro-acting, 2D `comic_burst` & stepped `speed_lines` overlays, opt-in retro CRT broadcast finish (`render_flags.crt_finish` / scene `crt`), with in-world close-ups of the object being named, documents the camera zooms in on so viewers can read them (scrolls, letters, phone chats, IDs, receipts), embossed PBR official/wax seals and role-authentic character badges, computer screens, animated background crowds, slow-motion beats, stylized-PBR 3D shading with synchronized procedural albedo/normal/roughness/AO textures, world-space UVs, dynamic era/weather surface finishes (`wet`, `worn`, `aged`), camera-relative rim lighting, 10 lighting moods with mood-aware offline reflections, shot-scaled soft shadows, baked room vertex AO & architectural trim, volumetric window sunbeams, parametric beveled/lathe/organic geometry, semantic CC0 `.glb` auto-upgrade with material harmonization, clearcoat/sheen physical surfaces, shape-matched contact shadows, subtle outlines, and opt-in crevice ambient occlusion (`render_flags.shading_mode`, `ink_outlines`, `contact_shadows`, `world_uv_scale`, `camera_relative_rim`, `glb_harmonize`, `architectural_trim`, `surface_wear`, `ambient_occlusion`, `ao_intensity` — or `toon` for legacy cel shading), depth of field, and subtle bloom (kept low so boards and signs stay readable). Tuned per channel in `style_bible.yaml`.
- **Worlds:** outdoor and indoor sets, plus outer space, underwater, inside the body (`fluid`, `vessel`) and vehicle interiors (car, aircraft, cockpit, train, bus), each with matching props and optional 3D callout labels.
- **Character acting & 3D collision safety:** **16-way directional facing** (`22.5°` increments across front, front-3/4, side, back-3/4, and back) with continuous 360° camera-relative interpolation, vertex-matched head silhouette morphing, camera-elevation face parallax (plus `facingMode: "screen"` override), sculpted eyes/noses (`noseShape`)/organic viseme mouths, curved torso folds, far-limb depth darkening, sculpted Bézier hands (`front`/`three-quarter`/`side`/`back`), view-specific barefoot & ankle-pivoted footwear, global 9-region historical attire rules (`docs/HISTORICAL_ATTIRE_GUIDE.md`), 16-way simian/monkey face anatomy, smooth 360° octant turns, seated poses, smooth dancing, and over 150 everyday, work and reaction actions with smooth motion (including `eat_fruit`/`eat_kamayan`/`sit_eat` with animated falling food crumbs & juice residue, hugs, mano po, karaoke, and pushing a cart). A character can carry on into the next scene with the same pose, feelings, clothes and held items, so a walk or chase runs straight through the cut (or plays as one unbroken camera shot); people react when someone hits, hugs or greets them, characters sit down and stand up smoothly, fingers open and close, and loose clothes and long hair sway. Furniture is solid (overlapping pieces are pushed apart and tabletop items rest on their surface; `hollow: true` chambers/cages/bars let prisoners stay inside without ejection), crowds are drawn with the same 2D articulated characters as the cast, with era-accurate outfits or your own `wardrobe` (armor, helmets, weapons, skin tones) and behaviors (`watch`, `cheer`, `dance`, `protest`, `march`, `sit`, `stroll`, `panic`, `battle`, `archery`), and ground animals (including dedicated anatomical canine and porcine rigs) automatically avoid colliding with both standing characters and solid 3D `setPieces`, backed by pre-render validator warnings for solid-shell imprisonment, missing eating actions, cage-bar clipping, solid-object collisions, floating furniture, and `9:16` close-up cropping.
- **Captions-only overlays:** with `overlays: "captions-only"` (the default for every video; `"full"` is chosen per video), nothing is drawn over the picture except word-by-word captions, the top-right channel watermark, any explicit `scene.numberTickers` rolling numeric callouts, and the animated infographic cards (charts, stats, pictograms, gauges, timelines, comparisons, map pins), which always show; title cards and bullet lists stay hidden.
- **Endings & manual shoutouts:** `ending: "outro"` closes on a spoken follow card; `ending: "payoff"` (9:16 videos, and one-takes in either shape) ends on the last payoff shot with no outro. Optional **shoutout scenes** (`## Shoutout` in `script.md`, `role: "shoutout"` + `template: "shoutout"` in `script.json`) are **manual via prompt only** (never auto-added): they showcase one or more user-provided social media profile screenshots cycling sequentially over the outro's dark spotlight + festive VFX backdrop with no logo, no Follow button, and no captions.

Videos are told by an off-screen narrator; there is no on-screen mascot or host.

## Engineering explainers

For "how does it work" videos about machines, a scene can show a moving, cut-open **four-stroke engine** with gas flow, heat colours, force arrows, labels and measurements, in 9:16 or 16:9. Every number comes from a sourced fact sheet (`machine-sheet.json`), and the render stops if one is wrong or missing. Other machines and structures are assembled from parts in `model.json` and get the same studio stage, cuts, exploded views and labels; the available parts and ready-made models are listed in [`docs/MODEL_CATALOG.md`](docs/MODEL_CATALOG.md), and `npm run model-preview -- shaft-drive` shows one. Fields: [`docs/SCRIPT_SYNTAX.md`](docs/SCRIPT_SYNTAX.md#engineering-scenes-scene3dmachine).

A video can also take place in **one lasting 3D world** (`world` in `script.json`): spoken words drop, build, break, dig and flood things, every change stays, and one camera path runs through the whole video. The place is a river, or any outdoor land and water described in the script: a coast, a lake, a valley, a plain, with waves, earthquakes and ground that lifts or breaks. 3D workers walk, dig, hammer, carry and point in it. It is drawn in a realistic daylight look, and steps, tools, landings, water and engines make their own sounds. In its captions a colour always means something: yellow for the key word, red for danger, blue for water. Pick **One-take** in `/make-video` for a story whose place changes to get such a video; it can be 9:16 or 16:9, runs about 40 seconds and is made from a chain of problems and fixes. For any other story, **One-take** glides through ordinary places in one shot instead: along a street, through a door, into a room, up through cloud ([how](docs/SCRIPT_SYNTAX.md#one-shot-through-several-places-onetake-and-passage)). Set `"draft": true` on it for quick plain shapes while you check story and camera; `npm run qa` does not pass a draft. Fields: [`docs/SCRIPT_SYNTAX.md`](docs/SCRIPT_SYNTAX.md#living-worlds-world).

A ready-made **cutaway flush toilet** (`scene3d.toilet`) shows how flushing works with no people on screen: the tank empties, the S-bend fills, the waste is pulled over, air breaks the suction and fresh water blocks the gas. Slow and fast pouring are included. Fields: [`docs/SCRIPT_SYNTAX.md`](docs/SCRIPT_SYNTAX.md#the-cutaway-toilet-scene3dtoilet).

Mechanical topics covered so far: petrol and diesel car engines (inline and V), manual gearboxes, differentials, hydraulic disc brakes, jet engines, wind turbines and steam turbines.

Electrical topics covered so far: electric motors and generators, transformers and the power grid, home circuits and breakers, lithium-ion cells and packs, desktop computer parts and a simplified look inside a chip. Currents are calculated from the wiring, and home wiring videos explain how it works without giving steps for working on it.

Civil topics covered so far: suspension bridges and trusses, bridge piers and piles built in a river, timber and concrete block houses, tall buildings in earthquakes, gravity, arch and embankment dams (a gravity dam can be cut open to show its pipe, turbine, seepage and spillway), and tunnel boring machines. Forces, water pressure, sway and soil volume are calculated; anything not sourced is marked illustrative, and none of it assesses a real structure.

Fireworks: an aerial shell at a realistic night launch site can be shown closed, cut open, launched and bursting in several patterns and colours, with its own cinematic camera and sounds. It never shows powder amounts, mixtures or how to build one.

Geology topics covered so far: rock layers, faults and plate boundaries, earthquakes and their waves, volcanoes (a stratovolcano can be shown in a realistic landscape and cut open down to its magma, with its own cinematic camera), tsunamis (side view and computed arrival times on the map), rivers, waterfalls, caves and sinkholes. Blocks are side profiles carried straight back; rock figures come from the fact sheet, exaggerated drawing is labelled, and none of it forecasts an event.

## Requirements

- Node.js 20+ (built on 24; [OpenSpec](#planning-code-changes-openspec) needs 22.20+)
- FFmpeg, which includes `ffprobe`
- Git
- About 100 MB of disk for the Kokoro voice model. It downloads automatically on first use into `.cache/`.
- For rendering: about 400 MB of disk for whisper.cpp, its model and Remotion's headless browser. whisper.cpp is compiled on macOS (Xcode command line tools) and Linux (`build-essential`); Windows downloads prebuilt binaries.
- Optional: [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) on your `PATH` for more accurate character lip sync (there's a built-in fallback)
- An AI coding tool with **file access, shell access and web search** (see [Using it with your AI tool](#using-it-with-your-ai-tool))

## Setup

Pick your operating system. Each guide ends with the same check: `npm test` passes and `measure-hook` prints a number. The check names `--channel wizzy-en` because that channel uses the free local Kokoro voice; the default channel, `kahit-ano-tl`, uses ElevenLabs and needs an API key.

### macOS

1. **Install the tools** (with [Homebrew](https://brew.sh)):
   ```bash
   xcode-select --install          # compiler for whisper.cpp
   brew install node ffmpeg
   ```
2. **Install the project and the render tools:**
   ```bash
   git clone git@github.com:interioxide/StoryboardCrew.git
   cd StoryboardCrew
   npm install
   npm test                                         # unit tests, no network needed
   npm run measure-hook -- --channel wizzy-en "Why did London burn?"   # first run downloads the voice model, then prints e.g. 1.90
   npm run setup-render                             # one time: whisper.cpp + model + Remotion browser + sound effects
   ```
3. **Optional settings:** `cp .env.example .env`, then uncomment what you need (see [Environment variables](#environment-variables-env)).

If `npm install` fails with `EACCES` in `~/.npm`, your npm cache has wrong permissions. Fix it with `sudo chown -R $(whoami) ~/.npm`, or install with a temporary cache: `npm install --cache /tmp/npm-cache`.

### Windows (PowerShell)

1. **Install the tools**, then open a new PowerShell window so `PATH` refreshes:
   ```powershell
   winget install OpenJS.NodeJS.LTS
   winget install Gyan.FFmpeg
   winget install Git.Git
   ```
   Check FFmpeg is on your `PATH`: `ffmpeg -version` and `ffprobe -version`.
2. **Install the project and the render tools:**
   ```powershell
   git clone https://github.com/interioxide/StoryboardCrew.git
   cd StoryboardCrew
   npm install
   npm test
   npm run measure-hook -- --channel wizzy-en "Why did London burn?"
   npm run setup-render
   ```
   On Windows, `setup-render` downloads prebuilt whisper.cpp binaries, so no C++ compiler is needed.
3. **Optional settings:** `Copy-Item .env.example .env`, then uncomment what you need.

### Linux (Debian/Ubuntu)

1. **Install the tools:**
   ```bash
   sudo apt update
   sudo apt install -y git ffmpeg build-essential curl   # build-essential compiles whisper.cpp
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
   ```
   Any Node.js 20+ works (nvm is fine too). On other distributions, install the same packages with your package manager.
2. **Install the project and the render tools:**
   ```bash
   git clone https://github.com/interioxide/StoryboardCrew.git
   cd StoryboardCrew
   npm install
   npm test
   npm run measure-hook -- --channel wizzy-en "Why did London burn?"
   npm run setup-render
   ```
   Remotion's headless browser needs a few system libraries on minimal servers. If the render complains about a missing `.so` file, install it, for example `sudo apt install -y libnss3 libatk-bridge2.0-0 libgbm1 libasound2`.
3. **Optional settings:** `cp .env.example .env`, then uncomment what you need.

### Optional extras (all systems)

- **Rhubarb Lip Sync**, for more accurate lip sync on speaking characters (`render_flags.rhubarb_lipsync`): download the release for your system from [GitHub](https://github.com/DanielSWolf/rhubarb-lip-sync/releases), unzip it, and put the `rhubarb` executable on your `PATH`. Without it, a built-in fallback is used.

### Environment variables (`.env`)

Copy `.env.example` to `.env` (git-ignored). Values set in your shell always win over `.env`.

| Variable | What it's for |
|---|---|
| `ELEVENLABS_API_KEY` | Only when `voice.engine` is `"elevenlabs"` |
| `POLY_PIZZA_API_KEY` | Optional, free: lets `npm run fetch-models` search Poly Pizza as well as the Smithsonian |

## Quick start: your first video

1. **Set your channel:** edit `channels/wizzy-en/channel.json` (name, audience, voice, outro line), or make your own with `/new-channel`. See [Channels](#channels).
2. **Make the script** in your AI tool. In Claude Code:
   ```
   /make-video "why the Titanic sank"
   ```
   It asks which **channel** the video is for, then **how the camera should move** (one-take, one-take with a few cuts, or separate scenes), with documentary or fiction, the aspect ratio (**9:16** Short is recommended, or **16:9**) and the **voice** (the channel's default is recommended). Next it asks **what the people should look like**: 3D characters (recommended), 2D characters, or 2D with cutout photo heads (documentaries). Then come structure, target duration, style, how to handle names, whether to show sources, and the on-screen overlays. A one-take runs about 40 seconds and shows captions only, so it skips duration and overlays. If the story needs its place dug, flooded or broken, a one-take can show only 3D people; the 2D options then say that the video will use separate scenes. It researches the topic, suggests **5–7 different story angles** and asks you to **pick one** (the top 3 first, then `Show more angles`; you can also keep your original topic or type your own; each shows a short title, its surprise, its weak spot and its score, e.g. `Score: 19/20 · Very strong`), writes and audits the script, and **stops for your approval**. Reply `approve`, or say what to change.
3. **Let it finish:** after approval the crew plans the 3D scenes and characters and writes the upload text. You **pick the title** from 3 title + thumbnail options (or type your own), then it validates everything. You get `videos/<channel>/<slug>/script.json` and an interactive prompt to render right away, preview in Remotion Studio, or stop.
4. **Render and check:**
   ```bash
   npm run video -- videos/<channel>/<slug>/script.json   # MP4 + thumbnail + upload text
   npm run qa -- videos/<channel>/<slug>                  # must pass before you post
   ```
5. **Post it:** upload `videos/<channel>/<slug>/<slug>.mp4` with `thumbnail.png`, and paste the title, description and hashtags from `upload.txt`.

In Claude Code, start every new video with `/make-video "<topic>"`, then `/render` it. Interrupted? Run `/make-video --resume <slug>`.

## Configuration

Each channel's own files control everything: mainly `channels/<id>/channel.json` and `channels/<id>/style_bible.yaml` (see [Channels](#channels)). No agent or component has a name, color or timing written into it.

### `channels/<id>/channel.json`: who you are

Your channel, narrator and voice. The project ships with two channels, `kahit-ano-tl` (`Kahit Ano`, Tagalog, ElevenLabs voice, the default) and `wizzy-en` (`Wizzy Knows`, English, local Kokoro voice). Change the default in `channels/index.json`. Edit one or make your own with `/new-channel` before your first real video.

```jsonc
{
  "channel": {
    "name": "Curious Bits",                   // used in descriptions, watermark and tone
    "tagline": "Small facts, big stories",
    "audience": "curious teens and adults, 13+",  // sets the research and writing level
    "language": "en",                         // "en" or "tl" (Tagalog)
    "outroLine": "Follow for one more fact tomorrow.", // spoken on the outro scene and ends the description
    "hashtagsAlways": ["#shorts", "#history"] // added to every video
  },
  "narrator": {                               // the off-screen storyteller's voice and manner
    "personality": "a curious, sharp documentary storyteller",
    "speakingStyle": "short punchy sentences, playful, never sarcastic",
    "catchphrases": ["Wait, it gets better."],// at most one per video
    "avoid": ["slang that dates fast", "talking down to the viewer"],
    "poses": ["idle", "talking", "pointing", "surprised"]
  },
  "voice": { "engine": "kokoro", "id": "am_fenrir", "speed": 1.0 }, // "kokoro" (local), "edge-tts", or "elevenlabs"
  "voiceOptions": [],                         // other voices /make-video offers per video (optional)
  "limits": {
    "hookSeconds": [1.0, 3.0],
    "narrationMaxSeconds": 58,                // 2 s under the 60 s Shorts limit
    "words": [75, 150]
  },

  // Everything below is optional; these are the defaults unless noted.
  "audienceLens": {                           // whose everyday life the story is told through (no default)
    "region": "Philippines",
    "currency": { "code": "PHP", "symbol": "₱" }, // foreign amounts get converted to this
    "everydayComparisons": ["a kilo of rice", "a jeepney fare"]
  },
  "cta": { "commentPrompt": true, "commentLabel": "Comment below" }, // a beat asking viewers to comment
  "sourceCredit": { "enabled": false, "label": "Source" }, // small on-screen "Source: …" on data scenes
  "ending": "outro",                          // or "payoff": end on the last shot, no outro (9:16, or a one-take)
  "hideWatermark": false,                     // true hides the top-right channel watermark
  "hideOutroLogo": false,                     // true hides the logo and name on the outro card
  "outro": { "style": "pill", "followLabel": "Follow", "showLine": true } // closing scene: "pill" or "logo"
}
```

`ending`, `hideWatermark` and `hideOutroLogo` are channel defaults: the same keys in a video's `script.json` (or `Ending:` in its `brief.md`) override them for that video. A video's `script.json` can also set `"pronunciation": { "term": "spoken" }` to override TTS pronunciation for that video only while keeping captions spelled as written. Overlays are not a channel setting: each video picks its own.

A typo fails loudly with the field path, e.g. `voice.engine: Invalid option: expected one of "kokoro"|"edge-tts"|"elevenlabs"`.

**Colors and mix levels:** Add a `"style"` section to `channels/<id>/channel.json`. Every field is optional, and these are the defaults:

```jsonc
"style": {
  "palette": ["#FFD84D", "#7FD1FF", "#FF9EC7", "#9EE493", "#FFB86B", "#C7A6FF"], // scene backgrounds, in order
  "textColor": "#FFFFFF",
  "textOutline": "#1D1D1F",
  "musicVolume": 0.12,   // 0 turns music off
  "sfxVolume": 0.5       // 0 turns sound effects off
}
```

Scene templates live in `remotion/templates/`; the 3D worlds and characters in `remotion/three/`.

Engineering scenes also read `units` (`{ "imperial": true }` adds the imperial figure after each metric one) and `engineeringNotes` (the on-screen notes in your language; English by default).

### Brief options

`/make-video` asks for these and writes them into the video's `brief.md`. Leave a line out to use the default.

| Line | Values | Default |
|---|---|---|
| `Mode:` | `fiction` (original story, no web research or sources) | documentary |
| `Voice:` | `<engine>:<id>[@<speed>]` | the channel's `voice` |
| `Format:` | `16:9` | 9:16 |
| `Look:` | `realistic` (natural ground, sky, water, smoke and materials; 2D people stay illustrated, 3D people are realistic) or `illustrated` | written by `new-video` from the channel's `render_flags.look`, which is `realistic`; an older brief without it stays illustrated |
| `Finish:` | `cinematic` (richer light, glow and colour in realistic videos) or `standard` | written by `new-video` for realistic videos from the channel's `render_flags.finish`, which is `cinematic`; an older brief without it stays standard |
| `Characters:` | `2d` (illustrated people) or `3d` (solid, realistic people; **the default**) | written by `new-video` from your pick; without one, `2d` for the illustrated look and with `--photo-heads`, otherwise `3d`. 2D people work in separate scenes and in a one-take through ordinary places, not in one whose place changes (`Shot: world`). An older brief without it has 2D people |
| `Duration:` | `<N>s`, 10–3600 | 60 s |
| `Camera:` | `one-take` (one unbroken shot), `one-take-cuts` (the same, with 1 to 5 cuts at the biggest moments) or `scenes` (a new place for each part). A one-take works for any story, in 9:16 and 16:9 | none: the script decides; `validate` holds the script to the choice when there is one |
| `Shot:` | For a one-take: `world` (one place that is dug, built on, flooded or broken) or `places` (the camera glides through ordinary places: doorways, past something close, darkness, cloud) | written by `/make-video`; without it a one-take counts as `world` |
| `Structure:` | `explainer`, `top-n`, `versus`, `mystery`, `then-vs-now`, `story` | picked by the scriptwriter |
| `Style:` | `narrative`, `documentary`, `suspense`, `explainer` | — |
| `Names:` | `hide-all` (**Anonymous**: no personal names **or calendar dates/years** in the script, on screen, or in the upload text; roles and relative time instead), `reveal-at-end` (main person named only in the payoff), `hide-dates` (people are named, but no calendar dates/years in the script, on screen, or in the upload text; relative time instead), `normal` (names and dates used naturally) | new videos start as `hide-all`; a brief with no `Names:` line is `normal` |
| `SourceCredit:` | `show` | hidden |
| `Overlays:` | `full`, `captions-only` | `captions-only` |
| `Ending:` | `payoff`, `outro` | the channel's `ending` |

### Channels

You can run several channels from one project, for example one in English and one in Tagalog. Each channel is a folder of its own:

```
channels/index.json           { "default": "kahit-ano-tl" }: the channel used when a video names none
channels/<id>/channel.json    identity, narrator, voice, limits, ending, outro (below)
channels/<id>/style_bible.yaml  colors, safe zones, timings, audio levels
channels/<id>/pronunciation.yaml  how the voice should say tricky words (optional)
channels/<id>/logo.png        watermark and logo outro (optional)
```

- **Make or remove one:**
  - `/new-channel` asks for everything (language, voice engine, outro style, logo) and checks the result with `npm run validate-channel`.
  - `/remove-channel <id>` first runs `npm run channel-usage -- <id>` to list the videos and `assets/LICENSES.csv` rows that use it. It won't remove the default channel, and it always keeps the channel's videos.
- **Videos are filed by channel:** each video lives in `videos/<channel>/<slug>/` and records its channel (`Channel:` in `brief.md`, `"channel"` in `script.json`).
  - `validate`, `measure-hook`, `video`, `check-scenes` and `qa` all follow that, with no extra flags.
  - `validate` reports a video that sits in the wrong channel's folder.
  - A video with no `Channel:` line uses the channel of its folder.
- **Only `wizzy-en` and `kahit-ano-tl` are tracked in git.** Other channels you create are git-ignored (`channels/*/` in `.gitignore`), so your channel identities, voices and API choices stay on your machine.
- **Voice per video:** `/make-video` asks which voice narrates each video and recommends the channel's `voice`. You can offer more in `channel.json`:
  ```jsonc
  "voiceOptions": [{ "engine": "edge-tts", "id": "fil-PH-BlessicaNeural", "speed": 1.0 }]
  ```
  The pick is saved in `brief.md` as `Voice: <engine>:<id>[@<speed>]`, for example `Voice: edge-tts:fil-PH-BlessicaNeural`, and every command uses it for that video.
- **Closing scene:** `"outro": { "style": "pill" | "logo", "followLabel": "Follow", "showLine": true }`.
  - `pill` is the default.
  - `logo` needs the channel's `logo.png`.
  - `followLabel` is the button's word in the channel's language, e.g. `"I-follow"`.
  - `showLine: false` keeps the outro line spoken but off screen.

### Real people: drawn from photos

When a video shows a real person (a senator, a scientist, a historical figure), the researcher links a photo of them under `## Reference images` in `research.md`, and `npm run fetch-refs` saves it into the video's `refs/` folder.
- The art-director looks at each photo and writes the person's look from it: hair length and style, hairline, exact facial hair, face shape and age. Memory gets these wrong.
- The scene-director dresses the character (hair, facial hair, eyewear, costume, palette) from that description.
- The scene-reviewer checks the drawn likeness against the same photo.

With 3D characters the researcher also records each person's gender, age, features and sourced clothes, and the art-director fills in a likeness table from the photo. A 3D person is a portrayal by key features, never an exact copy, and never wears a photo.

People with no authentic image (`none`) are drawn from period sources instead. The photos are only for likeness: they are never traced or committed, and they appear in a video only as cropped heads when you choose **2D with cutout photo heads**.

**Photo heads that react:** with cutout photo heads, a person can have extra real photos beside the main one, listed as `<id>_happy`, `<id>_serious`, `<id>_shocked`, `<id>_left` or `<id>_right`. The head switches photo when the character's expression or direction changes. Anything without its own photo keeps the main one. Faces are never warped, retouched or AI-generated.

### Tagalog channels

For a channel with `"language": "tl"`, the scriptwriter, scene-director and publisher follow [`docs/TAGALOG_GUIDE.md`](docs/TAGALOG_GUIDE.md). It covers:
- `ang`/`ng`/`sa` markers matching the verb
- `ng` vs `nang`, `rin`/`din`, `raw`/`daw`
- where small words like `ba`, `na` and `lang` go
- natural Tagalog word order instead of English word order
- Taglish verbs (`i-follow`, `nag-viral`)
- KWF spelling
- counts from 1 to 10 spoken in Tagalog (`tatlong pulis`, `limang minuto`), while dates, money, percentages and measurements stay figures

On these channels `npm run validate` also prints `warn tagalog:` lines for the mistakes a program can catch:
- a wrong `rin/din`, `raw/daw`, `rito/dito` or `roon/doon`
- un-hyphenated English verbs like `nagviral`
- a bare `Like, Share and Follow`
- a count from 1 to 10 written as a figure in the narration (`3 na pulis` instead of `tatlong pulis`)

The warnings never fail validation; the agents fix them before handing off. Use Edge TTS (`fil-PH-AngeloNeural`, `fil-PH-BlessicaNeural`) or ElevenLabs `eleven_multilingual_v2` for Tagalog, because Kokoro speaks English only.

**Dates are said in English.** Tagalog scripts write calendar dates in English (`July 30, 1907`). On ElevenLabs, each date is voiced as its own English request and joined back into the line, so the Tagalog voice can't translate it. `npm run qa` warns **Dates Spoken in English** when whisper still hears a Tagalog month or year.

### Using ElevenLabs TTS (optional)

Kokoro (local, free, Apache-2.0) is what `wizzy-en` uses, and `edge-tts` is also built in. The default channel, `kahit-ano-tl`, is already set to **ElevenLabs**, so it only needs the API key (step 1). To use ElevenLabs on another channel, set your API key in the environment and switch `voice.engine` to `"elevenlabs"` in `channels/<id>/channel.json`:

1. Copy `.env.example` to `.env` (git-ignored) and add your API key:
   ```dotenv
   ELEVENLABS_API_KEY=sk_...
   ```
   *(Or export `ELEVENLABS_API_KEY` in your shell — shell variables take precedence over `.env`.)*
2. Update the `"voice"` block in `channels/<id>/channel.json` with your ElevenLabs Voice ID (find it in the ElevenLabs dashboard under **Voices**):
   ```json
   "voice": {
     "engine": "elevenlabs",
     "id": "JBFqnCBsd6RMkjVDRZzb",
     "speed": 1.0,
     "modelId": "eleven_multilingual_v2",
     "stability": 0.5,
     "similarityBoost": 0.75
   }
   ```
   - `modelId`, `stability` (`0..1`), and `similarityBoost` (`0..1`) are optional (defaults: `"eleven_multilingual_v2"`, `0.5`, `0.75`).
   - `speed` is clamped to ElevenLabs' supported `0.7–1.2` range.
3. Run `npm run measure-hook` and `npm run video` as usual.

**Saving credits.** Each scene's recording is cached by everything sent to the voice engine: engine, voice id, speed, model, stability, similarity and the exact spoken text (after numbers and `pronunciation.yaml`). So:
- Editing a word in one scene re-voices only that scene; every other scene reuses its audio.
- Changing the style bible's voice chain (EQ, compression, pauses) re-processes the saved raw recordings, with no new TTS call.
- Changing the voice, its settings or speed re-voices every scene. So does `--force`, so avoid it on ElevenLabs videos.
- `measure-hook` caches durations in `.cache/measure.json`, so re-measuring a script only pays for the parts that changed.
- Before voicing anything with ElevenLabs, `npm run video` lists the scenes and characters it would bill and exits **4**. Re-run with `--spend-credits` to go ahead. A re-render with nothing to voice needs no flag.

> **Licensing note:** ElevenLabs' Free plan (~10,000 credits/month) is **non-commercial only** (testing/personal use, with attribution). Monetized YouTube/Reels/TikTok videos require a paid ElevenLabs plan, or stick with local **Kokoro** for free commercial use.

### `channels/<id>/style_bible.yaml`: how it looks and sounds

The single source of truth for the house style: canvas, safe zones (where platform buttons cover the frame), camera presets, pacing (a visual change every 1.5–3 s, a re-hook at 40–55 %), captions (Poppins Black, at most 5 words on screen), audio levels (−14 LUFS), the look and motion of infographics (`infographics`), CPU-safety `render_flags` and accessibility limits. The QA gate checks videos against the same file.

Related presets live next to it:

| File | What's in it |
|---|---|
| `config/templates.json` | scene templates: `title-card`, `character-bullets`, `comparison-split`, `stat-pop`, `data-chart`, `call-to-action`, `timeline`, `map-pin`, `did-you-know`, `then-vs-now`, `host_plus_map`, `host_plus_split`, `host_plus_timeline`, `full_cutaway`, `size_comparison`, `myth_vs_fact`, `whiteboard-sketch`, `pictogram`, `gauge`, `ranking-race`, `process-flow`, and the manual-only `shoutout`. Infographic templates (tagged `category: "infographic"`) always animate over the picture, also in `captions-only` videos (see `docs/SCRIPT_SYNTAX.md`) |
| `config/expressions.yaml`, `config/poses.yaml` | character expressions and poses |
| `config/rig.json` | the 2D character rig (check with `npm run validate-rig`) |
| `config/infographic-icons.json` | icon names the infographic templates accept |
| `config/map-regions.json` | short names for groups of real regions on maps, e.g. `Mindanao`, `Visayas`, `Metro Manila` |
| `channels/<id>/pronunciation.yaml` | how the voice should say names and tricky words |

How the code fits together: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). More detail: `docs/STYLE_GUIDE.md`, `docs/SCRIPT_SYNTAX.md` (inline script tags), `docs/CHARACTER_BIBLE.md`, `docs/ASSET_PIPELINE.md`.

## Using it with your AI tool

The workflow is written once and shared by every tool:

- **`.agents/skills/make-video/SKILL.md`** is the coordinator: the steps, the approval stop, resuming and error routing.
- **`.claude/agents/*.md`** are the role instructions.
- **`AGENTS.md`** gives any tool the project rules and points at both. `CLAUDE.md` mirrors it for Claude Code.

Tools that can start subagents run each role as a subagent. Tools that can't play each role themselves, one after another, reading the role file fresh each time. The output is the same either way.

### Claude Code

```
/make-video "the Great Fire of London"           # research → approved script → script.json
/make-video --resume the-great-fire-of-london
/render videos/<channel>/<slug>/script.json      # validate, render, then QA
/qa videos/<channel>/<slug>                      # QA an existing render
/visual-audit videos/<channel>/<slug>            # fact-check what's on screen
/add-asset <path>                                # import a CC0/PD/CC-BY asset and log its license
/new-channel, /remove-channel <id>               # manage channels
/openspec-propose "<idea>"                        # plan a code change (see Planning code changes)
```

The roles are real Claude Code subagents (`.claude/agents/`) and the commands live in `.claude/commands/`. Restart Claude Code after cloning so it picks them up.

### Codex

Codex reads `AGENTS.md`, loads project skills from `.agents/skills/`, and runs the roles as custom agents from `.codex/agents/` (named with underscores, e.g. `visual_auditor`). Open the repo and ask:

```
Use the make-video skill to make a video about the Great Fire of London.
Use the make-video skill to resume the-great-fire-of-london.
```

The researcher needs **web search**, so make sure it's enabled in your Codex settings. Codex asks before running shell commands unless you allow them; the agents only need the npm commands listed under [Commands](#commands).

### Antigravity

Antigravity reads `AGENTS.md`, loads skills from `.agents/skills/` and roles from `.agents/agents/`, and has a workflow for every command in `.agents/workflows/` (e.g. `make-video.md`):

```
/make-video
```

It asks for the topic (or a slug to resume). You can also just ask "use the make-video skill to make a video about …".

### Any other agent (Cursor, Gemini CLI, Aider, …)

Point it at the coordinator:

```
Read .agents/skills/make-video/SKILL.md and follow it to make a video about the Great Fire of London.
```

It needs to read and write files, run shell commands and search the web.

### Using fewer tokens

- **Start a new session for each video** (in Claude Code, run `/clear`), so old chat isn't carried along.
- **Ask for small edits.** The roles change only the lines that need it in `script.json` and `style-bible.md`; ask for the same when you request changes yourself.
- **Keep `script.json` compact.** The scene-director runs `npm run format-script` on every new video; run it yourself on a file that has been spread out again.
- **Choose the model:** Claude Code's roles use your session's model. Switch with `/model`.

## Approving the script

The run stops once and shows you the hook, each beat with its sources, the outro, and the measured numbers. Reply:

- **`approve`**: the narration is frozen and the run goes straight through to `script.json`.
- **anything else**, e.g. "make the hook punchier" or "cut the part about the Lord Mayor": the scriptwriter revises, re-measures and asks again.

If the hook is still over the channel's limit (`limits.hookSeconds`) after the scriptwriter's tries, approval is blocked until you suggest a shorter one.

## Rendering the video

```
npm run video -- videos/<channel>/<slug>/script.json            # render
npm run video -- --preview videos/<channel>/<slug>/script.json  # open it in Remotion Studio to scrub through first
npm run video -- --draft videos/<channel>/<slug>/script.json    # quick 720p draft (<slug>-draft.mp4)
npm run video -- --force videos/<channel>/<slug>/script.json    # redo the voice and timings too
```

It runs six steps and prints each one:

1. **check**: runs the same checks as `npm run validate`, so a script that doesn't validate never renders.
2. **voice**: Kokoro (or Edge TTS / ElevenLabs, if configured) reads each scene with the video's voice, numbers are spelled out for speech (dates in English on Tagalog channels), names follow `pronunciation.yaml`, the voice goes through an EQ/compressor chain, and silence at the start and end of each clip is trimmed.
3. **timings**: whisper.cpp times every spoken word, and the script's own words are matched to them, so captions show your text, not whisper's spelling.
4. **plan**: works out every scene's length, captions, sound effects and music. The target duration (60 s unless `Duration:` says otherwise) is a hard limit: if the video would run over, the pauses between scenes get shorter. It only refuses if the narration alone is over the limit.
5. **render**: Remotion renders each scene's Three.js set and composes it with the captions, camera moves and effects into the MP4 and the thumbnail.
6. **finish**: FFmpeg levels the loudness to −14 LUFS in two passes and the output is checked (`1080×1920` for 9:16 or `1920×1080` for 16:9, one audio track).

Then run the QA gate (below). A video isn't done until it passes.

You get, in `videos/<channel>/<slug>/`:

| File | What it is |
|---|---|
| `<slug>.mp4` (`<slug>-draft.mp4` for a draft) | the video: 1080×1920 (9:16) or 1920×1080 (16:9), 30 fps, voice, word-by-word captions, sound effects, music |
| `thumbnail.png` | 1080×1920 (9:16) or 1280×720 (16:9) image: the hero scene still plus the publisher's thumbnail text |
| `upload.txt` | title, description with sources (and chapter timestamps on 16:9) and hashtags, ready to paste |
| `render/` | working files and caches (not committed). Change only style, music or templates and the next render skips the voice and timing steps. |

A 55 s Short renders in about a minute on an M1. After `npm run setup-render`, nothing needs the internet.

### Endings and the watermark

- **`ending: "outro"`** (default): the script ends with a short spoken outro (`channel.outroLine`) on its own scene over a smooth dark-opacity spotlight backdrop (~72% dim + vignette + kinetic rays, sparkles and drifting motes), featuring illustrated Like/Share/Bell micro-badges, a 3D-gloss **Follow** pill with animated pointer tap & click-burst shockwave, and a glowing channel logo (or hero logo card with `outro.style: "logo"`). 16:9 videos always use this.
  - **Calm outro:** for a sober story, set `"calm": true` in the outro scene's `templateProps` to drop the rays, sparkles and drifting motes. The button, badges and logo stay.
- **`ending: "payoff"`** (9:16 videos, and one-takes in either shape): no outro scene; the video ends on the last payoff shot.
- `channel.outroLine` ends the description either way.
- The channel watermark sits top right on every hook and body scene, also with captions-only overlays. Hide it with `hideWatermark: true`, and the outro's logo and name with `hideOutroLogo: true` (in `channel.json`, or per video in `script.json`).

### 3D scenes are checked before they render

`npm run validate` checks every scene's `scene3d` before anything renders: characters standing inside furniture or set pieces, close-ups with no subject, cameras that show the open sides of an indoor set, `WIDE` shots indoors, static shots held longer than 3 s, sitting characters with no seat, overlapping furniture, unreadable documents, and shouting lines with no shouting character. It also rejects crude stand-ins (box shoes, a cylinder drum, cone grain, a box crocodile) when a sculpted version exists.

```bash
npm run check-scenes -- videos/<channel>/<slug>/script.json          # audit every scene (no render)
npm run check-scenes -- videos/<channel>/<slug>/script.json --sheet  # + render/review/sheet.png: stills of every scene
```

`/make-video` runs both: problems go back to the scene-director, and a scene-reviewer agent checks the sheet for scenes that don't show their line or contain unrelated objects.

### Music and sound effects

- **Music:** put tracks you're allowed to monetize (e.g. from the YouTube Audio Library) in `assets/music/`. Each video picks one and remembers it in `render/music.txt`. With no tracks, videos have voice and sound effects only.
- **Sound effects:** a pop, a whoosh and a blip are generated with FFmpeg, so there's nothing to license. To use your own, put `pop.wav`, `whoosh.wav` or `blip.wav` in `assets/sfx/`. The sounds of a lasting 3D world are made the same way and can be replaced too (names in [`docs/SCRIPT_SYNTAX.md`](docs/SCRIPT_SYNTAX.md#living-worlds-world)); log your own recordings with `npm run add-asset`. For a quiet scene, set `"sfx": false` on it in `script.json` (see [SCRIPT_SYNTAX](docs/SCRIPT_SYNTAX.md)).

Music is ducked under the voice automatically.

#### `npm run video` exit codes


| Exit | Meaning |
|---|---|
| 0 | rendered |
| 1 | the render or the output check failed (including narration over 60 s) |
| 2 | a tool is unavailable: Kokoro, FFmpeg, whisper.cpp or Remotion's browser. Run `npm run setup-render`. |
| 3 | bad input: `script.json` doesn't validate, bad config, an unsupported pose, or a missing file |
| 4 | the ElevenLabs voice would spend credits: it lists the scenes and characters. Re-run with `--spend-credits` to voice them |

## The QA gate

A rendered video isn't done until it passes:

```bash
npm run qa -- videos/<channel>/<slug>          # or a specific .mp4
```

It writes `qa_report.md` (to `videos/<channel>/<slug>/` and `out/<slug>/`) with PASS, WARN or FAIL for: duration, resolution, frame rate and codec, integrated loudness and true peak, silence gaps, speaking rate, a moving first frame for the hook, no fully still frames (the outro and engine scenes are not counted), a mid-video re-hook, visual change cadence, moving holds, caption and UI clearance, caption length and contrast, flash frequency, dates spoken in English (Tagalog channels), and the asset license ledger and attributions. Exit 0 means passed, 1 means a check failed.

## Assets and licenses

Every imported asset (characters, props, backgrounds, FX, icons, sound effects, music) must be CC0, public domain, CC-BY or OFL, and logged in `assets/LICENSES.csv`. Import with:

```bash
npm run add-asset -- "<path>" --category props --license CC0-1.0 --source <url> [--era <era>] [--attribution "<credit>"]
```

**3D models:** `npm run fetch-models` finds a free `.glb` (CC0 or CC-BY, up to 15 MB) on Poly Pizza or the Smithsonian, saves it to `assets/models/` and logs its license. Run it yourself before the scenes are built; nothing is downloaded while rendering, and a model it can't find is drawn with built-in shapes instead.

```bash
npm run fetch-models -- --query "spanish galleon" --id galleon
npm run fetch-models -- videos/<channel>/<slug>   # every model under "## Hero 3D Models" in its style-bible.md
```

## Commands

The agents run most of these; you can too.

| Command | What it does |
|---|---|
| `npm run new-video -- "<topic>" [--fiction] [--channel <id>] [--voice <engine>:<id>[@<speed>]] [--format 9:16\|16:9] [--look illustrated\|realistic] [--finish cinematic\|standard] [--characters 2d\|3d] [--photo-heads] [--duration <seconds>] [--structure <name>] [--camera one-take\|one-take-cuts\|scenes]` | Creates `videos/<channel>/<slug>/brief.md` (default documentary, default channel, and 9:16 when omitted) and prints the slug (`-2`, `-3`… if taken in that channel). `--fiction` sets `Mode: fiction` (skips web research/sources); `--duration` (10–3600 s) sets a target length other than the 60 s default; `--structure` is one of `explainer`, `top-n`, `versus`, `mystery`, `then-vs-now`, `story`. `--characters` is how people are drawn; `3d` needs the realistic look and cannot be combined with `--photo-heads`. Both styles work with every `--camera`; a one-take whose place changes has 3D people only. `--camera` is how the camera moves; the one-take styles work for any story, in both shapes. A 16:9 one-take with no `--duration` gets `Duration: 60s`, which gives it the same limits as a vertical one (about 40 s once pauses are cut). |
| `npm run -s world-places` | Lists the 3D places that can change during a one-take video (`Shot: world`), the stories each one fits, and the things and actions that can be shown. Every other story can be a one-take through ordinary places (`Shot: places`). `/make-video` always asks how the camera should move (unless you pass `--camera` or resume a video) and makes a one-take only when you pick it |
| `npm run measure-hook -- [--channel <id>] [--voice <engine>:<id>] "<hook text>"` | Speaks the text with that channel's (or voice's) voice and prints its length in seconds. Durations are cached in `.cache/measure.json`, so re-measuring unchanged text is free |
| `npm run measure-hook -- --full videos/<channel>/<slug>/script.md` | Measures the whole narration and prints `hookSeconds`, `narrationSeconds`, `words`, `narrationHash` for the script's Checks section |
| `npm run validate -- videos/<channel>/<slug>/script.md` | Pre-approval checks on the script |
| `npm run validate -- videos/<channel>/<slug>/script.json` | Full checks against the approved script. Before the publisher adds the upload text, it lists the scene errors plus one `metadata: not written yet` line |
| `npm run fetch-refs -- videos/<channel>/<slug> [--force] [--photo-mode]` | Downloads the reference photo of each real person listed under `## Reference images` in `research.md` (Wikipedia/Commons/Wikidata, Library of Congress, museums, archives, international `.gov`, public broadcasters, academic & sports sites) into `refs/` and writes `refs/manifest.json`. With `PhotoHeads: on` (or `--photo-mode`), verifies Commons files are real photographs (rejecting paintings, drawings, sculptures, SVGs, and AI art). Extra reaction photos (`<id>_happy`, `_serious`, `_shocked`, `_left`, `_right`) that are missing, duplicate or fail are reported and skipped; only a failed main photo exits 1 |
| `npm run style-toc -- videos/<channel>/<slug>` | Adds or refreshes the linked table of contents at the top of the video's `style-bible.md`. `/make-video` and `/visual-audit` run it for you; run it yourself after renaming sections by hand |
| `npm run cut-heads -- videos/<channel>/<slug> [--force] [--no-outline]` | Opt-in CPU-only prep step for `PhotoHeads: on` videos: segments each verified real-person photo in `refs/` to a tightly cropped transparent RGBA PNG of the face + hair silhouette in `heads/<id>.png` (`heads/manifest.json`) using local ONNX `Xenova/face-parsing` + `sharp`. Pre-photography / `none` entries stay illustrated 2D heads. Reaction photos become `heads/<id>_<variant>.png`; one that can't be cropped, or whose main photo is unusable, is skipped without failing |
| `npm run check-scenes -- videos/<channel>/<slug>/script.json [--sheet] [--frames 0.15,0.85] [--out <dir>]` | Audits every scene. `--sheet` also makes the review contact sheet (`render/review/sheet.png`; for a one-take, a still at every camera stop, two for every failure and one for every person at work); `--frames` picks which moments to still, `--out` where to save them |
| `npm run model-preview -- <video folder \| ready-made name> [--model <name>] [--out <dir>]` | Contact sheet of a model before it has any scenes: four sides, part names, cut open, taken apart; lists what validation would reject |
| `npm run model-catalogue` | For code changes: rewrites `docs/MODEL_CATALOG.md` after adding a part, connection or ready-made model |
| `npm run setup-render` | One-time render setup: whisper.cpp, its model, Remotion's browser, sound effects |
| `npm run video -- videos/<channel>/<slug>/script.json` | Renders the MP4, thumbnail and upload text |
| `npm run video -- --preview …` | Opens the video in Remotion Studio to scrub through instead of rendering |
| `npm run video -- --draft …` | Renders a quick 720p `<slug>-draft.mp4` |
| `npm run video -- --force …` | Re-does the voice and timings instead of reusing the cache |
| `npm run video -- --spend-credits …` | Allows an ElevenLabs voice to voice the changed scenes (see exit 4) |
| `npm run video -- --thumbnail-only …` | Renders only `thumbnail.png` |
| `npm run qa -- videos/<channel>/<slug>` | The QA gate; writes `qa_report.md` |
| `npm run add-asset -- "<path>" --category <cat> --license <spdx> --source <url> [--era <era>] [--attribution "<credit>"]` | Imports an asset and logs it in `assets/LICENSES.csv`. Categories: `characters`, `hands`, `props`, `models`, `backgrounds`, `fx`, `icons`, `sfx`, `music` |
| `npm run fetch-models -- <video folder>` or `-- --query "<search>" [--id <name>]` | Downloads free 3D models into `assets/models/` and logs their licenses (see [Assets and licenses](#assets-and-licenses)) |
| `npm run build-people` | Rebuilds the human model behind 3D characters, `assets/models/people/people.bin`, from fixed CC0 files. It is already in the repo, so you only need this after changing `config/people-model.json` (see [`docs/ASSET_PIPELINE.md`](docs/ASSET_PIPELINE.md)) |
| `npm run item-table` | Rewrites the table of clothes and held items in [`docs/SCRIPT_SYNTAX.md`](docs/SCRIPT_SYNTAX.md). Run it after changing `remotion/lib/people/wardrobe/items.ts` |
| `npm run fetch-map-data` | Downloads & simplifies offline Natural Earth 10m Admin-1 boundaries into `assets/maps/admin1-10m.json` for `geoMap.regions`, and lakes into `assets/maps/lakes-10m.json` for `geoMap.showLakes` |
| `npm run bench:infographics` | For code changes: times each infographic template against `config/infographic-bench-baseline.json` and fails above 1.5×. The baseline belongs to one machine, so measure your own first with `-- --write-baseline` |
| `npm run format-script -- <script.json>` | Rewrites `script.json` in a compact layout, about half the size, so the AI roles use fewer tokens reading it. The content doesn't change |
| `npm run validate-rig [config/rig.json]` | Checks the 2D character rig, expressions and poses |
| `npm run validate-channel [-- <id>]` | Checks every channel's files (or one) and the default in `channels/index.json` |
| `npm run channel-usage -- <id>` | Lists the videos and license rows that use a channel. Exit 0: safe to remove, 2: it is the default |
| `npm run sync-agents` | Regenerates the Antigravity (`.agents/`) and Codex (`.codex/`) copies of `.claude/agents/` and `.claude/commands/` |
| `npm run -s openspec -- <command>` | Runs OpenSpec, e.g. `list`, `list --specs`, `validate --all` (see [Planning code changes](#planning-code-changes-openspec)) |
| `npm test` / `npm run typecheck` | Unit tests and type checks. `KOKORO_E2E=1 npm test` also runs the real voice; `RENDER_E2E=1 npm test` also renders for real. |

A video's commands use the channel recorded in that video: `script.json`, then `brief.md`, then its `videos/<channel>/` folder, then the default in `channels/index.json`.

### Slash commands (Claude Code)

| Command | What it does |
|---|---|
| `/make-video "<topic>" [--fiction]` | Research (or original `story.md` in `--fiction` mode) → angle pick → script → audit → your approval → title pick → validated `script.json` (asks channel, voice, story mode, aspect ratio, duration, structure, style, names, sources and overlays; offers 3 title + thumbnail options) |
| `/make-video --resume <slug>` | Continues an interrupted video from its files (finds it under `videos/*/<slug>/`) |
| `/visual-audit videos/<channel>/<slug>` | Fact-checks wardrobe, props, sets, locations, flags and era on a video (new or already made) |
| `/render videos/<channel>/<slug>/script.json` | Validate, render, then run QA |
| `/qa videos/<channel>/<slug>` | QA an existing render and review it like a viewer |
| `/add-asset <path>` | Asks for license details, imports the asset and logs it |
| `/new-channel [<id>]` | Creates `channels/<id>/` with its own identity, voice (Kokoro, Edge TTS or ElevenLabs), style bible, logo and outro |
| `/remove-channel <id>` | Checks what uses the channel, asks you to confirm, deletes it, and keeps its videos |

`measure-hook` exit codes are what the scriptwriter uses to decide what to do:

| Exit | Meaning | Agent action |
|---|---|---|
| 0 | in range | continue |
| 1 | hook or narration too long or too short | rewrite and measure again (max 3 tries) |
| 2 | Kokoro or ffprobe unavailable | stop and report; don't rewrite |
| 3 | bad config or input (e.g. invalid `channel.json`, malformed `script.md`) | fix the file or stop; don't rewrite the hook |

### What `validate` checks

- The hook follows `docs/HOOK_FORMULA.md` (≤ 12 words, no banned weak openers), measured within the channel's hook seconds range (1.0–3.0 s default).
- The narration word count and measured seconds fit the target duration limits.
- In **documentary mode** (default): every body scene has a source, and every source appears in `research.md`. URL differences such as `http`/`https`, a trailing `/` or a `#fragment` are ignored. (Skipped in `Mode: fiction`.)
- The Checks numbers match the current text. If anyone edits the narration after measuring, validation says "stale".
- The scene narration matches the approved `script.md` word for word.
- Templates and poses exist in config, and each scene's `templateProps` has what its template needs (for example 2–4 `bullets`).
- `scene3d` era, time-of-day, and physical staging checks: bans anachronistic props/attire/backdrops/surfaces (e.g. `asphalt` or `skyline` in pre-1900 eras), enforces corpse/carrier/seated physics and character spacing, and validates all modular `setPieces`, `appearance`, and `vfx` fields.
- Battle scenes show both armies, with projectiles or close fighting, layered effects and no one standing idle (see [Battles](docs/SCRIPT_SYNTAX.md#battles-scene3dbattlefield)).
- Clothing fits the place and period (`docs/HISTORICAL_ATTIRE_GUIDE.md`).
- With 3D characters, `warn characters:` lines name people who are too plain, two who look alike, and someone whose look changes without a reason (see [Clothes and held items](docs/SCRIPT_SYNTAX.md)). They don't fail validation.
- The camera and light vary: three outdoor scenes in a row with only flat, straight-on cameras fail, and so does a cinematic video with six or more 3D body scenes in one lighting mood.
- The title is at most 70 characters (100 on 16:9), there are 3–5 hashtags including `hashtagsAlways`, the thumbnail text is at most 10 words (with a warning above 60 characters) and doesn't repeat the title, and in documentary mode the description has a `Sources:` list.
- The channel is consistent: `script.json` `"channel"` matches `brief.md` `Channel:`, the video sits in that channel's `videos/<channel>/` folder, and the channel exists.
- On Tagalog channels, `warn tagalog:` lines flag grammar slips (see [Tagalog channels](#tagalog-channels)). They don't fail validation.

## Planning code changes (OpenSpec)

[OpenSpec](https://github.com/Fission-AI/OpenSpec) keeps a written plan for larger changes to the code. You don't need it for small fixes, or for making videos. Nothing runs automatically.

| Step | Claude Code / Antigravity | Codex |
|---|---|---|
| 1. Write the plan (no code changes) | `/openspec-propose "<idea>"` | `$openspec-propose "<idea>"` |
| 2. Build it, once you approve the plan | `/openspec-apply-change` | `$openspec-apply-change` |
| 3. Finish and update the specs | `/openspec-archive-change` | `$openspec-archive-change` |

Specs of how the code behaves now are in `openspec/specs/`, plans in progress in `openspec/changes/`, and settings in `openspec/config.yaml`. It's installed with `npm install`; run the CLI with `npm run -s openspec -- <command>`. After upgrading it, refresh its skills with `npm run -s openspec -- update`.

## Project layout

```
AGENTS.md, CLAUDE.md                 rules for every AI coding tool
.claude/agents/*.md                  the crew's role instructions (hand-edited source)
.claude/commands/*.md                Claude Code slash commands (hand-edited source)
.agents/skills/*/SKILL.md            make-video (the coordinator), every other command, and the openspec-* skills
.agents/agents/                      Antigravity copies of the roles (generated by sync-agents)
.agents/workflows/                   Antigravity workflows, one per command
.claude/skills/                      Claude Code links to the openspec-* skills
.codex/agents/*.toml                 Codex copies of the roles (generated by sync-agents)
channels/<id>/                       one folder per channel: channel.json, style_bible.yaml, pronunciation.yaml, logo.png
channels/index.json                  the default channel
config/                              shared engine: rig, poses, expressions, templates
src/                                 CLIs (src/cli/), script checks, TTS, render steps (src/render/), QA (src/qa/)
remotion/                            the video: 3D worlds and characters (three/), maps, templates, captions, FX, thumbnail
assets/                              LICENSES.csv, models/, images/, maps/, music/, sfx/
openspec/                            specs and plans for code changes
tests/                               vitest suite + fixtures
videos/<channel>/<slug>/             one folder per video, filed by channel (not committed by default)
docs/                                ARCHITECTURE.md (how the code fits together), style, script syntax, hook formula, angle and thumbnail guides, character bible, historical attire guide, asset pipeline, TAGALOG_GUIDE.md; designs and plans in docs/superpowers/
```

## Tips

- **Hooks:** follow `docs/HOOK_FORMULA.md` (the default is formula 16, "The Strange Act"). Keep them to about 6–7 words: with Kokoro's `af_heart`, "Why did London burn?" is 1.9 s, while "Why did London's great fire spread so fast?" is 3.25 s and too long.
- **Originality matters for monetization.** The researcher picks one specific angle per video, and the scriptwriter reads your last 3 scripts so openings don't repeat.
- **Batch:** make several `script.json` files in one sitting, then render later.
- **Preview first:** `--preview` is the quickest way to check a video before rendering it.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Kokoro unavailable: …` (exit 2) | First run needs internet to download the model into `.cache/`. Check FFmpeg is installed (`ffprobe -version`). |
| `channels/<id>/channel.json is invalid: …` (exit 3) | Fix the field named in the message. |
| `Checks are stale` | The narration changed after measuring. Run `npm run measure-hook -- --full …` and copy its 4 lines into `## Checks`. |
| `source … is not in research.md` | The script cites a URL the researcher didn't record. Add it to research (with the page opened) or remove it from the beat. |
| `scene narration differs from approved script.md` | Someone changed the approved text. The run returns to approval. |
| `QA FAILED` | Read `qa_report.md`; each FAIL names the check and the problem. Fix and re-render. |
| A run was interrupted | Resume with `--resume <slug>`. The stage is detected from the files present. |
| `whisper.cpp setup failed` (exit 2) | Install Xcode command line tools (`xcode-select --install`), delete `.cache/whisper/` and run `npm run setup-render` again. |
| `timings for s4 are approximate` | whisper heard that scene differently from the script. The video still renders; captions in that scene may be slightly off. |
| `ELEVENLABS_API_KEY is not set` (exit 2) | Put `ELEVENLABS_API_KEY=...` in `.env` (never in `channel.json`) or export it in your shell before running `measure-hook` or `video`, or switch `voice.engine` back to `"kokoro"`. With no `--channel`, `measure-hook` uses the default channel, `kahit-ano-tl`, which is an ElevenLabs one; add `--channel wizzy-en` for the local voice. |
| `channel "x" not found` (exit 3) | The video names a channel that doesn't exist (maybe removed). Move the folder to `videos/<other>/`, and set `Channel:` in `brief.md` and `"channel"` (and `"voice"`) in `script.json`. |
| `video folder is under videos/a/ but its channel is b` | Move the folder to `videos/b/`, or change its `Channel:`. |
| `npm run video` exits 4 | The ElevenLabs voice would spend credits. Check the listed scenes and re-run with `--spend-credits`. |
| `pose 'x' isn't supported` (exit 3) | `narrator.poses` in `channel.json` or a scene's `pose` names a pose that can't be drawn. The message lists the drawable ones. |

## Licenses

Kokoro (Apache 2.0), whisper.cpp (MIT), FFmpeg (LGPL/GPL), Rhubarb Lip Sync (MIT), Oswald, Poppins, Montserrat and Nunito fonts (SIL OFL), React, Three.js, zod and vitest (MIT). **Remotion** has its own license: free for individuals and companies of up to 3 people (which covers a solo channel); bigger companies need a company license. Every other asset you add is tracked in `assets/LICENSES.csv`.
