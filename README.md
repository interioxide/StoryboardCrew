# Edutainment Orchestrator

An AI agent team that turns a topic into a ready-to-render script for a **faceless animated explainer channel**: 30–60 second vertical shorts about facts and history, narrated by a cartoon mascot.

You give it a topic. Four agents research it, write a hook and narration in your mascot's voice, plan the scenes and write the upload text. It stops once so you can approve the script. You end up with `videos/<slug>/script.json`. Then `npm run video` turns it into a finished Short: an MP4 with voice, word-by-word captions, an animated mascot, sound effects and music, plus a thumbnail and the upload text.

Everything is free and runs locally: Kokoro TTS on CPU, FFmpeg, Node. The agents run in the AI coding tool you already use: Claude Code, Codex, Antigravity or others.

> **Status:** Both parts work: the agent team (topic → approved `script.json`) and the render pipeline (`npm run video`: Kokoro voice, whisper.cpp word timings, Remotion animation, FFmpeg finishing).

## How it works

```
you: make a video about "the Great Fire of London"
 │
 ├─ researcher      finds one original angle + 5–10 facts, each with a source URL it opened
 ├─ scriptwriter    writes a 1–3 s question hook + narration in the mascot's voice,
 │                  measures it with Kokoro, fixes it until it validates
 │
 ├─ ⏸  YOU APPROVE THE SCRIPT  (or ask for changes; it revises and asks again)
 │
 ├─ scene-director  splits it into 5–10 s scenes: template, mascot pose, on-screen text
 ├─ publisher       title, description with sources, hashtags, thumbnail text
 └─ validate        checks everything, routes problems back to the right agent
 │
 ▼
videos/the-great-fire-of-london/script.json
 │
 ▼  npm run video -- videos/the-great-fire-of-london/script.json
videos/the-great-fire-of-london/the-great-fire-of-london.mp4 + thumbnail.png + upload.txt
```

Every stage writes a file in `videos/<slug>/`, so you can read or edit any stage, and an interrupted run can be resumed.

| File | Written by | What's in it |
|---|---|---|
| `brief.md` | `npm run new-video` | topic and date |
| `research.md` | researcher | angle, facts with URLs, conflicts, hook ideas |
| `script.md` | scriptwriter | hook, beats with sources, optional outro, measured Checks, `Status: draft/approved` |
| `script.json` | scene-director + publisher | scenes and upload metadata, the input to the render pipeline |

## Requirements

- Node.js 20+ (built on 24)
- FFmpeg, which includes `ffprobe` (`brew install ffmpeg` on macOS)
- About 100 MB of disk for the Kokoro voice model. It downloads automatically on first use into `.cache/`.
- For rendering: Xcode command line tools (`xcode-select --install`) to build whisper.cpp, and about 400 MB of disk for whisper.cpp, its model and Remotion's headless browser
- An AI coding tool with **file access, shell access and web search** (see [Using it with your AI tool](#using-it-with-your-ai-tool))

## Setup

```bash
npm install
npm test                                    # unit tests, no network needed
npm run measure-hook -- "Why did London burn?"   # first run downloads the voice model, then prints e.g. 1.90
npm run setup-render                        # one time: whisper.cpp + model + Remotion browser + sound effects
```

If `npm install` fails with `EACCES` in `~/.npm`, your npm cache has wrong permissions. Fix it with `sudo chown -R $(whoami) ~/.npm`, or install with a temporary cache: `npm install --cache /tmp/npm-cache`.

## Configure your channel

Your channel and mascot live in **one file**: `config/channel.json`. It ships with placeholders (`Curious Bits` and `Pip`), so replace them before your first real video. No agent has a name or personality written into its instructions, so editing this file rebrands every future video.

```jsonc
{
  "channel": {
    "name": "Curious Bits",                   // used in descriptions and tone
    "tagline": "Small facts, big stories",
    "audience": "curious teens and adults, 13+",  // sets the research and writing level
    "outroLine": "Follow for one more fact tomorrow.", // spoken on the outro scene and ends the description
    "hashtagsAlways": ["#shorts", "#history"] // added to every video
  },
  "mascot": {
    "name": "Pip",
    "personality": "an excitable know-it-all kid who loves surprising adults",
    "speakingStyle": "short punchy sentences, playful, never sarcastic",
    "narration": "in-character",              // or "narrator": neutral voice-over, mascot only acts
    "catchphrases": ["Wait, it gets better."],// at most one per video, optional
    "avoid": ["slang that dates fast", "talking down to the viewer"],
    "poses": ["idle", "talking", "pointing", "surprised"]
  },
  "voice": { "engine": "kokoro", "id": "af_heart", "speed": 1.0 },
  "limits": {
    "hookSeconds": [1.0, 3.0],
    "narrationMaxSeconds": 58,                // 2 s under the 60 s Shorts limit
    "words": [75, 150]
  }
}
```

A typo fails loudly with the field path, e.g. `mascot.narration: Invalid option: expected one of "in-character"|"narrator"`.

Scene templates the scene-director may use are listed in `config/templates.json`: `title-card`, `character-bullets`, `comparison-split`, `stat-pop`, `call-to-action`, `timeline`, `map-pin`, `did-you-know`, `then-vs-now`.

## Using it with your AI tool

The workflow is written once and shared by every tool:

- **`.agents/skills/make-video/SKILL.md`** is the coordinator: the steps, the approval stop, resuming and error routing.
- **`.claude/agents/*.md`** are the four role instructions. They're plain Markdown; the folder name is just where Claude Code needs them.
- **`AGENTS.md`** gives any tool the project rules and points at both.

Tools that can start subagents run each role as a subagent. Tools that can't play each role themselves, one after another, reading the role file fresh each time. The output is the same either way.

### Claude Code

```
/make-video "the Great Fire of London"
/make-video --resume the-great-fire-of-london
```

The four roles are real Claude Code subagents (`.claude/agents/`), and `/make-video` is `.claude/commands/make-video.md`. Restart Claude Code after cloning so it picks them up.

### Codex

Codex reads `AGENTS.md` and loads project skills from `.agents/skills/`. Open the repo and ask:

```
Use the make-video skill to make a video about the Great Fire of London.
Use the make-video skill to resume the-great-fire-of-london.
```

The researcher needs **web search**, so make sure it's enabled in your Codex settings. Codex asks before running shell commands unless you allow them; the agents only need the three npm commands listed below.

### Antigravity

Antigravity reads `AGENTS.md`, loads skills from `.agents/skills/`, and has a workflow at `.agents/workflows/make-video.md`:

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

## Approving the script

The run stops once and shows you the hook, each beat with its sources, the outro, and the measured numbers. Reply:

- **`approve`**: the narration is frozen and the run goes straight through to `script.json`.
- **anything else**, e.g. "make the hook punchier" or "cut the part about the Lord Mayor": the scriptwriter revises, re-measures and asks again.

If the hook is still over 3 seconds after the scriptwriter's tries, approval is blocked until you suggest a shorter one.

## Rendering the video

```
npm run video -- videos/<slug>/script.json            # render
npm run video -- --preview videos/<slug>/script.json  # open it in Remotion Studio to scrub through first
npm run video -- --force videos/<slug>/script.json    # redo the voice and timings too
```

It runs six steps and prints each one:

1. **check**: runs the same checks as `npm run validate`, so a script that doesn't validate never renders.
2. **voice**: Kokoro reads each scene with your channel's voice, and the silence at the start and end of each clip is trimmed.
3. **timings**: whisper.cpp times every spoken word, and the script's own words are matched to them, so captions show your text, not whisper's spelling.
4. **plan**: works out every scene's length, captions, sound effects and music. 60 s is a hard limit: if the video would run over, the pauses between scenes get shorter. It only refuses if the narration alone is over 60 s.
5. **render**: Remotion draws the scenes in the bright, bouncy style and renders the MP4 and the thumbnail.
6. **finish**: FFmpeg levels the loudness to −14 LUFS and the output is checked (≤ 60 s, 1080×1920, one audio track).

You get, in `videos/<slug>/`:

| File | What it is |
|---|---|
| `<slug>.mp4` | the Short: 1080×1920, 30 fps, voice, captions, animated mascot, sound effects, music |
| `thumbnail.png` | 1080×1920 image: the mascot plus the publisher's thumbnail text |
| `upload.txt` | title, description with sources and hashtags, ready to paste |
| `render/` | working files and caches (not committed). Change only style, music or templates and the next render skips the voice and timing steps. |

A 55 s Short renders in about a minute on an M1. After `npm run setup-render`, nothing needs the internet.

### The follow outro

Every script ends with a short spoken outro (`channel.outroLine`) on its own scene: the line as a headline and a big **FOLLOW** button. In 3D videos that scene is rendered in Blender too, back in the hook's setting with the hero waving, so the ending matches the rest of the video. `channel.outroLine` also ends the description. (If a script has no outro, a small **+ Follow** badge with the channel name shows over the last 1.5 s instead.)

### 3D (Blender) scenes are checked before they render

In 3D mode every scene is a Blender script (`videos/<slug>/scenes/<id>.py`) built with `assets/blender/studio.py`. Before any frame renders, `studio.audit()` checks the scene and stops with `AUDIT FAILED <scene>: …` if a character floats or sinks, stands inside a solid object, a prop hangs in mid-air, a subject leaves the frame, a head sits under the headline or captions, or the script doesn't say what it shows (`studio.story(...)`). Too many props unrelated to the line print warnings.

```bash
npm run check-scenes -- videos/<slug>/script.json          # audit every scene (no render)
npm run check-scenes -- videos/<slug>/script.json --sheet  # + render/review/sheet.png: 3 frames per scene
```

`/make-video` runs both: failing scenes go back to the blender-artist, and a scene-reviewer agent checks the sheet for scenes that don't show their line or contain unrelated objects. A video can't mix Blender and non-Blender scenes.

### Music and sound effects

- **Music:** put tracks you're allowed to monetize (e.g. from the YouTube Audio Library) in `assets/music/`. Each video picks one and remembers it in `render/music.txt`. With no tracks, videos have voice and sound effects only.
- **Sound effects:** a pop, a whoosh and a blip are generated with FFmpeg, so there's nothing to license. To use your own, put `pop.wav`, `whoosh.wav` or `blip.wav` in `assets/sfx/`.

### Look and colors

Add a `"style"` section to `config/channel.json`. Every field is optional, and these are the defaults:

```jsonc
"style": {
  "palette": ["#FFD84D", "#7FD1FF", "#FF9EC7", "#9EE493", "#FFB86B", "#C7A6FF"], // scene backgrounds, in order
  "mascotColor": "#FF6B4A",
  "textColor": "#FFFFFF",
  "textOutline": "#1D1D1F",
  "musicVolume": 0.12,   // 0 turns music off
  "sfxVolume": 0.5       // 0 turns sound effects off
}
```

The mascot is drawn in code (`remotion/mascot/Mascot.tsx`) in the four poses `idle`, `talking`, `pointing` and `surprised`. Its mouth is lip-synced to the voice: it opens on each syllable (wider on louder ones) and closes in pauses, measured from the scene's audio during the render. To use your own art, replace that one component. The scene templates live in `remotion/templates/`, one file each.

`npm run video` exit codes:

| Exit | Meaning |
|---|---|
| 0 | rendered |
| 1 | the render or the output check failed (including narration over 60 s) |
| 2 | a tool is unavailable: Kokoro, FFmpeg, whisper.cpp or Remotion's browser. Run `npm run setup-render`. |
| 3 | bad input: `script.json` doesn't validate, bad config, a pose the mascot can't draw, or a missing file |

## Commands

The agents run these; you can too.

| Command | What it does |
|---|---|
| `npm run new-video -- "<topic>"` | Creates `videos/<slug>/brief.md` and prints the slug (`-2`, `-3`… if taken) |
| `npm run measure-hook -- "<hook text>"` | Speaks the text with your Kokoro voice and prints its length in seconds |
| `npm run measure-hook -- --full videos/<slug>/script.md` | Measures the whole narration and prints `hookSeconds`, `narrationSeconds`, `words`, `narrationHash` for the script's Checks section |
| `npm run validate -- videos/<slug>/script.md` | Pre-approval checks on the script |
| `npm run validate -- videos/<slug>/script.json` | Full checks on the final file against the approved script |
| `npm run setup-render` | One-time render setup: whisper.cpp, its model, Remotion's browser, sound effects |
| `npm run video -- videos/<slug>/script.json` | Renders the MP4, thumbnail and upload text (`--preview`, `--force`) |
| `npm test` | Unit tests. `KOKORO_E2E=1 npm test` also runs the real voice; `RENDER_E2E=1 npm test` also renders for real. |

`measure-hook` exit codes are what the scriptwriter uses to decide what to do:

| Exit | Meaning | Agent action |
|---|---|---|
| 0 | in range | continue |
| 1 | hook or narration too long or too short | rewrite and measure again (max 3 tries) |
| 2 | Kokoro or ffprobe unavailable | stop and report; don't rewrite |
| 3 | bad config or input (e.g. invalid `channel.json`, malformed `script.md`) | fix the file or stop; don't rewrite the hook |

### What `validate` checks

- The hook is a question, measured 1.0–3.0 s.
- The narration is 75–150 words and at most 58 s.
- Every body scene has a source, and every source appears in `research.md`. URL differences such as `http`/`https`, a trailing `/` or a `#fragment` are ignored.
- The Checks numbers match the current text. If anyone edits the narration after measuring, validation says "stale".
- The scene narration matches the approved `script.md` word for word.
- Templates and poses exist in config, and each scene's `templateProps` has what its template needs (for example 2–4 `bullets`).
- The title is at most 70 characters, there are 3–5 hashtags including `hashtagsAlways`, the thumbnail text is at most 4 words, and the description has a `Sources:` list.

## Project layout

```
AGENTS.md                         rules for every AI coding tool
.agents/skills/make-video/SKILL.md   the coordinator (shared by all tools)
.agents/workflows/make-video.md      Antigravity /make-video
.claude/agents/*.md               the four roles (shared by all tools)
.claude/commands/make-video.md    Claude Code /make-video
config/channel.json               your channel + mascot + voice + limits
config/templates.json             allowed scene templates
src/                              CLIs (new-video, measure-hook, validate, video, setup-render) and the render steps (src/render/)
remotion/                         the video: scenes, templates, mascot, captions, thumbnail
assets/music/, assets/sfx/        your music and optional sound-effect overrides
tests/                            vitest suite + fixtures
videos/<slug>/                    one folder per video (not committed by default)
docs/superpowers/                 design and implementation plan
```

## Tips

- **Hooks:** the `af_heart` voice is slowish, so aim for about 6–7 words. "Why did London burn?" is 1.9 s, while "Why did London's great fire spread so fast?" is 3.25 s and too long.
- **Originality matters for monetization.** The researcher picks one specific angle per video, and the scriptwriter reads your last 3 scripts so openings don't repeat.
- **Batch:** make several `script.json` files in one sitting, then render later.
- **Preview first:** `--preview` is the quickest way to check a video before rendering it.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Kokoro unavailable: …` (exit 2) | First run needs internet to download the model into `.cache/`. Check FFmpeg is installed (`ffprobe -version`). |
| `config/channel.json is invalid: …` (exit 3) | Fix the field named in the message. |
| `Checks are stale` | The narration changed after measuring. Run `npm run measure-hook -- --full …` and copy its 4 lines into `## Checks`. |
| `source … is not in research.md` | The script cites a URL the researcher didn't record. Add it to research (with the page opened) or remove it from the beat. |
| `scene narration differs from approved script.md` | Someone changed the approved text. The run returns to approval. |
| A run was interrupted | Resume with `--resume <slug>`. The stage is detected from the files present. |
| `whisper.cpp setup failed` (exit 2) | Install Xcode command line tools (`xcode-select --install`), delete `.cache/whisper/` and run `npm run setup-render` again. |
| `timings for s4 are approximate` | whisper heard that scene differently from the script. The video still renders; captions in that scene may be slightly off. |
| `pose 'x' isn't drawn by the mascot` (exit 3) | `mascot.poses` in `channel.json` lists a pose the code mascot doesn't have. Use idle, talking, pointing or surprised. |

## Licenses

Kokoro (Apache 2.0), whisper.cpp (MIT), FFmpeg (LGPL/GPL), Nunito font (SIL OFL), React, zod and vitest (MIT). **Remotion** has its own license: free for individuals and companies of up to 3 people (which covers a solo channel); bigger companies need a company license. Check the license of any music or sound effects you add.
