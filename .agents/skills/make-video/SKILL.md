---
name: make-video
description: Make one explainer video for this channel using the unified Three.js (2D or 3D people in 3D environments) + offline geoMap pipeline. Coordinates researcher, scriptwriter, script-auditor, art-director, scene-director, visual-auditor, scene-reviewer, publisher, and audio-engineer, stops once for script approval, and ends with a validated videos/<channel>/<slug>/script.json for `npm run video`.
---

# make-video

You are the **coordinator** for making one video. The input is either a topic (`"<topic>"`) or `--resume <slug>`.

You run the roles in order, run the approval step with the owner, and run validation. **You never write script content yourself**: no research, narration, scenes, or metadata. All hand-offs are files in `videos/<channel>/<slug>/`. **Videos live per channel:** `<channel>` is the video's channel id (the same id as `channels/<id>/`), so a channel video is `videos/<channel>/<slug>/`.

## How to run a role

Each role's full instructions live in one file. Those files are the single source of truth for every tool:

| Role | Studio Skill Set | Instructions | Writes |
|---|---|---|---|
| researcher | Documentary Researcher | `.claude/agents/researcher.md` | `research.md` |
| scriptwriter | Short-Form Scriptwriter | `.claude/agents/scriptwriter.md` | `script.md` + `script-outline.md` |
| script-auditor | Independent Script Fact & Clarity Auditor | `.claude/agents/script-auditor.md` | `script-audit.md` |
| art-director | Art Director + Character Designer | `.claude/agents/art-director.md` | `style-bible.md` |
| scene-director | Storyboard & Three.js 3D/2D Choreography Director | `.claude/agents/scene-director.md` | `script.json` (hook + scenes + `scene3d` / `geoMap` + 2D characters) |
| world-director | Director of one-take videos whose place itself changes (`Shot: world`) | `.claude/agents/world-director.md` | `script.json` (hook + scenes + `world`) |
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
  - `research.md` with a `## Reference images` section but no `refs/` folder → run `fetch-refs` (end of step 1), then `cut-heads` if `brief.md` has `PhotoHeads: on`, then step 2
  - `brief.md` has `PhotoHeads: on`, `refs/` present, and no `heads/` folder → run `npm run -s cut-heads -- videos/<channel>/<slug>`, then step 2
  - `research.md` but no `script.md` → step 2 (scriptwriter)
  - `script.md` with `Status: draft` → step 3 (approval)
  - `script.md` with `Status: approved`, `Shot: world` in `brief.md` (or a one-take `Camera:` with no `Shot:` line), and no `script.json` → step 4w (world-director)
  - `script.md` with `Status: approved` and no `style-bible.md` → step 4a (art-director)
  - `script.md` with `Status: approved`, `style-bible.md` present, and no `script.json` → step 4b (scene-director)
  - `script.json` without `visual-audit.md` → step 4c (historical audit)
  - `script.json` without `render/review/review.md` → step 5 (contact-sheet review)
  - `script.json` without `metadata` → step 6 (publisher)
  - `script.json` with `metadata` and a `titles.md` without a `Chosen:` line → step 6b (ask for the title)
  - `script.json` with `metadata` → step 6c (audio check), then step 7 (validate)
- Otherwise the arguments are the topic (optionally including `--fiction`, `--channel <id>`, `--voice <engine>:<id>`, `--format 9:16` or `--format 16:9`, `--camera <style>`, `--characters 2d|3d|cutout`, and `--duration <seconds>`).
  - **The order of the questions.** At most 4 in one prompt, in this order; leave out the ones that are skipped:
    1. **Channel**
    2. **Camera**, Story type, Aspect ratio, Voice
    3. **Characters**, Story structure, Target duration (not for a one-take), Narration style
    4. Names and dates, Source credits, On-screen extras, Infographics (the last two not for a one-take)

    Camera always comes before Characters. Follow-up questions (which length, which format) come right after their own prompt. Don't ask prompt 3 until the camera, the story type and the kind of one-take are settled.
  - **Always ask which channel first:** unless `--channel <id>` was passed or only one folder exists under `channels/`, ask with `AskUserQuestion` / `ask_question`: **"Which channel is this video for?"** One option per folder in `channels/` (each holds a `channel.json`), labelled `<channel.name> (<id>)` from that file's `channel.name`, with the description `Narrated in <English|Tagalog>. <channel.tagline, if any>`; the default from `channels/index.json` goes first, with `(Default)` after its label. Asked on every new video.
  - **Then ask the rest** with `ask_question` / `AskUserQuestion`:
    **How to word every option in this skill:** put a short label (2–5 plain words) in the option's label and one or two plain sentences in its description: what the owner gets, and when to pick it. No jargon, file names or flags in labels or descriptions (say "on-screen", not "overlay"; "card", not "template"). Put `(Recommended)` at the start of the recommended label and list it first. Ask several questions in one prompt where the tool allows (at most 4 questions, 4 options each); "Other" is always added by the tool.
    - **Camera** (header `Camera`; documentary and fiction; **always asked for a new video**, first in the prompt after the channel; the only exceptions are `--resume` and a typed `--camera`, where the owner has already chosen). Never make a one-take the owner didn't pick, and never settle on separate scenes without asking. Question: **"How should the camera move?"** Every story gets the same three options, indoors or outdoors, in 9:16 and 16:9; the screen shape never changes because of the camera.
      - **The options** (label, then description):
        - `One-take` — One smooth shot from start to end. The camera never cuts: it stays in one place while things change, or glides from place to place.
        - `One-take with a few cuts` — Mostly one smooth shot, but the camera jumps to a new view at the biggest moments. Faster and punchier.
        - `Separate scenes` — A new place for each part of the story, joined by quick dissolves.
      - **Which one to recommend:** judge this story, never its type of topic (a history story can be a one-take, and a how-it-works video can need separate scenes). Ask yourself: Does it happen in one place, or follow someone or something through no more than about five places? Does something visible happen all the way? Can it be told without maps, charts or a working model of a machine? Three yeses point to `One-take`; three yeses and several sudden events (a break, a flood, a collapse) point to `One-take with a few cuts`; any no points to `Separate scenes`. This guides your judgement and is not a formula. List the recommended option first with `(Recommended)`, and start its description with the reason in one sentence that names the story, e.g. "Your bridge stays on one river and keeps breaking and being rebuilt."
      - Use whatever the owner picks without asking again. Pass it as `--camera one-take|one-take-cuts|scenes`.
      - A one-take runs about 40 seconds (the channel's word limit at a quick pace): tell the owner in one line and skip **Target duration**. Leave out `--duration` unless they typed one of 60 s or less. If they typed a longer one, ask once: **"A one-take video runs about 40 seconds. Which do you prefer?"** `Keep the one-take` (About 40 seconds, one unbroken shot.) / `Keep the length` (Separate scenes at the length you picked.).
      - **Which kind of one-take** (yours to decide, never a question about technique): decide it as soon as a one-take is picked, or passed with `--camera`, and before you ask **Characters**, whose options depend on it. Add it as a `Shot:` line to `brief.md` as soon as that exists.
        - `Shot: world` — the place itself has to change: it is dug, built on, flooded, broken or cut open. Run `npm run -s world-places` and use this only when a listed place can show it. A place that lists what it is `made of` is described anew for each story, so judge whether those parts can make this story's place, not whether its name is there. The world-director makes it.
        - `Shot: places` — everything else: rooms, streets, villages, ships, people talking and doing things. The camera passes through doorways, past something close, through darkness or through cloud. The art-director and scene-director make it.
        - **When neither can show what the story is about** (a place that must be dug up, flooded or cut open but isn't listed, such as the inside of a body, or a working model or map as the main thing), tell the owner before the script is written and ask: **"A one-take can't show <thing> yet. How should we go on?"** `(Recommended) Tell it through people and places` (<one sentence on how this story would look>; leave this option out if no honest version works, and recommend separate scenes instead) / `Use separate scenes` (Anything can be shown; the camera changes scene.) / `Stop here so it can be built` (Takes longer; later videos can use it too.). With `One-take with a few cuts` and `Shot: places` a map or model can still appear as a scene of its own, but it uses a cut on the way in and another on the way out.
      - With either one-take, skip **On-screen extras** and **Infographics** (these videos show captions only) and write `Overlays: captions-only`, `Infographics: off` and `Ending: payoff`.
    - **Story type** (header `Story type`; skipped on `--resume` or when `--fiction` was passed). Question: **"Is this video about real events or a made-up story?"**
      - `(Recommended) Real facts (documentary)` — We research the topic on the web and every fact is checked against a source. Best for history, news and explainers.
      - `Made-up story (fiction)` — An original story with invented characters. No research and no sources; pick this for drama, fables or "what if" stories.
    - **Aspect ratio** (header `Aspect ratio`; skipped on `--resume` or when `--format` was passed). Question: **"Which screen shape should the video use?"**
      - `(Recommended) 9:16 — vertical Short` — Tall, phone-screen video for YouTube Shorts, TikTok, Reels and Facebook.
      - `16:9 — landscape` — Wide, TV-screen video for regular YouTube (long-form). Always ends with a follow card.
    - **Voice** (header `Voice`): unless `--voice <engine>:<id>` was passed, ask **"Which voice should narrate this video?"** in the same prompt as Camera. First option: `(Recommended) <voice.id> — channel default` (description: `The voice this channel always uses (<engine>, free). Keeps every video sounding the same.`; for `elevenlabs` say `paid` instead of `free`) from the chosen channel's `channel.json` `voice`; then one option per entry in its `voiceOptions` (if any), labelled with the voice id and described in plain words (engine, language, free or paid); "Other" takes a free-text `<engine>:<id>[@<speed>]` (engine `kokoro` | `edge-tts` | `elevenlabs`). Warn if the pick doesn't fit the channel's language (Kokoro is English only) and that `elevenlabs` is paid and needs `ELEVENLABS_API_KEY` in `.env`. If the owner keeps the default, don't pass `--voice`.
    - **Characters** (header `Characters`; documentary and fiction, every camera style, both screen shapes). **Always asked for a new video in the realistic look**, first in the prompt after Camera; the only exceptions are `--resume` and a typed `--characters`. Question: **"What should the people look like?"**
      - `(Recommended) 3D characters` — Realistic 3D people with detailed clothes, hair and expressions. They match the realistic places. Renders slower than 2D.
      - `2D characters` — Illustrated flat people, as in earlier videos. Renders faster. (For a one-take add: "They may look flat as the camera moves.")
      - `2D with cutout photo heads` — Illustrated bodies with the real faces of real people, cut out from photos. Anyone without a real photo gets a drawn head. (Documentary only: leave this option out for fiction.)
      - **One-take whose place changes (`Shot: world`):** it can show only 3D people. Ask the same question, and end the description of each 2D option with: "This video will use separate scenes instead of a one-take." If the owner picks one, the camera is `scenes`: pass `--camera scenes`, write no `Shot:` line, don't ask about the camera again, and next ask what the one-take had skipped (**Target duration**, **On-screen extras**, **Infographics**), in one more prompt if they don't fit.
      - **Illustrated look** (the owner asked for it, or it is the channel's `render_flags.look`): 3D isn't possible, so leave it out. For a documentary with separate scenes or `Shot: places`, offer `(Recommended) 2D characters` and `2D with cutout photo heads`. Otherwise (fiction, or `Shot: world`) don't ask: it is always 2D.
      - **Pass the pick on:** 3D is `--characters 3d`, 2D is `--characters 2d`, and cutouts are `--characters 2d --photo-heads`.
      - **Typed `--characters`** is used without asking. `cutout` is a word for this command only, so pass it on as above; for fiction use plain 2D and tell the owner that made-up people have no photos. When a typed choice can't work, settle it before running `new-video`: `3d` with the illustrated look, ask which of the two to keep; `2d` or `cutout` with `Shot: world`, ask the question below.
      - **2D was chosen first, and the story then needs a changing place** (typed, or picked before a new angle): ask **"This story needs its place to change, and that works only with 3D people. Which do you prefer?"** `3D characters` (Keep the one-take, with realistic 3D people.) / `Separate scenes` (Keep the 2D people; the camera changes scene.).
    - **Story structure** (header `Structure`; documentary only; skip for fiction). Question: **"How should the story be laid out?"**
      - `(Recommended) Follow my story idea` — We keep your exact topic and tell it in the order it naturally happened.
      - `Let the researcher choose` — After research, we suggest the layout that fits the facts best (you'll see it before writing).
      - `How it works — explainer` — What it is, how it works step by step, the key numbers, and what it means for us.
      - `List / Versus / Mystery / Then-vs-Now` — A ready-made format. You pick one next: **"Which format?"** `Top-N list` (A countdown of the top few items) vs `X vs Y` (Two sides compared head to head) vs `Mystery` (Opens on a puzzle and solves it at the end) vs `Then vs Now` (How something changed over time).
      Pass the pick to `new-video` as `--structure story|explainer|top-n|versus|mystery|then-vs-now`; for "Let the researcher choose" (Auto) pass nothing.
    - **Target duration** (header `Length`; skipped for either one-take, and when `--duration` was passed). Question: **"How long should the video be?"**
      - For `9:16`: `(Recommended) 60s — Standard Short` (One minute: the usual Short, room for a full story) vs `30s — Quick Short` (Half a minute: one sharp fact or twist) vs `90s or 120s — Extended Short` (A longer story; you pick 90 s or 2 min next) vs `180s, 240s or 300s — Long-form Reel (3–5 min, chapters)` (A 3–5 minute story told in chapters; you pick the length next) *(or type any number of seconds via Other, up to 360)*
      - For `16:9`: `(Recommended) 180s — 3-min Explainer` (Three minutes: the best fit for a regular YouTube explainer) vs `60s — 1-min Video` (One minute: a short, single-point video) vs `90s or 120s — 90-sec / 2-min Video` (You pick 90 s or 2 min next) vs `300s — 5-min Deep Dive` (Five minutes, told in chapters, for a big topic) *(or type any number of seconds via Other; `targetDurationSeconds` is required for 16:9)*
      - Copy these option labels **verbatim**. Never shorten `90s or 120s` to `90s`: the owner must see that 120s exists.
      - The prompt allows at most 4 options, so 90s and 120s share one. If the owner picks it, ask a follow-up **"Which length?"**: `90s` (A minute and a half) vs `120s — 2 minutes` (for 9:16 add to the 120s description: "Only Instagram Reels takes videos this long; too long for YouTube Shorts and TikTok Shorts.").
      - If the owner picks the long-form option, ask a follow-up **"Which length?"**: `180s — 3 minutes` vs `240s — 4 minutes` vs `300s — 5 minutes` (add to each description: "For Facebook Reels and long YouTube or TikTok uploads; too long for Instagram Reels and YouTube Shorts.").
      - Any duration ≥ the style bible's `pacing.long_form_from_s` (default 120 s) is **long-form**: the scriptwriter splits it into chapters with a re-hook every 45–60 s.
    - **Narration style** (header `Style`). Question: **"How should the narrator tell it?"**
      - `(Recommended) Storytelling / Kwentuhan` — Like a friend telling a story: a person, a problem, a turning point and a payoff, with natural pauses.
      - `Documentary` — Calm and serious, with clear dates and causes, like a history program.
      - `Suspense / Mystery` — Opens on a shocking moment or puzzle and builds tension until the reveal.
      - `Fast facts / Trivia` — Quick, high-energy facts with snappy cuts.
      Write the pick to `brief.md` as `Style: narrative|documentary|suspense|explainer` (in that order).
    - **Names and dates** (header `Names`). Question: **"Should the video include people's names and exact dates?"**
      - `(Recommended) Hide names and dates` — No names, no exact dates. Example: "A fisherman found the ring three years later."
      - `Show names, hide dates` — Names are used, but no exact dates. Example: "Pedro, a fisherman, found the ring three years later."
      - `Show name at the end` — The main person's name is a surprise at the end. Exact dates may be used. Example: "That fisherman was Pedro."
      - `Show names and dates` — Names and exact dates are both used. Example: "Pedro, a fisherman, found the ring in 1974."
    - **Source credits on screen** (header `Sources`; documentary only; skip for fiction). Charts, number cards, timelines and other info cards always appear in the video. Question: **"Show where the numbers come from on screen?"**
      - `(Recommended) Hide sources` — A clean picture. The sources are still listed in the upload description.
      - `Show sources` — A small "Source: …" line (for example "Source: World Bank") appears on charts, number cards and other data scenes.
    - **On-screen extras** (header `On screen`; asked on every new video, documentary and fiction; overlays are set per video only, channels have no overlay setting). Question: **"What should appear on screen besides the video itself?"**
      - `(Recommended) Captions only` — Word-by-word captions, the channel logo, the animated info cards (charts, numbers, timelines, maps) and the closing follow card. A clean, cinematic look.
      - `Full overlays` — Everything above, plus a big title at the start, bullet lists, pop-up keywords and labels. Busier, more like a classic explainer.
    - **Infographics** (header `Infographics`; asked on every new video, documentary and fiction). Question: **"Include animated infographic cards in the video?"**
      - `(Recommended) Show infographics` — Charts, comparison cards, timelines, gauges, stat pops and map pins appear when the beat calls for them.
      - `No infographics — 3D scenes only` — Pure animated 3D world and characters with captions only (no comparison cards, timelines, stat discs, charts or map-pin cards).
    Wait for their selection before proceeding.
  - Run `npm run -s new-video -- --channel <id> [--fiction] [--voice <engine>:<id>[@<speed>]] [--format 16:9] [--duration <seconds>] [--structure <name>] [--camera one-take|one-take-cuts|scenes] [--look realistic|illustrated] [--characters 2d|3d] [--photo-heads] "<topic>"` (pass `--fiction` when Fiction was chosen; pass `--photo-heads` when **2D with cutout photo heads** was chosen; pass `--format 16:9` when landscape was chosen; omit `--duration` only for 9:16 default 60s). It prints the slug and creates `videos/<channel>/<slug>/brief.md` with `Channel: <id>`, `Mode: fiction` (only when fiction), `PhotoHeads: on` (only when photo heads chosen), `Voice: <engine>:<id>` (only when not the default), `Format: 16:9` (only when 16:9), `Look: realistic|illustrated` (always; the channel's default, pass `--look <name>` only when the owner asks for the other look), `Characters: 2d|3d` (always), optional `Structure: <name>`, `Camera: <style>` (when `--camera` was passed; add `Shot: world|places` yourself for a one-take), and optional `Duration: <seconds>s` (append `Style: <narrative|documentary|suspense|explainer>` to `brief.md`; `new-video` already writes `Names: hide-all`, the Anonymous default; change that line to `Names: reveal-at-end`, `Names: hide-dates` (Show names, hide dates) or `Names: normal` (Show names and dates) when the owner picks those; append `SourceCredit: show` only if the owner chose to show on-screen sources — hidden is the default; always append `Overlays: <captions-only|full>` with the owner's pick; append `Infographics: off` only if the owner chose **No infographics — 3D scenes only** or a one-take (`on` is the default); append `Ending: payoff` only for a one-take or if the owner asks to end on the payoff shot with no outro — otherwise the channel.json `ending` applies). If it fails, show the error and stop.
- **The channel, format and characters follow the video:** `--resume <slug>` reads `Channel: <id>`, `Format:` (`16:9` or absent = `9:16`) and `Characters:` (absent = `2d`) from `brief.md` and never asks again, unless the camera changes in step 1 or 2. Every subagent prompt below that names `channels/<id>/` means this video's channel folder: pass the real id. Validate, measure-hook, render and QA read the channel, format, and voice from the video themselves.
- At any point, if an npm command or subagent reports `channels/<id>/channel.json is invalid` (or `config/templates.json`), show that message to the owner and stop: the owner fixes the config, then resumes.

Tell the owner the slug and format (`9:16` or `16:9`) in one line.

## 1. Research (Documentary) — or Skip to Story Creation (Fiction)
- **If `brief.md` has `Mode: fiction`:** skip `researcher` and `fetch-refs` completely; go straight to Step 2 where `scriptwriter` creates `story.md` (original characters, setting, plot arc, twist, visual cues) and `script.md`.
- **Otherwise (Documentary):** Run the **researcher** role (`.claude/agents/researcher.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Research videos/<channel>/<slug>/brief.md and write videos/<channel>/<slug>/research.md." Report its angle candidates and the covered angle to the owner (and its recommended structure when the brief has no `Structure:`; if the owner chose "Let the researcher choose" (Auto), append `Structure: <recommended>` to `brief.md` so the scriptwriter and auditor follow it).
- **Owner picks the angle:** read `## Angle candidates` in research.md and ask with `ask_question` / `AskUserQuestion` (header `Angle`):
  - The researcher gives **5–7 candidates** and the owner must see all of them. If there are fewer than 5 and the researcher didn't say the topic can't fill 5, send it back once: "Add more angle candidates to videos/<channel>/<slug>/research.md until there are 5–7, from lenses not used yet." Before asking, also check that no two candidates would make nearly the same video, each has a `Short` title and a sentence of 20 words or fewer, and the scores aren't nearly all the same without a reason in `Why`. If any of these fails, send it back once with the exact problems, in the same message as the missing angles.
  - **Question text (both steps):** **"Which angle should the video take?"**, then the **covered angle** (what everyone has already said), then every candidate on its own line, best score first: `<A#>: <its Short title> — <angle in one plain sentence> (<total>/20)`. End with: "Scores rate how surprising and watchable each angle is (out of 20). You can also type a number (like A6), 'original', or your own angle."
  - **Option format:** Label = `<A#>: <its Short title> (Score: <total>/20 · <strength>)`, then `(Recommended)` on the recommended one, e.g. `A1: His real story (Score: 19/20 · Very strong) (Recommended)`. Strength comes from the total: 18–20 `Very strong`, 15–17 `Strong`, 12–14 `Fair`, below 12 `Weak`. Description in plain words = one sentence on what the video will be about, its `Surprise` (without the link), then `Viewers will ask: <first viewer question>`, then `Weak spot: <main weakness from Why>`.
  - **Step 1** (the prompt allows at most 4 options): `Keep original topic` first — description = `Skip the suggestions and tell exactly the topic you gave: "<topic>".` — then `A1` (recommended), `A2`, and `Show more angles` — description = `See <n> more: <A3 Short title>; <A4 Short title>; …`.
  - **Step 2** (only if they pick `Show more angles`): one option each for `A3` and up (up to 4 options: `A3`, `A4`, `A5`, `A6`; if there are 7 candidates, show `A3`–`A5` and `Show more angles` or let the owner type `A7`).
  - With only 3 candidates, use one step: `Keep original topic` plus the three. Always show `Keep original topic` first, even when `Structure: story`.
  - If the owner picks `A1`, go on.
  - If the owner picks or types any other candidate, send the researcher: "Switch to <A#> in videos/<channel>/<slug>/research.md: rewrite `## Angle`, and update `## Facts` and `## Hook ideas` for it (open new sources if needed)."
  - If the owner picks `Keep original topic` or types `original`, send the researcher: "Keep the exact original topic from brief.md as the angle in videos/<channel>/<slug>/research.md: add it under the next free number (same fields as the others), switch `## Angle` to it, and update `## Facts` and `## Hook ideas` to focus directly on that exact topic (open new sources if needed)."
  - If the owner types their own angle, send that instead ("Add it under the next free number, score it, and switch to it").
- **Look at the camera choice again** when the owner's angle is settled and `brief.md` has a `Camera:` line, using the same three questions. First check `Shot:` against the new angle and correct it if the other kind now fits (if it changes to or from `world`, ask the researcher to add or drop `## World facts`). If neither kind can show the new angle, ask the question under "Which kind of one-take". If you would still recommend the same style, or the owner chose a style you hadn't recommended, say nothing. If the angle changes your recommendation, tell the owner why in one sentence and ask the **Camera** question once more. Then correct `brief.md`:
  - **To a one-take:** `Camera:`, `Shot:`, `Overlays: captions-only`, `Infographics: off` and `Ending: payoff`. `Characters:` and `PhotoHeads:` stay as the owner chose them. For `Shot: world` with 2D people in the realistic look, first ask the question under "2D was chosen first"; if they pick 3D, write `Characters: 3d`, take out `PhotoHeads: on`, and ask the researcher to add `### People`.
  - **To separate scenes:** `Camera: scenes`, and take out `Shot:` and `Ending:`. Ask **On-screen extras** and **Infographics** as for a new video, and and **Target duration**, which the one-take had skipped. `Characters:` and `PhotoHeads:` stay as the owner chose them: don't ask again.

Then run `npm run -s fetch-refs -- videos/<channel>/<slug>`. It downloads the reference photo of every real person listed under `## Reference images` in `research.md` into `videos/<channel>/<slug>/refs/`, so the art-director and scene-director style real people from their photo, never from memory.
- **Exit 0:** go on.
- **Exit 1:** send the failed lines to the **researcher** once ("Replace these reference links in research.md: <lines>") and run `fetch-refs` again.
- **Still failing:** tell the owner which person has no photo, and go on.
- **`skipped variant` lines:** optional reaction photos (`<id>_happy` and so on). They never cause exit 1; don't send them back to the researcher.

If `brief.md` has `PhotoHeads: on`, immediately run `npm run -s cut-heads -- videos/<channel>/<slug>` to crop each verified real photo into a transparent face-and-hair silhouette PNG in `videos/<channel>/<slug>/heads/` (`heads/manifest.json`).
- **Exit 0:** go on.
- **Exit 1:** send the failed characters to the **researcher** once to swap for a clearer front/3/4 real photograph (or mark `none` so that character falls back to an illustrated 2D head), re-run `fetch-refs` and `cut-heads`.
- **`skipped variant` lines:** go on; the main photo is used instead.
- **Still failing:** report which characters will fall back to illustrated 2D heads, and go on.

**Engineering videos** (how a machine or structure works; not for `Shot: world`, which uses `## World facts` instead; with `Shot: places` a working model needs cuts around it, so settle that with the owner first): the researcher also writes `machine-sheet.json` and reports gaps. Ask the owner about every gap before going to the script. The four-stroke engine is built in; other subjects are models assembled from `docs/MODEL_CATALOG.md`. The later roles switch to their engineering rules on their own. If the catalogue lacks a part the subject needs, tell the owner which one and ask whether to make an ordinary video instead.

**Main subjects of a realistic video** (`Look: realistic` in `brief.md`; not for `Shot: world`, whose things already have their finished look): read `## Main subjects` in `research.md` before the script. If every line says `yes`, go on without a question. Otherwise ask the owner with `AskUserQuestion` / `ask_question` (header `Realism`), naming the subjects that say `no` (several together in one question): **"<Subject> has no detailed realistic version yet. What should we do?"**
- `(Recommended) Use the shared realistic look` — It gets realistic materials, light and surroundings, but simpler shapes. The video can go on now.
- `Build it in full detail first` — We build a detailed version like the volcano and fireworks, and show you pictures to approve before the video goes on. It takes much longer, and later videos can use it too.
If the owner picks the build, stop this video here (it resumes with `--resume <slug>`) and follow "Building a full realistic view" in `docs/ARCHITECTURE.md`.

## 2. Script & Independent Script Audit
- **2a. Script:** Run the **scriptwriter** role (`.claude/agents/scriptwriter.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Write videos/<channel>/<slug>/script.md from research.md." It runs `npm run measure-hook` and `npm run validate` itself.
  - **One-take only:** if the role reports that the story needs a place, thing or action that can't be shown, ask the owner before anything is written: **"The story needs <thing>, which isn't built yet. How should we go on?"** `(Recommended) Tell it without that part` (<one sentence on what changes>) / `Use separate scenes` (Any place or thing can be shown; the camera changes scene.) / `Stop here so it can be built` (Takes longer; later videos can use it too.). For separate scenes, correct `brief.md` and ask what goes with it under "To separate scenes" in step 1. To stop, leave the folder as it is; it resumes with `--resume <slug>`.
  - If the role reports that Kokoro/ffprobe is unavailable (measure-hook exit code 2) or a config problem (exit code 3), show the error to the owner and stop. Don't retry.
  - If it reports the hook is over the limit after its tries, go to step 3 but say so first: "The hook is over the limit (X s; max <the channel's `limits.hookSeconds` maximum> s). Approval needs a shorter hook — suggest one or tell me what to cut." Don't offer approve until the hook is in range.
- **2b. Script Audit:** Run the **script-auditor** role (`.claude/agents/script-auditor.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Audit videos/<channel>/<slug>/script.md against videos/<channel>/<slug>/research.md and write videos/<channel>/<slug>/script-audit.md." For `Shot: world` add: "Compare it with these recent scripts of the channel: <paths of up to three newest other videos/<channel>/*/script.md>" (the role can't list folders).
  - If `script-audit.md` has `Status: FIX`, send its findings to the **scriptwriter** once ("Fix these audit issues in script.md and re-measure/validate: <findings>"), then re-run **script-auditor** before moving to step 3.

## 3. Owner approval (the only stop)
First run `npm run -s validate -- videos/<channel>/<slug>/script.md`. If it doesn't print `OK` (for example after a resume), run the **scriptwriter** role with those error lines and run this check again before showing anything.

Show the owner `script.md` as plain text: the hook, each beat with its sources, the outro (if present), and the Checks numbers. Then use the interactive multiple-choice question tool (`ask_question` / `AskUserQuestion` when available, otherwise ask in text) to confirm approval:
Question: **"Is the script ready?"** (header `Script`)
- `(Recommended) Approve script and build scenes` — The words are final; we start building the scenes and pictures.
- `Rewrite hook for stronger curiosity` — Make the first line grab attention harder, so viewers don't swipe away.
- `Tighten pacing or simplify wording` — Shorter sentences and plainer words; cut anything slow.
*(The tool also adds "Other": type any change you want, in your own words.)*
- If the owner approves: edit only the status line in `script.md` to `Status: approved`. Go to step 4.
- Anything else is feedback: run the **scriptwriter** role again with "Slug: <slug>. Channel: <id> (channels/<id>/). Revise videos/<channel>/<slug>/script.md. Owner feedback: <their words, verbatim>." Then show the new script and ask again. Repeat as needed.

After approval, the narration is frozen.

## 4. Art Direction & Three.js Storyboarding
**One-take videos whose place changes (`Shot: world` in `brief.md`)** take step 4w in place of 4a–4c. There is no art-director, scene-director or `style-bible.md`.
- **4w. World:** run the **world-director** role (`.claude/agents/world-director.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). script.md is approved. Write the world in videos/<channel>/<slug>/script.json (include \"mode\": \"fiction\" and omit sources when brief.md has Mode: fiction). Then format, validate and look at it yourself, and fix what you find."
  - If it reports a sentence that needs a missing thing, ask the owner the question in step 2a. "Tell it without that part" means a new script: set `script.md` back to `Status: draft` and return to step 2.
- **World audit (documentary only):** run the **visual-auditor** role with: "Slug: <slug>. Channel: <id> (channels/<id>/). Do the World audit of videos/<channel>/<slug>/script.json against research.md and sources you open, and write videos/<channel>/<slug>/visual-audit.md." Send WRONG items to the **world-director** ("Fix only these, with small edits: <items>") and audit again, at most 2 rounds; then show the owner what is left. Show any `## Narration / research issues` as usual.
- Then go to step 5. In steps 5 and 7, send every scene, world, event or stop problem to the **world-director** wherever they say scene-director.

**All other videos, including one-takes through several places (`Shot: places`):** for a one-take the roles read `Camera:` and `Shot:` themselves and join the scenes into one shot.
- **4a. Art Direction & Character Sheets:** Run the **art-director** role (`.claude/agents/art-director.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Read videos/<channel>/<slug>/script.md, videos/<channel>/<slug>/research.md (or story.md in fiction mode), and channels/<id>/channel.json. Lock the 3D environment palette, lighting arc, and character design specs (3D character sheets with likeness tables when brief.md has Characters: 3d) in videos/<channel>/<slug>/style-bible.md."
  - When it is done, run `npm run -s style-toc -- videos/<channel>/<slug>` to add the linked table of contents to the top of `style-bible.md`.
- **4b. Storyboard, 3D Sets & Character Choreography:** Run the **scene-director** role (`.claude/agents/scene-director.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). script.md is approved and style-bible.md is ready. Write videos/<channel>/<slug>/script.json (include \"mode\": \"fiction\" and omit body sources when brief.md has Mode: fiction). Then format and validate it yourself, and fix what validate reports."
- **4c. Historical Audit & Automatic Re-Illustration Loop (Documentary only — skip when `brief.md` has `Mode: fiction`):** Run the **visual-auditor** role (`.claude/agents/visual-auditor.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Audit everything the viewer sees in videos/<channel>/<slug>/script.json and style-bible.md against research.md and sources you open, and write videos/<channel>/<slug>/visual-audit.md."
  - If `visual-audit.md` has `Status: FIX` **or** any fixable `LIMITATION` item (items resolvable via `characters[].appearance`, `flagSpec`, `ground`, `water`, `enclosure`, `backdrop`, `weather`, `envPalette`, `setPieces`, or `vfx`), **automatically** run the **art-director** role in **Re-Illustration Mode** (no owner approval needed): "Slug: <slug>. Channel: <id> (channels/<id>/). Re-Illustration Mode: read videos/<channel>/<slug>/visual-audit.md, research.md, style-bible.md, and script.json. Dynamically re-illustrate every WRONG and fixable LIMITATION item by patching `style-bible.md` and the visual fields of `script.json` (`characters[].appearance`, `palette`, `flagSpec`, `ground`, `water`, `enclosure`, `backdrop`, `weather`, `envPalette`, `setPieces`, `lighting`, `dressing`, `practicals`, `vfx`) without modifying narration, shots, camera, choreography, sources, or metadata."
  - Run `npm run -s style-toc -- videos/<channel>/<slug>` to refresh the table of contents, and `npm run -s validate -- videos/<channel>/<slug>/script.json` (ignore the `metadata` line until step 6; send any other error to the role that owns it), then re-run **visual-auditor**. Repeat up to **2** automatic rounds. If `WRONG` items still remain after 2 rounds, show the remaining `WRONG` items to the owner and go on.
  - Show the owner any `## Narration / research issues` it lists. The narration stays frozen unless the owner asks to change it (then set `script.md` back to `Status: draft` and return to step 3).

## 5. Contact-Sheet Visual Review
1. Run `npm run -s check-scenes -- videos/<channel>/<slug>/script.json --sheet` (validates every scene's `scene3d` / `geoMap` and renders a midpoint contact sheet into `render/review/sheet.png`). For `Shot: places` add `--frames 0.05,0.5,0.95`, so the sheet shows each scene arriving, in the middle and leaving.
2. Run the **scene-reviewer** role (`.claude/agents/scene-reviewer.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Review videos/<channel>/<slug>/render/review/sheet.png against videos/<channel>/<slug>/style-bible.md and videos/<channel>/<slug>/script.json." (`Shot: world`: leave out style-bible.md; the sheet shows every camera stop and failure.)
3. If `render/review/review.md` has FIX scenes, send those notes to the **scene-director** once ("Fix only these scenes with small edits; don't rewrite script.json"), then re-run `npm run -s check-scenes -- videos/<channel>/<slug>/script.json`.

## 6. Upload text and title
- **6a.** Run the **publisher** role (`.claude/agents/publisher.md`) with: "Slug: <slug>. Channel: <id> (channels/<id>/). Add metadata to videos/<channel>/<slug>/script.json and write 3 title options to videos/<channel>/<slug>/titles.md."
- **6b.** Ask the owner with `AskUserQuestion` / `ask_question`: **"Which title should this video use?"**
  - Show one option per line of `titles.md`, labelled with the title and described as `Thumbnail text: "<thumbnail text>"`.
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
  - Lines about `world`, `scene`, `scene3d`, `geoMap`, `template`, `pose`, `sources`, `hook scene`, `outro`, `measuredSeconds`, `narrationSeconds`, `model`, or `voice` → send those lines to the **scene-director** to fix.
  - Lines starting `metadata.` or `script.json: metadata` → send to the **publisher**.
  - Re-run validate after each fix. Max **2** fix rounds per agent; after that, show the remaining errors to the owner and stop.

## 8. Done — Interactive Render Prompt
Tell the owner, in a few lines: the title (the one they chose), the hook and its seconds, the number of scenes and the total seconds, and show:

`Run: npm run video videos/<channel>/<slug>/script.json`

Then immediately use the interactive multiple-choice question tool (`ask_question` / `AskUserQuestion` when available; fall back to text only if unavailable) to ask **"The video is validated and ready to render. What would you like to do next?"** with choices:
- `(Recommended) Render video and run QA now` — Make the final MP4 now and run the automatic quality check. Takes a few minutes.
- `Open Remotion Studio preview first (--preview)` — Watch and scrub through it in a browser preview before making the final file.
- `Stop here (I'll render it myself later)` — Keep everything as is; you can render later with the command shown above.

- If the owner chooses **Render video and run QA now**: run `npm run video -- videos/<channel>/<slug>/script.json` followed by `npm run qa -- videos/<channel>/<slug>`, then report the rendered MP4, thumbnail, `upload.txt`, and `qa_report.md` results.
- If the owner chooses **Open Remotion Studio preview first**: run `npm run video -- --preview videos/<channel>/<slug>/script.json`.
- If the owner chooses **Stop here**: finish cleanly.
- If `npm run video` exits **4**, the channel's ElevenLabs voice would spend credits: show that list to the owner and ask with `AskUserQuestion` ("Spend ElevenLabs credits on these scenes?": `Yes, voice them` — Record these scenes with ElevenLabs; this uses paid credits. / `No, stop` — Don't spend anything; the render stops here.). Only on yes, re-run the same command with `--spend-credits`. Never add `--spend-credits` without asking, and never add `--force` on an ElevenLabs video unless the owner asks.
