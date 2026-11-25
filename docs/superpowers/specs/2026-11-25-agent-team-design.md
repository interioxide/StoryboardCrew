# Agent Team Design — Faceless Animated Explainer Channel

Date: 2026-11-25
Source brief: "Faceless Animated Explainer Channel — Project Brief" (claude.ai doc, VJHdhyDYLiTppyd2AwtQK5)
Scope: the AI agent team that turns a topic into an approved, validated `script.json`. The render pipeline (`npm run video`) is a separate, later design.

## Intent

The channel posts 1–2 short animated explainer videos a week (general facts and history, English, 9:16 first). The brief's goal is "a script file goes in and a finished MP4 comes out". This design covers the part before the script file: a team of Claude Code subagents, local to this project, that research a topic, write the narration, break it into scenes and write the upload text.

The split is deliberate:

- **Claude Code agents do the judgment work**: research, angle, hook, script, scenes, metadata. They run on the owner's existing Claude Code plan, so there is no per-token API cost (the brief forbids paid monthly plans).
- **`npm run video` does the deterministic work**: TTS, word timings, animation, FFmpeg. No AI runs at render time.

The goal for the channel is monetization, and the brief warns that uploads that look templated and mass-produced risk rejection. So real research, cited facts and an original angle per video are core requirements, not extras.

## Goals

1. Owner types `/make-video <topic>` in Claude Code inside this project and ends with a valid `videos/<slug>/script.json` ready for `npm run video`.
2. Every video opens with a **hook: a question to the viewer, 1–3 seconds of spoken audio**, measured with the real TTS voice, before any title card or logo.
3. Every factual claim in the script traces to a source URL the researcher actually opened.
4. Exactly one human checkpoint: the owner approves the script before scene breakdown. After approval the team runs straight through to `script.json`.
5. Each agent has a single job and its own instructions file, so one agent can be tuned without touching the others.

## Non-goals

- Picking topics. The owner always supplies the topic. No topic-suggestion or trend agent.
- Rendering, TTS for the full narration, animation, captions, music, FFmpeg. That is the render pipeline design.
- Uploading to YouTube / Facebook / TikTok. The publisher writes the text; posting stays manual.
- Long-form 16:9 scripts. Shorts (30–60 s) only for now; the schema should not block long-form later.
- Filipino/Taglish narration. English only (brief decision: Kokoro as the only TTS).
- Running the agents outside Claude Code (no Claude API / Agent SDK runtime).

## Anti-goals (would be a failure even if it technically works)

- Scripts that read as interchangeable template output: same opening pattern, same structure, no specific angle.
- Facts with no source, or sources the researcher did not open (search snippets are not sources).
- A hook that is a statement, a greeting, a channel intro, or longer than 3 s of audio.
- Any step that adds a recurring cost.
- Agents that are installed globally (`~/.claude/agents/`) and leak into other projects. Everything lives in this repo's `.claude/`.

## Constraints

- Machine: macOS, CPU only. Node v24, Python 3, FFmpeg already installed.
- Free tools only. Kokoro (Apache 2.0) is the TTS; one fixed voice for the channel.
- Remotion is the renderer (later design); `script.json` must be easy to read from React/TypeScript.
- Shorts target 30–60 s total narration. At roughly 150 words per minute that is about 75–150 words.
- 3 s of speech is about **6–9 words**. A hook like "Did you know the Titanic had lifeboats for only half its passengers?" (13 words) is too long; "Why did the Titanic carry so few lifeboats?" (8 words) fits.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| **A. `/make-video` slash command + four specialist subagents in `.claude/agents/`** | Each agent starts with a clean context (research clutter doesn't pollute writing); each is tuned independently; slightly more files to maintain | **Chosen by the owner** |
| B. One session following a single step-by-step skill | Simplest, a little faster; but research and writing share one context, and there are no separate agents, which is what the owner asked for | Rejected |
| C. Separate Claude sessions handing off files | Too much setup and manual switching for 1–2 videos a week | Rejected |

## What the owner decided

- Agents run in Claude Code; rendering is `npm run video` (Claude Code is not involved in rendering).
- Hook = a question to the audience, 1–3 s, first thing in the video.
- One approval: the script, before scenes. Then straight through.
- The owner always gives the topic.
- Approach A.
- Agent team is designed and built first; render pipeline is a separate design after it.
- Channel name and mascot are configurable, all in one file (`config/channel.json`).

## The design

### Flow

```
/make-video "<topic>"
   │
   ▼
coordinator (the main Claude Code session, driven by the slash command)
   │ 1. create videos/<slug>/, write brief.md (topic + date)
   ▼
researcher ──► research.md (angle, facts with source URLs)
   ▼
scriptwriter ──► script.md (hook + narration + sources per claim)
   │   └─ runs `npm run measure-hook` → rewrites hook until 1.0–3.0 s
   ▼
═══ OWNER APPROVAL ═══  coordinator shows script.md; "approve" or feedback
   │   feedback → scriptwriter revises → shown again (loop)
   ▼
scene-director ──► scenes in script.json
   ▼
publisher ──► metadata in script.json (title, description + sources, hashtags, thumbnail text)
   ▼
coordinator runs `npm run validate videos/<slug>/script.json`
   │   fail → send errors back to the agent that owns the broken part, retry (max 2), else report to owner
   ▼
Done: "Run: npm run video videos/<slug>/script.json"
```

All hand-offs are files in `videos/<slug>/`. Agents read the previous agent's file and write their own. This makes the run resumable (if the session dies, `/make-video --resume <slug>` picks up from the last file present) and lets the owner read or hand-edit any stage.

### The agents

All four live in `.claude/agents/<name>.md` (project scope). Each file has frontmatter (`name`, `description`, `tools`) and a system prompt.

**1. researcher**
- Input: `brief.md`.
- Job: search the web, open real pages, pick **one specific, original angle** (a surprising cause, a myth to correct, a little-known detail) rather than a generic overview. Collect 5–10 facts that support the angle.
- Output `research.md`: the angle in one sentence; why it's interesting; each fact with the URL(s) it came from and a confidence note; any conflicting sources flagged; 2–3 candidate hook questions.
- Rules: prefer primary sources, encyclopedias, museums, universities, reputable news; no fact without an opened source; if sources disagree, say so rather than pick silently.
- Tools: WebSearch, WebFetch, Read, Write.

**2. scriptwriter**
- Input: `research.md`, `config/channel.json`; on revision, the owner's feedback and the previous `script.md`.
- Job: write the hook and narration for a 30–60 s short.
- Output `script.md`: hook (a question, 6–9 words); narration as short beats (one or two sentences each); a closing line/call to action; under each beat, the fact IDs/URLs it relies on; total word count and estimated seconds; the measured hook duration.
- Hook check: runs `npm run measure-hook -- "<hook text>"`. If the result is outside 1.0–3.0 s, it rewrites the hook and re-measures (max 3 tries) before returning.
- Rules: plain spoken English, no greeting or channel intro before the hook, no claim that isn't in `research.md`, vary structure between videos (read the last 3 `videos/*/script.md` to avoid repeating openings and patterns).
- Tools: Read, Write, Bash (only for `measure-hook`), Glob.

**3. scene-director**
- Input: approved `script.md`, `config/templates.json`, `config/channel.json`.
- Job: split narration into scenes of about 5–10 s. Scene 1 is always the hook scene. For each scene choose a template, a character pose, and on-screen text.
- Output: writes the `hook` and `scenes` parts of `script.json`.
- Rules: only templates and poses listed in config; on-screen text is short (max ~6 words per line) and never just repeats the narration word for word; narration text is copied exactly from the approved script (no rewording after approval).
- Tools: Read, Write.

**4. publisher**
- Input: approved `script.md`, `research.md`, the partial `script.json`, `config/channel.json`.
- Job: write upload text.
- Output: writes the `metadata` part of `script.json`: title (≤ 70 chars, no clickbait that the video doesn't deliver), description (2–3 sentences + "Sources:" list of URLs used), 3–5 hashtags, thumbnail text (≤ 4 words).
- One metadata set serves YouTube Shorts, Facebook Reels and TikTok.
- Tools: Read, Write.

**coordinator** is not a separate agent file: it is the main session following `.claude/commands/make-video.md`. It creates the folder and slug, dispatches each subagent in order, runs the approval loop, runs validation and reports the final command. It never writes script content itself.

### `script.json` (draft schema — the contract with the render pipeline)

```json
{
  "version": 1,
  "slug": "titanic-lifeboats",
  "topic": "Why did the Titanic sink",
  "format": "short-9x16",
  "voice": "af_heart",
  "hook": {
    "text": "Why did the Titanic carry so few lifeboats?",
    "measuredSeconds": 2.6
  },
  "scenes": [
    {
      "id": "s1",
      "role": "hook",
      "narration": "Why did the Titanic carry so few lifeboats?",
      "template": "did-you-know",
      "pose": "surprised",
      "onScreenText": ["So few lifeboats?"],
      "templateProps": {}
    },
    {
      "id": "s2",
      "role": "body",
      "narration": "In 1912, the law didn't count passengers. It counted the ship's weight.",
      "template": "then-vs-now",
      "pose": "pointing",
      "onScreenText": ["1912 rule:", "based on tonnage"],
      "templateProps": { "left": "1912", "right": "Today" },
      "sources": ["https://..."]
    }
  ],
  "metadata": {
    "title": "...",
    "description": "...\n\nSources:\n- https://...",
    "hashtags": ["#history", "#titanic", "#shorts"],
    "thumbnailText": "Not enough boats"
  }
}
```

Fields the render pipeline will add later (durations, word timings, audio paths) are **not** in this file; the renderer computes them. Scene durations come from the TTS audio, not from the agents.

Scene roles are `hook` (exactly one, first), `body` (one or more) and `outro` (zero or one, last: the closing line / call to action). Every `body` scene must have at least one source; `hook` and `outro` are exempt. A body beat with no factual claim is not allowed: the scriptwriter folds it into a neighbouring beat or the outro.

`script.json` also carries `narrationSeconds` (measured, see below).

`npm run validate` checks: schema shape; scene 1 has `role: "hook"` and its narration equals `hook.text`; `hook.text` ends with `?`; `hook.measuredSeconds` is between 1.0 and 3.0; `narrationSeconds` ≤ 58; every `template` and `pose` exists in config (`templateProps` is only checked to be an object, see Config files); every `body` scene has ≥ 1 source and every source URL appears in `research.md`; scene narrations joined equal the approved narration in `script.md`; metadata length limits.

### What can change after approval

- All narration checks (hook is a question, hook 1.0–3.0 s, total ≤ 58 s, 75–150 words, every beat sourced) run **before** the approval stop: the scriptwriter runs them on `script.md` and fixes failures before the owner ever sees it.
- After approval, narration is frozen. The retry loop may only send work back to the scene-director (scenes) or the publisher (metadata).
- If a post-approval check fails on narration itself (e.g. the owner hand-edited `script.md`), the coordinator does not fix it silently: it shows the failure and goes back to the approval stop.

### Config files (shared by agents now and renderer later)

- `config/templates.json`: the allowed scene templates with a one-line description and a **provisional, loose** hint of the `templateProps` each might take. These props are not a binding contract yet: the render-pipeline design owns and will tighten them. For now the validator only checks the template name exists and `templateProps` is an object. Starting list from the brief: `title-card`, `character-bullets`, `comparison-split`, `stat-pop`, `call-to-action`, `timeline`, `map-pin`, `did-you-know`, `then-vs-now`.
- `config/channel.json`: **the single file that defines the channel and its mascot** (owner's decision). Changing this file rebrands every future video; no agent prompt holds a hard-coded name, personality or catchphrase. Shape:

```json
{
  "channel": {
    "name": "Curious Bits",
    "tagline": "Small facts, big stories",
    "audience": "curious teens and adults, 13+",
    "outroLine": "Follow for one more fact tomorrow.",
    "hashtagsAlways": ["#shorts", "#history"]
  },
  "mascot": {
    "name": "Pip",
    "personality": "an excitable know-it-all kid who loves surprising adults",
    "speakingStyle": "short punchy sentences, playful, never sarcastic",
    "narration": "in-character",
    "catchphrases": ["Wait, it gets better."],
    "avoid": ["slang that dates fast", "talking down to the viewer"],
    "poses": ["idle", "talking", "pointing", "surprised"]
  },
  "voice": { "engine": "kokoro", "id": "af_heart", "speed": 1.0 },
  "limits": {
    "hookSeconds": [1.0, 3.0],
    "narrationMaxSeconds": 58,
    "words": [75, 150]
  }
}
```

  Values above are placeholders the owner fills in. `mascot.narration` is `"in-character"` (mascot speaks in first person, using `personality` and `speakingStyle`) or `"narrator"` (neutral voice-over; mascot only acts on screen). Catchphrases are optional and used sparingly (at most one per video) so videos don't feel templated.

  Who reads it: **scriptwriter** (voice, personality, speaking style, outro line, limits), **scene-director** (poses), **publisher** (channel name, tagline, audience, always-on hashtags, tone), **measure-hook** and **validate** (voice, limits). The render pipeline will later read `voice` and `poses` from the same file. `validate` also checks `channel.json` itself against a schema, so a typo fails loudly before a run.

### Hook measurement (the one render-side piece in this design)

- `npm run measure-hook -- "<text>"` synthesizes the text with Kokoro using the voice in `config/channel.json`, writes a temp WAV, reads its duration with `ffprobe`, prints seconds (e.g. `2.64`), and exits non-zero if outside the limits.
- Kokoro must run locally on CPU with no account. Implementation choice (the `kokoro-js` npm package vs the Python `kokoro` package called from Node) is left to the builder; the full render pipeline will reuse whatever is chosen here.
- The render pipeline will re-synthesize the hook with the same voice and settings, so the measured length should match the final video.
- The same tool measures the whole narration: `npm run measure-hook -- --full videos/<slug>/script.md` synthesizes every beat, sums durations and fails if over 58 s (2 s margin under the 60 s Shorts limit). The scriptwriter runs it before the approval stop. This is measurement only; the WAVs are throwaway temp files, and producing final audio stays in the render pipeline.

### Project layout

```
.claude/
  agents/researcher.md
  agents/scriptwriter.md
  agents/scene-director.md
  agents/publisher.md
  commands/make-video.md
config/
  templates.json
  channel.json
scripts/
  measure-hook.(ts|js|py)
  validate.(ts|js)
  schema/script.schema.(json|ts)
videos/
  <slug>/brief.md, research.md, script.md, script.json
docs/superpowers/specs/
package.json            # scripts: measure-hook, validate (video added later)
```

## Calls I made (not confirmed by the owner)

- Hook length target expressed as 6–9 words, enforced by the real Kokoro measurement, not word count.
- Scriptwriter reads the last 3 scripts to avoid repetitive structure (addresses the mass-produced risk).
- Sources travel per beat into `script.json` and are listed in the video description.
- One metadata set for all three platforms.
- Validation retry limit: 2 per failing stage; hook rewrite limit: 3.
- Slug made from the topic (lowercase, hyphens); if the folder exists, add `-2`.
- Approval happens in chat: owner replies "approve" or with free-text feedback.
- Starter Kokoro voice `af_heart`; owner can change it in `config/channel.json`.
- Scene roles `hook` / `body` / `outro`; every body scene sourced, sources must appear in `research.md`.
- All narration checks run before approval; after approval only scenes and metadata can be retried.
- `templateProps` stay loose until the render-pipeline design.
- Full narration measured with Kokoro before approval, limit 58 s.
- `channel.json` also absorbs voice, poses and limits (one file instead of a separate style file); mascot can narrate in character or stay a silent on-screen actor; placeholder values ship until the owner fills them in.

## Left to the builder

- Exact wording of each agent's system prompt (following the rules above).
- Kokoro integration route and validation library (e.g. zod or ajv).
- Whether subagents set a specific `model` in frontmatter or inherit the session's model.
- Exact `script.md` formatting, as long as it shows hook, beats, sources, word count and measured hook length.
- How `--resume` detects the last completed stage (presence of files is enough).

## How we'll know it works

- `/make-video "the Great Fire of London"` produces a `videos/<slug>/` folder, stops once with a readable script, and after "approve" ends with a `script.json` that passes `npm run validate`.
- The hook in that file is a question and measures 1.0–3.0 s.
- Every factual beat has a source URL that loads and supports the claim (spot-check).
- Three runs on different topics produce noticeably different openings and structures.
