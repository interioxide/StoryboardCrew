# Multi-Channel Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run several independent channels from one repo; each video records its channel and every command follows it.

**Architecture:** Each channel is a folder `channels/<id>/` holding its own `channel.json`, `logo.png`, `style_bible.yaml`, `pronunciation.yaml`, `host.json`; `channels/index.json` names the default. A resolver maps a video dir → channel id (`script.json.channel` → `brief.md` `Channel:` → default) → validated bundle. All CLIs and agents use the bundle instead of fixed `config/…` paths.

**Tech Stack:** TypeScript (tsx), zod, js-yaml, vitest, Remotion (unchanged contract).

**Spec:** `docs/superpowers/specs/2026-11-28-multi-channel-design.md`

## Global Constraints

- Channel id regex: `^[a-z0-9][a-z0-9-]*$`; id equals folder name.
- Initial channels: `wizzy-en` (default, from `config/channel.json`) and `wizzy-tl` (from `config/channel.tl.json`).
- Old files are **moved** (`git mv`), not kept: `config/channel.json`, `config/channel.tl.json`, `config/style_bible.yaml`, `config/pronunciation.yaml`, `logo/logo.png`. `CHANNEL_CONFIG` env var is removed.
- Shared engine stays in `config/`: `rig.json`, `expressions.yaml`, `poses.yaml`, `templates.json`.
- A named channel id that has no folder is an **error**, never a fallback to default.
- `remotion/` gets no Node imports; render-plan contract unchanged except host look merged into `characters` before it reaches Remotion.
- No new dependencies. `npm run typecheck` and `npm test` pass at every commit. Never commit `videos/`.
- Every CLI that resolves a channel prints `channel: <id>` as its first log line.

## Review Focus

1. `brief.md` says `Channel: wizzy-tl` but `script.json` has no `channel` field yet (scene-director forgot) → resolver uses `wizzy-tl`, and `validate` reports the missing field as an error rather than passing silently. Test in Task 2.
2. `script.json.channel` typo (`wizzy-tll`) → every CLI exits with `channel "wizzy-tll" not found (channels: wizzy-en, wizzy-tl)`. Test in Task 1.
3. `channels/index.json` default points to a deleted folder → clear `ConfigError` naming the index file. Test in Task 1.
4. Channel folder missing optional files (`logo.png`, `host.json`, `pronunciation.yaml`) → bundle loads with `logoPath: null`, `host: {}`, `pronunciation: {}`; render has no watermark. Test in Task 1.
5. Rendering two videos from different channels in one process (tests, check-scenes) → `loadStyleBible` path cache returns the right file per channel. Test in Task 1.

---

### Task 1: Channel folders, index, resolver, bundle loader, `validate-channel`

**Files:**
- Move: `config/channel.json` → `channels/wizzy-en/channel.json`; `config/channel.tl.json` → `channels/wizzy-tl/channel.json`; `config/style_bible.yaml` → `channels/wizzy-en/style_bible.yaml`; `config/pronunciation.yaml` → `channels/wizzy-en/pronunciation.yaml`; `logo/logo.png` → `channels/wizzy-en/logo.png`
- Create: copies of style bible, pronunciation, logo in `channels/wizzy-tl/`; `channels/index.json` = `{ "default": "wizzy-en" }`; `channels/wizzy-en/host.json` and `channels/wizzy-tl/host.json` = `{ "label": "Pip" }`
- Create: `src/config/channels.ts`, `src/config/host.ts`, `src/cli/validate-channel.ts`
- Modify: `src/config/channel.ts` (remove env/default path from `loadChannel`; `path` becomes required), `src/config/styleBible.ts` and `src/tts/pronunciation.ts` (keep path params; change defaults to `channels/wizzy-en/…` only if any non-CLI caller still relies on a default — prefer making `path` required and fixing callers), `package.json` (add `"validate-channel": "tsx src/cli/validate-channel.ts"`)
- Modify tests that read old paths: `tests/config/*.test.ts`, `tests/qa/validate.test.ts`, `tests/tts/*.test.ts`, `tests/render/*.test.ts`, `tests/script/*.test.ts` → `channels/wizzy-en/…`
- Test: `tests/config/channels.test.ts`

**Interfaces:**
- Produces (`src/config/host.ts`):
  - `HostLookSchema = z.object({ label: z.string().max(28).optional(), costume: CharacterSpecSchema.shape.costume, palette: <same shape as CharacterSpec.palette> }).strict()`; `type HostLook`
  - `applyHostLook(chars: CharacterSpec[], host: HostLook): CharacterSpec[]` — for each char with `host === true`, returns `{ ...host, ...char, palette: { ...host.palette, ...char.palette } }` (scene values win); others unchanged.
- Produces (`src/config/channels.ts`):
  - `CHANNELS_DIR = "channels"`, `CHANNEL_ID_RE = /^[a-z0-9][a-z0-9-]*$/`
  - `listChannelIds(root = CHANNELS_DIR): string[]` — sorted subfolders containing `channel.json`
  - `defaultChannelId(root = CHANNELS_DIR): string` — reads `index.json`; throws `ConfigError` if missing/invalid or folder absent
  - `readBriefChannel(briefMd: string | undefined): string | undefined` — matches `/^Channel:\s*([a-z0-9][a-z0-9-]*)\s*$/im`
  - `resolveChannelId(videoDir?: string, root = CHANNELS_DIR): string` — `script.json.channel` → brief `Channel:` → default; named id not in `listChannelIds` throws `ConfigError('channel "<id>" not found (channels: a, b)')`
  - `type ChannelBundle = { id: string; dir: string; channel: ChannelConfig; styleBible: StyleBible; pronunciation: PronunciationMap; host: HostLook; logoPath: string | null }`
  - `loadChannelBundle(id: string, root = CHANNELS_DIR): ChannelBundle` — missing `host.json` → `{}`, missing `logo.png` → `null`, missing pronunciation → `{}`; missing `channel.json` or `style_bible.yaml` → `ConfigError`
- `CharacterSpec` gains `host: z.boolean().optional()` in `src/script/scriptJson.ts` (needed by `applyHostLook`).

- [ ] **Step 1:** `git mv` the five files; create the `wizzy-tl` copies, `index.json`, two `host.json`. Commit nothing yet.
- [ ] **Step 2: Write failing tests** in `tests/config/channels.test.ts` using a temp root (`mkdtempSync`) built per test:
  - `listChannelIds` returns `["wizzy-en","wizzy-tl"]` for the real `channels/`
  - `defaultChannelId()` === `"wizzy-en"`; index pointing at missing folder throws matching `/index\.json/`
  - `resolveChannelId(dir)` precedence: script.json `channel` beats brief; brief beats default; neither → default; `undefined` dir → default
  - unknown id in script.json throws `channel "wizzy-tll" not found (channels: wizzy-en, wizzy-tl)`
  - `readBriefChannel("Duration: 45s\nChannel: wizzy-tl\n")` === `"wizzy-tl"`
  - `loadChannelBundle("wizzy-tl").channel.voice.engine` === `"edge-tts"`; `.logoPath` ends with `channels/wizzy-tl/logo.png`
  - temp channel without logo/host/pronunciation → `logoPath === null`, `host` `{}`, `pronunciation` `{}`
  - two temp channels with different `style_bible.yaml` colors loaded back-to-back return different values (cache keyed by path)
  - `applyHostLook([{role:"narrator",host:true,palette:{hair:"#111111"}}], {costume:"suit",palette:{hair:"#222222",skin:"#333333"}})` → costume `suit`, hair `#111111`, skin `#333333`; char without `host` unchanged
  - every id in `listChannelIds()` passes `loadChannelBundle` (guards future channels)
- [ ] **Step 3:** Run `npx vitest run tests/config/channels.test.ts` → FAIL (module not found).
- [ ] **Step 4:** Implement `src/config/host.ts`, `src/config/channels.ts`, `host` flag on `CharacterSpec`, `loadChannel(path)` without env fallback. Update all old-path tests.
- [ ] **Step 5:** Implement `src/cli/validate-channel.ts`: `npm run validate-channel [-- <id>]` loads one or all bundles, prints `OK <id>` or the error, exit 0/1. Add a test calling its exported `main(argv, deps)` for an unknown id → exit 1.
- [ ] **Step 6:** `npm run typecheck && npm test` → all pass (CLIs still compile because Task 1 temporarily passes `"channels/wizzy-en/channel.json"` explicitly wherever `loadChannel()` was called with no args; Tasks 2–4 replace those).
- [ ] **Step 7:** Commit `feat(channels): per-channel folders, index default, resolver and bundle loader`.

### Task 2: Video records its channel; `validate` uses it

**Files:**
- Modify: `src/script/scriptJson.ts` (add `channel: z.string().regex(CHANNEL_ID_RE).optional()` to `ScriptJsonSchema`), `src/cli/validate.ts`, `src/script/checks.ts` (voice-mismatch message says `channel "<id>"` not `channel.json`)
- Test: `tests/script/checks.test.ts`, `tests/cli/validate.test.ts` (create if absent)

**Interfaces:**
- Consumes: `resolveChannelId`, `loadChannelBundle`, `readBriefChannel`.
- Produces: `validateScriptJsonFile(path: string): string[]` (same signature) now resolves the channel from `dirname(path)`; new exported `channelConsistencyErrors(scriptChannel: string | undefined, briefChannel: string | undefined): string[]`.

- [ ] **Step 1: Failing tests:**
  - `channelConsistencyErrors("wizzy-en","wizzy-tl")` → `['script.json channel "wizzy-en" does not match brief.md Channel: wizzy-tl']`
  - `channelConsistencyErrors(undefined,"wizzy-tl")` → `['script.json is missing "channel": "wizzy-tl" (brief.md names it)']`
  - `channelConsistencyErrors(undefined,undefined)` and `("wizzy-en", undefined)` → `[]`
  - temp video dir with brief `Channel: wizzy-tl` and script.json `voice: "am_fenrir"` → errors include voice mismatch against `fil-PH-AngeloNeural`
  - existing Magellan-style script.json with no channel and no brief Channel → validated against `wizzy-en` (no new errors)
- [ ] **Step 2:** Run tests → FAIL.
- [ ] **Step 3:** Implement; `main` prints `channel: <id>` first, both `.md` and `.json` paths resolve from `dirname(path)`.
- [ ] **Step 4:** `npm run typecheck && npm test` → pass; `npm run validate -- videos/voyager-1-interesting-facts/script.json` prints `channel: wizzy-en` and its previous result.
- [ ] **Step 5:** Commit `feat(validate): scripts record their channel; validate follows it`.

### Task 3: `measure-hook` follows the channel

**Files:**
- Modify: `src/cli/measure-hook.ts` (`deps.channel` becomes `(id: string) => ChannelConfig`)
- Test: `tests/tts/measure.test.ts`

**Interfaces:**
- Consumes: `resolveChannelId`, `loadChannelBundle`.
- Produces: argv forms `--full <script.md>` (channel from that file's dir) and `[--channel <id>] <text…>` (else default).

- [ ] **Step 1: Failing tests** (fake `deps.channel` recording the id it was called with):
  - `main(["--full","<tmp>/script.md"])` with brief `Channel: wizzy-tl` → channel called with `"wizzy-tl"`
  - `main(["--channel","wizzy-tl","Hello","there"])` → `"wizzy-tl"`, measured text `"Hello there"`
  - `main(["Hello"])` → default id
  - `main(["--channel","nope","Hi"])` → exit `EXIT.BAD_INPUT`, err contains `channel "nope" not found`
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `feat(measure-hook): resolve channel from script dir or --channel`.

### Task 4: Render, check-scenes and QA use the bundle (logo, style bible, pronunciation, host)

**Files:**
- Modify: `src/cli/video.ts` (entry resolves bundle from the script path's dir; `deps.channel`, `deps.styleBible`, pronunciation, whisper language, logo all come from it; replace `resolve("logo/logo.png")` at ~line 204 with `bundle.logoPath`), `src/cli/check-scenes.ts` (bundle; `publicDir: bundle.dir` when `logoPath`), `src/cli/qa.ts` (resolve from target dir: `videos/<slug>` or the mp4's parent), `src/render/plan.ts` (`buildPlan(..., styleBible?, host?: HostLook)` → `characters: applyHostLook(s.characters ?? [], host ?? {})`)
- Test: `tests/render/video-cli.test.ts`, `tests/render/plan.test.ts` (or existing plan test file)

**Interfaces:**
- Consumes: `loadChannelBundle`, `resolveChannelId`, `applyHostLook`, `HostLook`.
- Produces: `VideoDeps` gains `bundle: ChannelBundle` (replacing `channel()`/`styleBible()` closures; adjust test fakes accordingly).

- [ ] **Step 1: Failing tests:**
  - `buildPlan` with a scene char `{role:"narrator",host:true}` and host `{costume:"suit"}` → plan scene character costume `suit`
  - video `main` with fake bundle `logoPath: null` → `plan.channelLogo` undefined; with a temp logo → `logo.png` copied into public dir
  - video `main` logs `channel: wizzy-tl` first when bundle id is `wizzy-tl`
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Whisper uses `bundle.channel.channel.language`.
- [ ] **Step 4:** `npm run typecheck && npm test` → pass. `grep -rn "logo/logo.png\|config/channel\|config/style_bible\|config/pronunciation\|CHANNEL_CONFIG" src remotion package.json` → no matches.
- [ ] **Step 5:** Manual smoke: `npm run video -- videos/voyager-1-interesting-facts/script.json --draft` renders with watermark, then `npm run qa -- videos/voyager-1-interesting-facts` passes (logs `channel: wizzy-en`).
- [ ] **Step 6:** Commit `feat(render): render, check-scenes and qa follow the video's channel`.

### Task 5: Commands, agents, `/new-channel`, docs

**Files:**
- Modify: `.agents/skills/make-video/SKILL.md`, `.claude/commands/make-video.md`, `.claude/commands/new-short.md`, `.claude/commands/render.md`, `.claude/commands/qa.md`, `.claude/commands/new-costume.md` (rig stays in `config/`; only style-bible wording), all `.claude/agents/*.md` that name `config/channel.json`, `config/style_bible.yaml` or `config/pronunciation.yaml`
- Create: `.claude/commands/new-channel.md`
- Modify docs: `CLAUDE.md`, `AGENTS.md` (in sync), `README.md`, `docs/STYLE_GUIDE.md`, `docs/CHARACTER_BIBLE.md`, `docs/THUMBNAIL_GUIDE.md`, `docs/AUDIT.md`
- Test: `tests/agents/agent-files.test.ts`

**Exact behavior to write into the files:**
- `/make-video` & `/new-short`: first question via `AskUserQuestion`: "Which channel is this video for?", options from `listChannelIds()` labelled `<channel.name> — <English|Tagalog> (<id>)`, default first with "(Default)". Skip when one channel, `--channel <id>` given, or `--resume <slug>`. Write `Channel: <id>` into `videos/<slug>/brief.md`. Every subagent prompt names `channels/<id>/` instead of `config/channel.json`; scene-director writes `"channel": "<id>"` in script.json and sets `"host": true` on the host character. `argument-hint` gains `[--channel <id>]`.
- Agents: replace fixed paths with "the channel folder named in your task (`channels/<id>/channel.json`, `…/style_bible.yaml`, `…/pronunciation.yaml`, `…/host.json`)".
- `/new-channel`: `AskUserQuestion` for id (validate regex + not existing), name, tagline, audience, language `en|tl`, mascot fields, voice (Kokoro id for en, Edge TTS id for tl — warn Edge TTS needs network), logo path, host look (costume + skin/hair/outfit hex), make default yes/no. Copy `style_bible.yaml` + `pronunciation.yaml` from the default channel; write `channel.json`, `host.json`, copy logo; log imported logo via `npm run add-asset`; update `channels/index.json` if default; finish with `npm run validate-channel -- <id>`.
- CLAUDE.md rule 2 becomes: "Read the video's channel folder (`channels/<id>/style_bible.yaml`, `channel.json`)…"; add `/new-channel` to the commands list.

- [ ] **Step 1: Failing tests** in `tests/agents/agent-files.test.ts`:
  - no file under `.claude/` or `.agents/` contains `config/channel.json`, `config/style_bible.yaml`, `config/pronunciation.yaml`
  - `CLAUDE.md` and `AGENTS.md` contain `channels/<id>/style_bible.yaml` (replaces old `config/style_bible.yaml` assertions)
  - `.claude/commands/new-channel.md` exists and contains `AskUserQuestion` and `npm run validate-channel`
  - `make-video.md` contains `--channel` and `Which channel`
- [ ] **Step 2:** Run → FAIL. **Step 3:** Edit files. **Step 4:** `npm run typecheck && npm test` → pass.
- [ ] **Step 5:** Commit `feat(commands): channel picker in make-video/new-short, /new-channel, docs`.
