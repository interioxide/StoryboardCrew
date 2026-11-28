# Multi-Channel Support — Design

Date: 2026-11-28 · Status: draft for owner approval

## Intent

The project should run several independent YouTube/TikTok channels (e.g. an English one and a Tagalog one) from one codebase. Today switching language means prefixing every command with `CHANNEL_CONFIG=config/channel.tl.json`, and forgetting it silently gives a Tagalog script the English voice, logo and outro. The goal: **pick the channel once, when the video is started, and have every step follow it with no extra typing.**

## Goals

- Each channel is a fully independent brand with its own copy of: `channel.json` (name, mascot, voice, limits, palette), logo, `style_bible.yaml`, `pronunciation.yaml`, and host look (`host.json`). Nothing is inherited between channels.
- A video remembers its channel; validate, measure-hook, render, check-scenes and QA all read it from the video.
- A **default channel** is used whenever a video doesn't name one.
- A new **`/new-channel`** command scaffolds a channel.
- `/make-video` and `/new-short` ask which channel (default pre-selected).

## Non-goals

- Per-channel animation engine: `config/rig.json`, `config/expressions.yaml`, `config/poses.yaml`, `config/templates.json` stay shared. The host is the same puppet everywhere.
- A different kind of host character (new body, face construction, art). Out of scope.
- New host look knobs the puppet doesn't already support (e.g. eyewear, new hairstyles). Out of scope; `host.json` only uses existing `CharacterSpec` fields.
- Moving video folders. Videos stay at `videos/<slug>/`.
- Making Edge TTS offline. (Known: Tagalog voice needs network at render time; unchanged by this work.)

## Anti-goals (failure even if it "works")

- Any path where a video renders with a channel other than the one it was started with, without an explicit error.
- A command that silently falls back to the default channel when the video *did* name a channel that can't be found.
- Duplicated or drifting engine files per channel.

## Constraints

- `remotion/` stays free of Node imports; it keeps receiving style-bible tokens and logo filename via the render plan (no change to that contract).
- Free/OSS/CPU-only; no new dependencies expected.
- Existing videos (`how-ferdinand-magellan-circumnavigated-the-world`, `voyager-1-interesting-facts`) have no channel field and must keep validating/rendering as the default channel.
- `npm run typecheck` and `npm test` must pass.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Video records its channel id (`script.json.channel`, and `Channel:` in `brief.md` before `script.json` exists). One resolver maps id → channel folder; every CLI and agent uses it. | Touches every config load site and agent doc once; afterwards wrong-channel renders are impossible and command paths don't change. |
| B | Keep `CHANNEL_CONFIG`, set it via a wrapper script that reads `script.json`. | Less code, but logo/style/pronunciation/host each need their own variable, and running a command directly falls back silently — the current pain. |
| C | Folder decides channel: `channels/<id>/videos/<slug>/`. | Every typed path changes, existing videos must move, `.gitignore`/QA paths shift, moving a video between channels means moving files. |

Owner picked **A** because the channel follows the video everywhere without extra steps and today's paths stay the same.

## Design (decided)

### Channel folder layout

```
channels/
  index.json                 { "default": "wizzy-en" }
  wizzy-en/
    channel.json             (from config/channel.json)
    logo.png                 (from logo/logo.png)
    style_bible.yaml         (from config/style_bible.yaml)
    pronunciation.yaml       (from config/pronunciation.yaml)
    host.json
  wizzy-tl/
    channel.json             (from config/channel.tl.json)
    logo.png                 (copy of current logo)
    style_bible.yaml         (copy)
    pronunciation.yaml       (copy; Tagalog entries go here over time)
    host.json
```

Channel id: lowercase kebab-case, `^[a-z0-9][a-z0-9-]*$`, equals its folder name.

The old files `config/channel.json`, `config/channel.tl.json`, `config/style_bible.yaml`, `config/pronunciation.yaml`, `logo/logo.png` are **moved** (not kept alongside), so there is exactly one copy of each.

### `host.json`

The host's look, applied to the host character wherever a scene includes the host. Today nothing marks which character is the host (role `narrator` is also used for other people), so `CharacterSpec` gains an optional `host: true` flag; scene-director sets it on the host only, and `host.json` applies only to flagged characters. Fields are a subset of existing `CharacterSpec`:

```json
{ "label": "Pip", "costume": "casual", "palette": { "skin": "#...", "hair": "#...", "outfit": "#..." } }
```

Scene-level values on the host character still win over `host.json` (so a scene can put the host in an era costume). Validated with zod; unknown keys rejected.

### Resolver (new `src/config/channels.ts`)

- `loadChannelIndex()` → reads `channels/index.json`, validates `default` points to an existing folder.
- `resolveChannelId(videoDir?)`: `script.json.channel` → `brief.md` `Channel: <id>` line → index default. If a named id has no folder → **error** (never fall back).
- `loadChannelBundle(id)` → `{ id, dir, channel, styleBible, pronunciation, host, logoPath | null }`, each file validated with its existing schema/loader (`ChannelSchema`, `loadStyleBible(path)`, `loadPronunciationMap(path)`).
- `CHANNEL_CONFIG` env var is removed (one way to choose a channel).

### Video records its channel

- `script.json`: new optional `channel: string` field in the zod schema. Absent = default channel.
- `brief.md`: optional `Channel: <id>` line, parsed like the existing `Duration:` line (`readBriefDuration` pattern). Written by `/make-video` as the first artifact, so the scriptwriter's `measure-hook`/`validate script.md` runs already know the channel.
- `validate` errors if `script.json.channel` and `brief.md` `Channel:` disagree.
- Existing `voice` vs channel `voice.id` check stays (now against the resolved channel).

### CLI changes (every load site)

| CLI | Change |
|---|---|
| `validate` | resolve channel from the video dir; use its `channel.json` |
| `measure-hook` | `--full <script.md>` resolves from that file's dir; plain-text mode takes `--channel <id>`, else default |
| `video` | resolve channel; use its channel, style bible, pronunciation, host, logo (replaces hardcoded `logo/logo.png` at `src/cli/video.ts:204`) |
| `check-scenes` | same; replaces hardcoded `logo/` at `src/cli/check-scenes.ts:38` |
| `qa` | resolve channel; use its style bible |

Each CLI prints `channel: <id>` as its first log line so the owner can see which one is active.

### Commands and agents

- **`/make-video`, `/new-short`**: ask "Which channel?" via `AskUserQuestion`, listing channels from `channels/`, default first and marked. Option labels show `channel.name — <language> (<id>)` from each `channel.json`. Asked on every new video; skipped only if one channel exists, `--channel <id>` was passed, or `--resume <slug>` (channel read from the video). Write `Channel:` to `brief.md`; tell each subagent the channel folder path (`channels/<id>/`).
- **Coordinator skill** `.agents/skills/make-video/SKILL.md`: same changes; every subagent prompt that names `config/channel.json` names `channels/<id>/channel.json`, and the "config is invalid" stop rule names the channel file.
- **Agents** (`researcher`, `scriptwriter`, `scene-director`, `art-director`, `illustrator`, `publisher`, `audio-engineer`, `animator`, `motion-graphics`, `qa-reviewer`, `scene-reviewer`): replace `config/channel.json` / `config/style_bible.yaml` / `config/pronunciation.yaml` references with "the channel folder given in your task (`channels/<id>/…`)". `scene-director` writes `"channel": "<id>"` into `script.json` and applies `host.json` to host characters.
- **`/new-channel`** (new `.claude/commands/new-channel.md`): asks via `AskUserQuestion` for id, name, tagline, audience, language (`en`/`tl`), mascot (name, personality, speaking style, catchphrases), voice (Kokoro voice id for `en`; Edge TTS id for `tl`), logo file path, host look, and whether to make it the default. Copies `style_bible.yaml` and `pronunciation.yaml` from the current default channel as a starting point, writes the folder, logs the logo in `assets/LICENSES.csv` if it's an imported asset, then runs a new `npm run validate-channel -- <id>`.
- **New script `validate-channel`**: loads the bundle for an id (or all channels) and reports schema errors.

### Docs

Update `CLAUDE.md`, `AGENTS.md` (kept in sync), `README.md`, `docs/STYLE_GUIDE.md`, `docs/CHARACTER_BIBLE.md`, `docs/THUMBNAIL_GUIDE.md` to say "the channel's `style_bible.yaml` (`channels/<id>/`)" instead of `config/style_bible.yaml`. Old specs/plans under `docs/superpowers/` are historical and left as-is.

### Tests

- Existing tests that read `config/channel.json` / `config/style_bible.yaml` / `config/pronunciation.yaml` point at `channels/wizzy-en/…`.
- `tests/agents/agent-files.test.ts` assertions on `config/style_bible.yaml` in CLAUDE.md/AGENTS.md updated to the new wording.
- New tests: resolver precedence (script.json → brief.md → default), unknown id errors, brief/script mismatch error, `host.json` merge (scene overrides win), every folder under `channels/` passes `validate-channel`, `index.json` default exists.

## Calls made by Claude (owner may override)

- Channel ids `wizzy-en` and `wizzy-tl`; default `wizzy-en`.
- Default stored in `channels/index.json`.
- Old config files are moved, not kept as fallbacks; `CHANNEL_CONFIG` env var removed.
- `Channel:` line in `brief.md` so the channel is known before `script.json` exists.
- `/new-channel` copies style bible + pronunciation from the default channel as a starting point.
- Host identified by a new optional `host: true` flag on `CharacterSpec` (no existing marker).
- Blender (3D) Python scripts read no channel config files, so they need no change.
- `wizzy-tl` starts with a copy of the current logo (owner can replace).

## Left to the builder

- Exact function names/signatures and how loaders cache per channel.
- Whether `host.json` merge lives in the render-plan builder or the scene-director step (must give the same result: scene values override).
- Ordering of the migration commits.
