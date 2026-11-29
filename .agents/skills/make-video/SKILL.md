---
name: make-video
description: Make one explainer short for this channel. Coordinates the researcher, scriptwriter, scene-director, illustrator and publisher roles, stops once for the owner to approve the script, and ends with a validated videos/<channel>/<slug>/script.json for `npm run video`. Use when the owner asks to make a video about a topic, or to resume one with --resume <slug>.
---

# make-video

You are the **coordinator** for making one video. The input is either a topic (`"<topic>"`) or `--resume <slug>`.

You run the five roles in order, run the approval step with the owner, and run validation. **You never write script content yourself**: no research, narration, scenes, illustrations or metadata. All hand-offs are files in `videos/<channel>/<slug>/`. **Videos live per channel:** `<channel>` is the video's channel id (the same id as `channels/<id>/`), so a wizzy-en video is `videos/wizzy-en/<slug>/`.

## How to run a role

Each role's full instructions live in one file. Those files are the single source of truth for every tool:

| Role | Studio Skill Set | Instructions | Writes |
|---|---|---|---|
| researcher | Documentary Researcher | `.claude/agents/researcher.md` | `research.md` |
| scriptwriter | Short-Form Scriptwriter | `.claude/agents/scriptwriter.md` | `script.md` |
| art-director | Art Director + Character Designer (2D mode) | `.claude/agents/art-director.md` | `style-bible.md` |
| scene-director | Storyboard Artist + Motion Choreography Director | `.claude/agents/scene-director.md` | `script.json` (hook + scenes + choreographed visual briefs + characters) |
| illustrator | Vector Illustrator + 2D Layer Rigger (2D mode) | `.claude/agents/illustrator.md` | `assets/<sceneId>.svg` |
| blender-artist | 3D PBR Artist & Animator (3D mode) | `.claude/agents/blender-artist.md` | `scenes/<sceneId>.py` + `blender` fields in `script.json` |
| scene-reviewer | Art Direction & Visual QA Supervisor | `.claude/agents/scene-reviewer.md` | `render/review/review.md` |
| publisher | Growth Strategist & Thumbnail/SEO Specialist | `.claude/agents/publisher.md` | `script.json` (`metadata`) |

*(2D Animator, Motion Graphics Designer, and Video Editor are deterministic code in `remotion/` and `src/render/` — executed by `npm run video` with zero AI at render time.)*

- **If your tool can start subagents** (Claude Code's Agent tool, Codex or Antigravity subagents): start one per role, give it the file's instructions (everything after the `---` header) plus the message below, and wait for its reply. In Claude Code, the subagent type is the role name.
- **If it can't:** play the role yourself. Read the role file fresh, follow it exactly, write only the files it owns, give its short reply, then return to being the coordinator. Don't carry one role's working notes into the next: the files are the hand-off.
- The `tools:` line in each file lists what the role needs: web search and page fetching for the researcher, shell access only for the scriptwriter's three npm commands, and file read/write for all of them.

## 0. Start or resume
- If the arguments start with `--resume`, the next word is the slug (or `<channel>/<slug>`). Find its folder with Glob `videos/*/<slug>/` (the folder above it is the channel); if the slug exists under more than one channel, ask which one with `AskUserQuestion`. Find the stage from the files in `videos/<channel>/<slug>/`:
  - only `brief.md` → step 1 (researcher)
  - `research.md` with a `## Reference images` section but no `refs/` folder → run `fetch-refs` (end of step 1), then step 2
  - `research.md` but no `script.md` → step 2 (scriptwriter)
  - `script.md` with `Status: draft` → step 3 (approval)
  - `script.md` with `Status: approved`, `Mode: 2d`, and no `style-bible.md` → step 4a (art-director)
  - `script.md` with `Status: approved` and no `script.json` (with `style-bible.md` present in 2D mode, or directly in 3D mode) → step 4b (scene-director)
  - `script.json` has `illustration` entries with missing `assets/*.svg` files → step 5 (illustrator)
  - `script.json` without `metadata` → step 6 (publisher)
  - `script.json` with `metadata` and a `titles.md` without a `Chosen:` line → step 6b (ask for the title)
  - `script.json` with `metadata` → step 7 (validate)
- Otherwise the arguments are the topic (optionally including `--channel <id>`, `--voice <engine>:<id>`, `--mode 2d`, `--mode 2.5d`, or `--mode 3d`, `--format 9:16` or `--format 16:9`, `--duration <seconds>`, and `--host` to enable the optional cartoon host character).
  - **Always ask which channel first:** unless `--channel <id>` was passed or only one folder exists under `channels/`, ask with `AskUserQuestion` / `ask_question`: **"Which channel is this video for?"** One option per folder in `channels/` (each holds a `channel.json`), labelled `<channel.name> — <English|Tagalog> (<id>)` from that file's `channel.name` and `channel.language`; the default from `channels/index.json` goes first, marked `(Default)`. Asked on every new video.
  - **Then ask for the voice:** unless `--voice <engine>:<id>` was passed, ask **"Which voice should narrate this video?"** with the same interactive prompt. First option: `(Recommended) <voice.id> — channel default (<engine>)` from the chosen channel's `channel.json` `voice`; then one option per entry in its `voiceOptions` (if any); "Other" takes a free-text `<engine>:<id>[@<speed>]` (engine `kokoro` | `edge-tts` | `elevenlabs`). Warn if the pick doesn't fit the channel's language (Kokoro is English only) and that `elevenlabs` is paid and needs `ELEVENLABS_API_KEY` in `.env`. If the owner keeps the default, don't pass `--voice`.
  - **Always ask for the visual mode (2D, 2.5D, or 3D) and aspect ratio before proceeding:** Never assume `2d` or `9:16` silently. Unless `--mode` / `--format` were explicitly passed in the command arguments, always use the interactive multiple-choice question tool (`ask_question` / `AskUserQuestion` when available; fall back to a one-line text question only if the host tool has no interactive prompt) to ask:
    - Visual mode: `(Recommended) 2D — Full-bleed animated vector SVGs` vs `2.5D — Paper-Diorama (2D sticker characters in lit 3D Blender sets)` vs `3D — Headless Blender PBR`. 2D is the default: list it first.
    - Aspect ratio: `(Recommended) 9:16 — vertical Short` vs `16:9 — landscape (YouTube long-form)` (skipped on `--resume` or when `--format` was passed).
    - Target duration:
      - For `9:16`: `(Recommended) 60s — Standard Short` vs `30s — Quick Short` vs `90s — Extended Short` vs `180s — 3-min Deep Dive` *(or custom seconds via Other)*
      - For `16:9`: `(Recommended) 180s — 3-min Explainer` vs `60s — 1-min Video` vs `90s — 90-sec Video` vs `300s — 5-min Deep Dive` *(or custom seconds via Other; `targetDurationSeconds` is required for 16:9)*
    - Cartoon host: `(Recommended) No — cinematic full-bleed visuals only` vs `Yes — include cartoon puppet host`
    Wait for their selection before proceeding.
  - Once you have the mode (`2d`, `2.5d`, or `3d`), aspect ratio (`9:16` or `16:9`), and duration, run `npm run -s new-video -- --channel <id> [--voice <engine>:<id>[@<speed>]] --mode <2d|3d> [--format 16:9] [--duration <seconds>] "<topic>"` (or `--mode 2.5d`; pass `--format 16:9` when landscape was chosen; omit `--duration` only for 9:16 default 60s). It prints the slug and creates `videos/<channel>/<slug>/brief.md` with `Mode: <2d|2.5d|3d>`, `Channel: <id>`, `Voice: <engine>:<id>` (only when not the default), `Format: 16:9` (only when 16:9), and optional `Duration: <seconds>s` (append `Host: yes` to `brief.md` only if the owner chose to include the cartoon host). If it fails, show the error and stop.
- **The channel and format follow the video:** `--resume <slug>` reads `Channel: <id>` and `Format:` (`16:9` or absent = `9:16`) from `brief.md` and never asks again. Every subagent prompt below that names `channels/<id>/` means this video's channel folder: pass the real id (e.g. `channels/wizzy-tl/channel.json`). Validate, measure-hook, render and QA read the channel, format, and voice (`Voice:` in `brief.md`, else the channel default) from the video themselves.
- At any point, if an npm command or subagent reports `channels/<id>/channel.json is invalid` (or `config/templates.json`), show that message to the owner and stop: the owner fixes the config, then resumes.

Tell the owner the slug and visual mode (`2D` or `3D`) in one line.

## 1. Research
Run the **researcher** role (`.claude/agents/researcher.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Research videos/<channel>/<slug>/brief.md and write videos/<channel>/<slug>/research.md." Report its one-line angle to the owner.

Then run `npm run -s fetch-refs -- videos/<channel>/<slug>`. It downloads the reference photo of every real person listed under `## Reference images` in `research.md` into `videos/<channel>/<slug>/refs/`, so the art-director and illustrator draw real people from their photo, never from memory.
- **Exit 0:** go on.
- **Exit 1:** send the failed lines to the **researcher** once ("Replace these reference links in research.md: <lines>") and run `fetch-refs` again.
- **Still failing:** tell the owner which person has no photo, and go on.

## 2. Script
Run the **scriptwriter** role (`.claude/agents/scriptwriter.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Write videos/<channel>/<slug>/script.md from research.md." It runs `npm run measure-hook` and `npm run validate` itself.
- If the role reports that Kokoro/ffprobe is unavailable (measure-hook exit code 2) or a config problem (exit code 3), show the error to the owner and stop. Don't retry.
- If it reports the hook is over the limit after its tries, go to step 3 but say so first: "The hook is over the limit (X s; max 3.0 s). Approval needs a shorter hook — suggest one or tell me what to cut." Don't offer approve until the hook is in range.

## 3. Owner approval (the only stop)
First run `npm run -s validate -- videos/<channel>/<slug>/script.md`. If it doesn't print `OK` (for example after a resume), run the **scriptwriter** role with those error lines and run this check again before showing anything.

Show the owner `script.md` as plain text: the hook, each beat with its sources, the outro (if present), and the Checks numbers. Then use the interactive multiple-choice question tool (`ask_question` / `AskUserQuestion` when available, otherwise ask in text) to confirm approval:
- `(Recommended) Approve script and build scenes`
- `Rewrite hook for stronger curiosity`
- `Tighten pacing or simplify wording`
*(The interactive UI also includes an "Other" option for custom revision notes.)*
- If the owner approves (selects approve or clearly agrees): edit only the status line in `script.md` to `Status: approved`. Go to step 4.
- Anything else is feedback: run the **scriptwriter** role again with "Slug: <slug>. Channel: <id> (channels/<id>/). Revise videos/<channel>/<slug>/script.md. Owner feedback: <their words, verbatim>." Then show the new script and ask again. Repeat as needed.

After approval, the narration is frozen.

## 4. Art Direction & Storyboarding
- **4a. Art Direction & Character Sheets (`2d` mode only):** Run the **art-director** role (`.claude/agents/art-director.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Read videos/<channel>/<slug>/script.md, videos/<channel>/<slug>/research.md, and channels/<id>/channel.json. Lock the visual identity, 60-30-10 palette, and character model sheets in videos/<channel>/<slug>/style-bible.md."
- **4b. Storyboard & Motion Choreography (both `2d` and `3d`):** Run the **scene-director** role (`.claude/agents/scene-director.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). script.md is approved (and style-bible.md is ready in 2D mode). Write videos/<channel>/<slug>/script.json."

## 5. Visuals (2D illustrator or 3D Blender artist)
- **In `2d` mode** (or if any scene has an `illustration` entry):
  1. Run the **illustrator** role (`.claude/agents/illustrator.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Read videos/<channel>/<slug>/style-bible.md and videos/<channel>/<slug>/script.json and write each scene's layered SVG into videos/<channel>/<slug>/assets/." Follow `style-bible.md` verbatim across every scene so palette, stroke weights, and character designs stay 100% locked (even if scenes are illustrated in parallel batches).
  2. Run `npm run -s check-scenes -- videos/<channel>/<slug>/script.json --sheet` (validates every SVG and builds a 2D contact sheet in `render/review/sheet.png`), then run the **scene-reviewer** role (`.claude/agents/scene-reviewer.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Review videos/<channel>/<slug>/render/review/sheet.png against videos/<channel>/<slug>/style-bible.md and videos/<channel>/<slug>/script.json."
  3. If `render/review/review.md` has FIX scenes, send those notes to the **illustrator** once, then re-run `npm run -s check-scenes -- videos/<channel>/<slug>/script.json`.
- **In `2.5d` mode (Paper-Diorama — Lumiveils / Paper-Mario hybrid):**
  1. Run the **illustrator** role (`.claude/agents/illustrator.md`) to write crisp bold-ink chibi-editorial character & prop SVGs into `videos/<channel>/<slug>/assets/stickers/<name>.svg` (the render pipeline automatically adds the die-cut white sticker border and rasterizes them to transparent PNGs).
  2. Run the **blender-artist** role (`.claude/agents/blender-artist.md`) to build stylized lit 3D diorama sets (`studio.make_brick_material`, `studio.make_painterly_material`, `studio.add_sconce_light`, `studio.add_diorama_sign`, `studio.add_ink_outline`) and place the 2D sticker characters/props with `studio.add_paper_character(...)` and `studio.add_paper_prop(...)`. **Characters must physically act out the narration** using `studio.animate_paper_choreography(...)` (sprinting, chasing, retreating into depth, hopping onto props, stepping back in shock — **never flipping 2.5D cards 180° edge-on**) plus `assets/stickers/animations.json` `reactions` — never park characters motionless in one spot. Location/map beats can use `geoMap` directly alongside Blender scenes.
  3. Audit and review with `npm run -s check-scenes -- videos/<channel>/<slug>/script.json --sheet` and the **scene-reviewer** role, just like `3d` mode.
- **In `3d` mode:**
  1. Run the **blender-artist** role (`.claude/agents/blender-artist.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Read videos/<channel>/<slug>/script.json, videos/<channel>/<slug>/research.md, assets/blender/studio.py, and assets/blender/models/catalog.json. Write a shared videos/<channel>/<slug>/scenes/world.py plus every scene's PBR Blender script into videos/<channel>/<slug>/scenes/<sceneId>.py and attach `blender` to each scene in videos/<channel>/<slug>/script.json."
  2. Run `npm run -s check-scenes -- videos/<channel>/<slug>/script.json` (audits every scene in Blender without rendering it).
     - exit 0: go on. exit 1: send the `blender (scene …)` lines to the blender-artist and run it again, max **2** fix rounds; then show the remaining lines to the owner and stop.
     - exit 2: Blender is not installed. Tell the owner (`brew install --cask blender`) and continue to step 6; the render will audit again.
  3. Run `npm run -s check-scenes -- videos/<channel>/<slug>/script.json --sheet` to make the review sheet, then run the **scene-reviewer** role (`.claude/agents/scene-reviewer.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Review videos/<channel>/<slug>/render/review/sheet.png."
  4. If `render/review/review.md` has FIX scenes, send those notes to the blender-artist once, then repeat step 2 (one more round of the sheet and review is optional). Then continue.

## 6. Upload text and title
- **6a.** Run the **publisher** role (`.claude/agents/publisher.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Add metadata to videos/<channel>/<slug>/script.json and write 3 title options to videos/<channel>/<slug>/titles.md."
- **6b.** Ask the owner with `AskUserQuestion` / `ask_question`: **"Which title should this video use?"**
  - Show one option per line of `titles.md`, labelled with the title and described as `Thumbnail: <thumbnail text>`.
  - The first option is `(Recommended)` option 1, which is already in `metadata`.
  - "Other" lets the owner type their own title.
- Apply the answer:
  - **Option 1:** nothing to change.
  - **Option 2 or 3:** copy that line's title and thumbnail text exactly into `metadata.title` and `metadata.thumbnailText` in `script.json`. This is copying the publisher's text, not writing your own.
  - **Their own title:** put it in `metadata.title` word for word. Then run the **publisher** role with "Slug: <slug>. Channel: <id> (channels/<id>/). The owner chose their own title: \"<title>\". Keep it word for word; update only metadata.thumbnailText to tease it."
- Then append `Chosen: <1|2|3|own>` as the last line of `titles.md`.

## 7. Validate
Run `npm run -s validate -- videos/<channel>/<slug>/script.json`.
- `OK` → step 8.
- Errors: sort each line into the **first** bucket that matches, in this order:
  - Lines starting `script.md:`, `` `hook is … s; limit` `` lines, `scene narration differs from approved script.md`, `not approved`, or problems with the hook text itself → **don't fix silently.** For a hook-length line, tell the owner the hook is over the limit and needs to be shorter. Show the owner the error, set `script.md` back to `Status: draft`, and return to step 3.
  - Lines starting `illustration` containing `invalid path` → send to the **scene-director** to fix the `illustration.file` path in `script.json`.
  - Other lines starting `illustration` → send those lines to the **illustrator** to fix.
  - Lines starting `blender` → send those lines to the **blender-artist** to fix.
  - Lines about `scene`, `template`, `pose`, `sources`, `hook scene`, `outro`, `measuredSeconds`, `narrationSeconds` or `voice` → send those lines to the **scene-director** to fix.
  - Lines starting `metadata.` → send to the **publisher**.
  - Re-run validate after each fix. Max **2** fix rounds per agent; after that, show the remaining errors to the owner and stop.

## 8. Done — Interactive Render Prompt
Tell the owner, in a few lines: the title (the one they chose), the hook and its seconds, the number of scenes and the total seconds, and show:

`Run: npm run video videos/<channel>/<slug>/script.json`

Then immediately use the interactive multiple-choice question tool (`ask_question` / `AskUserQuestion` when available; fall back to text only if unavailable) to ask **"The video is validated and ready to render. What would you like to do next?"** with choices:
- `(Recommended) Render video and run QA now`
- `Open Remotion Studio preview first (--preview)`
- `Stop here (I'll render it myself later)`

- If the owner chooses **Render video and run QA now**: run `npm run video -- videos/<channel>/<slug>/script.json` followed by `npm run qa -- videos/<channel>/<slug>`, then report the rendered MP4, thumbnail, `upload.txt`, and `qa_report.md` results.
- If the owner chooses **Open Remotion Studio preview first**: run `npm run video -- --preview videos/<channel>/<slug>/script.json`.
- If the owner chooses **Stop here**: finish cleanly.
- If `npm run video` exits **4**, the channel's ElevenLabs voice would spend credits: it printed which scenes would be voiced and how many characters. Show that list to the owner and ask with `AskUserQuestion` ("Spend ElevenLabs credits on these scenes?": `Yes, voice them` / `No, stop`). Only on yes, re-run the same command with `--spend-credits`. Never add `--spend-credits` without asking, and never add `--force` on an ElevenLabs video unless the owner asks (it re-voices every scene).
