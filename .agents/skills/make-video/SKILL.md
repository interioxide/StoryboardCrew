---
name: make-video
description: Make one explainer video for this channel using the unified Three.js (2D articulated characters in 3D environments) + offline geoMap pipeline. Coordinates researcher, scriptwriter, script-auditor, art-director, scene-director, visual-auditor, scene-reviewer, publisher, and audio-engineer, stops once for script approval, and ends with a validated videos/<channel>/<slug>/script.json for `npm run video`.
---

# make-video

You are the **coordinator** for making one video. The input is either a topic (`"<topic>"`) or `--resume <slug>`.

You run the roles in order, run the approval step with the owner, and run validation. **You never write script content yourself**: no research, narration, scenes, or metadata. All hand-offs are files in `videos/<channel>/<slug>/`. **Videos live per channel:** `<channel>` is the video's channel id (the same id as `channels/<id>/`), so a channel video is `videos/<channel>/<slug>/`.

## How to run a role

Each role's full instructions live in one file. Those files are the single source of truth for every tool:

| Role | Studio Skill Set | Instructions | Writes |
|---|---|---|---|
| researcher | Documentary Researcher | `.claude/agents/researcher.md` | `research.md` |
| scriptwriter | Short-Form Scriptwriter | `.claude/agents/scriptwriter.md` | `script.md` |
| script-auditor | Independent Script Fact & Clarity Auditor | `.claude/agents/script-auditor.md` | `script-audit.md` |
| art-director | Art Director + Character Designer | `.claude/agents/art-director.md` | `style-bible.md` |
| scene-director | Storyboard & Three.js 3D/2D Choreography Director | `.claude/agents/scene-director.md` | `script.json` (hook + scenes + `scene3d` / `geoMap` + 2D characters) |
| visual-auditor | Independent Historical Accuracy Auditor (wardrobe, props, sets, locations, flags) | `.claude/agents/visual-auditor.md` | `visual-audit.md` |
| scene-reviewer | Visual Contact-Sheet Continuity Reviewer | `.claude/agents/scene-reviewer.md` | `render/review/review.md` |
| publisher | Growth Strategist & Thumbnail/SEO Specialist | `.claude/agents/publisher.md` | `script.json` (`metadata`) + `titles.md` |
| audio-engineer | Audio Engineer & Sound Designer | `.claude/agents/audio-engineer.md` | `assets/LICENSES.csv` |

*(Three.js 3D rendering, 2D articulated character rigs, `geoMap`, Motion Graphics, and Video Editing are deterministic code in `remotion/` and `src/render/` — executed by `npm run video` with zero AI at render time.)*

- **If your tool can start subagents**, start one per role with the message below and wait for its reply:
  - **Claude Code:** Agent tool, `subagent_type` = the role name (`.claude/agents/<role>.md`).
  - **Antigravity:** `invoke_subagent` with the role name (`.agents/agents/<role>.md`).
  - **Codex:** ask for the custom agent by its `name`, which uses underscores (`.codex/agents/<role>.toml`, e.g. `visual_auditor`).
  - **Any other tool:** start a subagent and give it the role file's instructions (everything after the `---` header).
  The Antigravity and Codex copies are generated from `.claude/agents/` by `npm run sync-agents`; each starts with a `## Tool limits` list that the role must follow.
- **If it can't:** play the role yourself. Read the role file fresh, follow it exactly, write only the files it owns, give its short reply, then return to being the coordinator. Don't carry one role's working notes into the next: the files are the hand-off.

## 0. Start or resume
- If the arguments start with `--resume`, the next word is the slug (or `<channel>/<slug>`). Find its folder with Glob `videos/*/<slug>/` (the folder above it is the channel); if the slug exists under more than one channel, ask which one with `AskUserQuestion`. Find the stage from the files in `videos/<channel>/<slug>/`:
  - only `brief.md` → step 1 (researcher)
  - `research.md` with a `## Reference images` section but no `refs/` folder → run `fetch-refs` (end of step 1), then step 2
  - `research.md` but no `script.md` → step 2 (scriptwriter)
  - `script.md` with `Status: draft` → step 3 (approval)
  - `script.md` with `Status: approved` and no `style-bible.md` → step 4a (art-director)
  - `script.md` with `Status: approved`, `style-bible.md` present, and no `script.json` → step 4b (scene-director)
  - `script.json` without `visual-audit.md` → step 4c (historical audit)
  - `script.json` without `render/review/review.md` → step 5 (contact-sheet review)
  - `script.json` without `metadata` → step 6 (publisher)
  - `script.json` with `metadata` and a `titles.md` without a `Chosen:` line → step 6b (ask for the title)
  - `script.json` with `metadata` → step 6c (audio check), then step 7 (validate)
- Otherwise the arguments are the topic (optionally including `--fiction`, `--channel <id>`, `--voice <engine>:<id>`, `--format 9:16` or `--format 16:9`, and `--duration <seconds>`).
  - **Always ask which channel first:** unless `--channel <id>` was passed or only one folder exists under `channels/`, ask with `AskUserQuestion` / `ask_question`: **"Which channel is this video for?"** One option per folder in `channels/` (each holds a `channel.json`), labelled `<channel.name> — <English|Tagalog> (<id>)` from that file's `channel.name` and `channel.language`; the default from `channels/index.json` goes first, marked `(Default)`. Asked on every new video.
  - **Then ask for the voice:** unless `--voice <engine>:<id>` was passed, ask **"Which voice should narrate this video?"** with the same interactive prompt. First option: `(Recommended) <voice.id> — channel default (<engine>)` from the chosen channel's `channel.json` `voice`; then one option per entry in its `voiceOptions` (if any); "Other" takes a free-text `<engine>:<id>[@<speed>]` (engine `kokoro` | `edge-tts` | `elevenlabs`). Warn if the pick doesn't fit the channel's language (Kokoro is English only) and that `elevenlabs` is paid and needs `ELEVENLABS_API_KEY` in `.env`. If the owner keeps the default, don't pass `--voice`.
  - **Then ask for story type, aspect ratio, duration, and style:** Unless `--fiction` / `--format` were explicitly passed, use `ask_question` / `AskUserQuestion` to ask:
    - Story type (skipped on `--resume` or when `--fiction` was passed): `(Recommended) Documentary — fact-checked history/explainer` vs `Fiction — AI-created original story (no web research/sources)`
    - Aspect ratio: `(Recommended) 9:16 — vertical Short` vs `16:9 — landscape (YouTube long-form)` (skipped on `--resume` or when `--format` was passed).
    - Target duration:
      - For `9:16`: `(Recommended) 60s — Standard Short` vs `30s — Quick Short` vs `90s or 120s — Extended Short` vs `180s, 240s or 300s — Long-form Reel (3–5 min, chapters)` *(or custom seconds via Other, up to 360s)*
      - For `16:9`: `(Recommended) 180s — 3-min Explainer` vs `60s — 1-min Video` vs `90s or 120s — 90-sec / 2-min Video` vs `300s — 5-min Deep Dive` *(or custom seconds via Other; `targetDurationSeconds` is required for 16:9)*
      - Copy these option labels **verbatim**. Never shorten `90s or 120s` to `90s`: the owner must see that 120s exists.
      - The prompt allows at most 4 options, so 90s and 120s share one. If the owner picks it, ask a follow-up **"Which length?"**: `90s` vs `120s — 2 minutes` (for 9:16 add to the 120s description that only Instagram Reels takes up to 90s, so 120s won't fit Shorts, TikTok or Reels).
      - If the owner picks the long-form option, ask a follow-up **"Which length?"**: `180s — 3 minutes` vs `240s — 4 minutes` vs `300s — 5 minutes` (add to the descriptions: for Facebook Reels, YouTube and TikTok long uploads; too long for Instagram Reels and YouTube Shorts).
      - Any duration ≥ the style bible's `pacing.long_form_from_s` (default 120 s) is **long-form**: the scriptwriter splits it into chapters with a re-hook every 45–60 s.
    - Story structure (documentary only; skip for fiction):
      - `(Recommended) Follow my story idea — keep the exact topic and natural story flow provided`
      - `Auto — the researcher picks the best template`
      - `How it works — explainer` (what it is, how it works step by step, the numbers, what it means for us)
      - `List / Versus / Mystery / Then-vs-Now` (if picked, ask a follow-up **"Which template?"**: `Top-N list` vs `X vs Y` vs `Mystery` vs `Then vs Now`)
      Pass the pick to `new-video` as `--structure story|explainer|top-n|versus|mystery|then-vs-now`; for Auto pass nothing.
    - Narration / storytelling style:
      - `(Recommended) Narrative Storytelling / Kwentuhan` — character-driven story arc (setup → conflict → turning point → payoff) with warm natural flow and `[pause]` beats
      - `Documentary Chronicle` — calm, authoritative historical storytelling with clear dates and cause-and-effect
      - `Suspense / Mystery` — opens with a puzzle or shocking event, builds tension with `[riser]` & `[silence]` before the reveal
      - `Fast-Paced Explainer / Trivia` — punchy, high-energy facts and quick transitions
    - Names and dates (header `Names`):
      - `(Recommended) Anonymous (no names or dates) — people are called by their role ("the fisherman") and dates become relative ("three years later")`
      - `Reveal at the end — the main person's name stays hidden until the final payoff beat`
      - `Show names and dates — people are named naturally with their role/title`
    - On-screen information sources (documentary only; skip for fiction):
      - `(Recommended) Hide — clean cinematic frame (sources still appear in upload.txt description)`
      - `Show — display "Source: ..." badge on data scenes`
    - On-screen overlays (header `Overlays`; asked on every new video, documentary and fiction). Offer both options, `captions-only` first as the default (overlays are set per video only; channels have no overlay setting):
      - `(Recommended) Captions only — captions, watermark and the outro card; facts are shown inside the scene`
      - `Full overlays — adds title cards, charts (bar/line/pie/donut), big-number stats, timelines, comparisons, map pins, pop-up keywords, labels and source lines`
    Wait for their selection before proceeding.
  - Run `npm run -s new-video -- --channel <id> [--fiction] [--voice <engine>:<id>[@<speed>]] [--format 16:9] [--duration <seconds>] [--structure <name>] "<topic>"` (pass `--fiction` when Fiction was chosen; pass `--format 16:9` when landscape was chosen; omit `--duration` only for 9:16 default 60s). It prints the slug and creates `videos/<channel>/<slug>/brief.md` with `Channel: <id>`, `Mode: fiction` (only when fiction), `Voice: <engine>:<id>` (only when not the default), `Format: 16:9` (only when 16:9), optional `Structure: <name>`, and optional `Duration: <seconds>s` (append `Style: <narrative|documentary|suspense|explainer>` to `brief.md`; `new-video` already writes `Names: hide-all`, the Anonymous default; change that line to `Names: reveal-at-end` or `Names: normal` (Show names and dates) when the owner picks those; append `SourceCredit: show` only if the owner chose to show on-screen sources — hidden is the default; always append `Overlays: <captions-only|full>` with the owner's pick; append `Ending: payoff` only if the owner asks to end on the payoff shot with no outro — otherwise the channel.json `ending` applies). If it fails, show the error and stop.
- **The channel and format follow the video:** `--resume <slug>` reads `Channel: <id>` and `Format:` (`16:9` or absent = `9:16`) from `brief.md` and never asks again. Every subagent prompt below that names `channels/<id>/` means this video's channel folder: pass the real id. Validate, measure-hook, render and QA read the channel, format, and voice from the video themselves.
- At any point, if an npm command or subagent reports `channels/<id>/channel.json is invalid` (or `config/templates.json`), show that message to the owner and stop: the owner fixes the config, then resumes.

Tell the owner the slug and format (`9:16` or `16:9`) in one line.

## 1. Research (Documentary) — or Skip to Story Creation (Fiction)
- **If `brief.md` has `Mode: fiction`:** skip `researcher` and `fetch-refs` completely; go straight to Step 2 where `scriptwriter` creates `story.md` (original characters, setting, plot arc, twist, visual cues) and `script.md`.
- **Otherwise (Documentary):** Run the **researcher** role (`.claude/agents/researcher.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Research videos/<channel>/<slug>/brief.md and write videos/<channel>/<slug>/research.md." Report its angle candidates and the covered angle to the owner (and its recommended structure when the brief has no `Structure:`; if the owner chose Auto, append `Structure: <recommended>` to `brief.md` so the scriptwriter and auditor follow it).
- **Owner picks the angle:** read `## Angle candidates` in research.md and ask with `ask_question` / `AskUserQuestion` (header `Angle`):
  - One option per candidate (`A1`, `A2`, `A3`), the researcher's recommended one first. Label = `<A#>: <angle in ≤ 5 words> (Score: <total>/20 · <strength>)`, then `(Recommended)` on the recommended one, e.g. `A1: His real story (Score: 19/20 · Very strong) (Recommended)`. Strength comes from the total: 18–20 `Very strong`, 15–17 `Strong`, 12–14 `Fair`, below 12 `Weak`. Description = the angle sentence and its first viewer question.
  - A 4th option: `Keep original topic` — description = `Stick with the exact topic provided in brief.md: "<topic>"`.
  - Say in the question what the **covered angle** is, so the owner sees what the video goes past.
  - If the owner picks the recommended one, go on.
  - If the owner picks `A2` or `A3`, send the researcher: "Switch to <A2|A3> in videos/<channel>/<slug>/research.md: rewrite `## Angle`, and update `## Facts` and `## Hook ideas` for it (open new sources if needed)."
  - If the owner picks `Keep original topic`, send the researcher: "Keep the exact original topic from brief.md as the angle in videos/<channel>/<slug>/research.md: add it as A4 (with 3–5 viewer questions and scores), switch `## Angle` to it, and update `## Facts` and `## Hook ideas` to focus directly on that exact topic (open new sources if needed)."
  - If the owner types their own angle under Other, send that instead ("Add it as A4, score it, and switch to it").

Then run `npm run -s fetch-refs -- videos/<channel>/<slug>`. It downloads the reference photo of every real person listed under `## Reference images` in `research.md` into `videos/<channel>/<slug>/refs/`, so the art-director and scene-director style real people from their photo, never from memory.
- **Exit 0:** go on.
- **Exit 1:** send the failed lines to the **researcher** once ("Replace these reference links in research.md: <lines>") and run `fetch-refs` again.
- **Still failing:** tell the owner which person has no photo, and go on.

## 2. Script & Independent Script Audit
- **2a. Script:** Run the **scriptwriter** role (`.claude/agents/scriptwriter.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Write videos/<channel>/<slug>/script.md from research.md." It runs `npm run measure-hook` and `npm run validate` itself.
  - If the role reports that Kokoro/ffprobe is unavailable (measure-hook exit code 2) or a config problem (exit code 3), show the error to the owner and stop. Don't retry.
  - If it reports the hook is over the limit after its tries, go to step 3 but say so first: "The hook is over the limit (X s; max 3.0 s). Approval needs a shorter hook — suggest one or tell me what to cut." Don't offer approve until the hook is in range.
- **2b. Script Audit:** Run the **script-auditor** role (`.claude/agents/script-auditor.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Audit videos/<channel>/<slug>/script.md against videos/<channel>/<slug>/research.md and write videos/<channel>/<slug>/script-audit.md."
  - If `script-audit.md` has `Status: FIX`, send its findings to the **scriptwriter** once ("Fix these audit issues in script.md and re-measure/validate: <findings>"), then re-run **script-auditor** before moving to step 3.

## 3. Owner approval (the only stop)
First run `npm run -s validate -- videos/<channel>/<slug>/script.md`. If it doesn't print `OK` (for example after a resume), run the **scriptwriter** role with those error lines and run this check again before showing anything.

Show the owner `script.md` as plain text: the hook, each beat with its sources, the outro (if present), and the Checks numbers. Then use the interactive multiple-choice question tool (`ask_question` / `AskUserQuestion` when available, otherwise ask in text) to confirm approval:
- `(Recommended) Approve script and build scenes`
- `Rewrite hook for stronger curiosity`
- `Tighten pacing or simplify wording`
*(The interactive UI also includes an "Other" option for custom revision notes.)*
- If the owner approves: edit only the status line in `script.md` to `Status: approved`. Go to step 4.
- Anything else is feedback: run the **scriptwriter** role again with "Slug: <slug>. Channel: <id> (channels/<id>/). Revise videos/<channel>/<slug>/script.md. Owner feedback: <their words, verbatim>." Then show the new script and ask again. Repeat as needed.

After approval, the narration is frozen.

## 4. Art Direction & Three.js Storyboarding
- **4a. Art Direction & Character Sheets:** Run the **art-director** role (`.claude/agents/art-director.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Read videos/<channel>/<slug>/script.md, videos/<channel>/<slug>/research.md (or story.md in fiction mode), and channels/<id>/channel.json. Lock the 3D environment palette, lighting arc, and 2D character design specs in videos/<channel>/<slug>/style-bible.md."
- **4b. Storyboard, 3D Sets & 2D Character Choreography:** Run the **scene-director** role (`.claude/agents/scene-director.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). script.md is approved and style-bible.md is ready. Write videos/<channel>/<slug>/script.json (include \"mode\": \"fiction\" and omit body sources when brief.md has Mode: fiction). Then format and validate it yourself, and fix what validate reports."
- **4c. Historical Audit & Automatic Re-Illustration Loop (Documentary only — skip when `brief.md` has `Mode: fiction`):** Run the **visual-auditor** role (`.claude/agents/visual-auditor.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Audit everything the viewer sees in videos/<channel>/<slug>/script.json and style-bible.md against research.md and sources you open, and write videos/<channel>/<slug>/visual-audit.md."
  - If `visual-audit.md` has `Status: FIX` **or** any fixable `LIMITATION` item (items resolvable via `characters[].appearance`, `flagSpec`, `ground`, `water`, `enclosure`, `backdrop`, `weather`, `envPalette`, `setPieces`, or `vfx`), **automatically** run the **art-director** role in **Re-Illustration Mode** (no owner approval needed): "Slug: <slug>. Channel: <id> (channels/<id>/). Re-Illustration Mode: read videos/<channel>/<slug>/visual-audit.md, research.md, style-bible.md, and script.json. Dynamically re-illustrate every WRONG and fixable LIMITATION item by patching `style-bible.md` and the visual fields of `script.json` (`characters[].appearance`, `palette`, `flagSpec`, `ground`, `water`, `enclosure`, `backdrop`, `weather`, `envPalette`, `setPieces`, `lighting`, `dressing`, `practicals`, `vfx`) without modifying narration, shots, camera, choreography, sources, or metadata."
  - Run `npm run -s validate -- videos/<channel>/<slug>/script.json` (ignore the `metadata` line until step 6; send any other error to the role that owns it), then re-run **visual-auditor**. Repeat up to **2** automatic rounds. If `WRONG` items still remain after 2 rounds, show the remaining `WRONG` items to the owner and go on.
  - Show the owner any `## Narration / research issues` it lists. The narration stays frozen unless the owner asks to change it (then set `script.md` back to `Status: draft` and return to step 3).

## 5. Contact-Sheet Visual Review
1. Run `npm run -s check-scenes -- videos/<channel>/<slug>/script.json --sheet` (validates every scene's `scene3d` / `geoMap` and renders a midpoint contact sheet into `render/review/sheet.png`).
2. Run the **scene-reviewer** role (`.claude/agents/scene-reviewer.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Review videos/<channel>/<slug>/render/review/sheet.png against videos/<channel>/<slug>/style-bible.md and videos/<channel>/<slug>/script.json."
3. If `render/review/review.md` has FIX scenes, send those notes to the **scene-director** once ("Fix only these scenes with small edits; don't rewrite script.json"), then re-run `npm run -s check-scenes -- videos/<channel>/<slug>/script.json`.

## 6. Upload text and title
- **6a.** Run the **publisher** role (`.claude/agents/publisher.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Add metadata to videos/<channel>/<slug>/script.json and write 3 title options to videos/<channel>/<slug>/titles.md."
- **6b.** Ask the owner with `AskUserQuestion` / `ask_question`: **"Which title should this video use?"**
  - Show one option per line of `titles.md`, labelled with the title and described as `Thumbnail: <thumbnail text>`.
  - The first option is `(Recommended)` option 1, which is already in `metadata`.
  - "Other" lets the owner type their own title.
- Apply the answer:
  - **Option 1:** nothing to change.
  - **Option 2 or 3:** copy that line's title and thumbnail text exactly into `metadata.title` and `metadata.thumbnailText` in `script.json`, editing only those two lines.
  - **Their own title:** put it in `metadata.title` word for word. Then run the **publisher** role with "Slug: <slug>. Channel: <id> (channels/<id>/). The owner chose their own title: \"<title>\". Keep it word for word; update only metadata.thumbnailText to tease it."
- Then append `Chosen: <1|2|3|own>` as the last line of `titles.md`.
- **6c. Audio check (before any voice is recorded for the render):** run the **audio-engineer** role (`.claude/agents/audio-engineer.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Check videos/<channel>/<slug>/script.json: verify audio settings/SFX cues and report any missing audio license. Don't edit channels/<id>/pronunciation.yaml (pronunciation entries are added manually by the owner), narration, or the voice."

## 7. Validate
Run `npm run -s validate -- videos/<channel>/<slug>/script.json`.
- `OK` → step 8.
- Errors: sort each line into the **first** bucket that matches, in this order:
  - Lines starting `script.md:`, `` `hook is … s; limit` `` lines, `scene narration differs from approved script.md`, `not approved`, or problems with the hook text itself → **don't fix silently.** For a hook-length line, tell the owner the hook is over the limit and needs to be shorter. Show the owner the error, set `script.md` back to `Status: draft`, and return to step 3.
  - Lines about `scene`, `scene3d`, `geoMap`, `template`, `pose`, `sources`, `hook scene`, `outro`, `measuredSeconds`, `narrationSeconds`, `model`, or `voice` → send those lines to the **scene-director** to fix.
  - Lines starting `metadata.` or `script.json: metadata` → send to the **publisher**.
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
- If `npm run video` exits **4**, the channel's ElevenLabs voice would spend credits: show that list to the owner and ask with `AskUserQuestion` ("Spend ElevenLabs credits on these scenes?": `Yes, voice them` / `No, stop`). Only on yes, re-run the same command with `--spend-credits`. Never add `--spend-credits` without asking, and never add `--force` on an ElevenLabs video unless the owner asks.
