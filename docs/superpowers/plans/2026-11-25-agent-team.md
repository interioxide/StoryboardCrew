# Agent Team Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/make-video <topic>` in Claude Code runs four project subagents (researcher → scriptwriter → owner approval → scene-director → publisher) and ends with a validated `videos/<slug>/script.json`.

**Architecture:** Agent behavior lives in Markdown (`.claude/agents/*.md`, `.claude/commands/make-video.md`). Everything deterministic (slugging, parsing `script.md`, Kokoro duration measurement, validation) is small TypeScript CLIs under `src/`, run through npm scripts that the agents call with Bash. All stage hand-offs are files in `videos/<slug>/`.

**Tech Stack:** Node 24, TypeScript run with `tsx`, `zod` for schemas, `vitest` for tests, `kokoro-js` (ONNX, CPU) for TTS, `ffprobe` (already installed with FFmpeg) for WAV duration.

**Spec:** `docs/superpowers/specs/2026-11-25-agent-team-design.md`

## Global Constraints

- Free tools only; no paid APIs, no accounts. Kokoro runs locally on CPU.
- Everything project-scoped: agents in `.claude/agents/`, command in `.claude/commands/`. Nothing under `~/.claude/`.
- No channel name, mascot name, personality or catchphrase hard-coded in any agent/command file or source file; all come from `config/channel.json`.
- Hook: a question (ends with `?`), measured 1.0–3.0 s with the channel voice. Target 6–9 words.
- Narration: 75–150 words total (hook + beats + outro); measured total ≤ 58 s.
- Scene roles: `hook` (exactly one, first), `body` (≥ 1), `outro` (0 or 1, last). Every `body` scene has ≥ 1 source; each source URL must appear in `research.md`.
- Metadata: title ≤ 70 chars; 3–5 hashtags, counting the `hashtagsAlways` ones, which must all be present; thumbnail text ≤ 4 words; description contains a `Sources:` list.
- After approval, narration is frozen; only scenes and metadata may be retried (max 2 retries per failing stage). Hook rewrite max 3 tries.
- Slug: lowercase ASCII, hyphen-separated; existing folder → append `-2`, `-3`, ….
- Starter Kokoro voice `af_heart`, speed 1.0.
- Environment note: this machine's npm cache has a permissions error (`EACCES` in `~/.npm/_cacache`). If `npm install` fails with it, ask the owner to run `! sudo chown -R $(whoami) ~/.npm` — do not run sudo yourself.

## Review Focus

1. **Malformed or missing `config/channel.json`** — a typo should fail with the field path (e.g. `mascot.narration: expected "in-character" | "narrator"`), not a stack trace. Test in Task 1.
2. **Hook punctuation variants** — `Why so few boats?"` (closing quote), trailing spaces, or a statement like "Did you know the ship sank." Expect: quote/space-tolerant question check; statement fails. Test in Task 4.
3. **Kokoro not available** (first-run model download fails, offline) — `measure-hook` must exit with code 2 and a one-line message, distinct from exit 1 (out of range), so the scriptwriter doesn't "rewrite" a hook to fix a network error. Test in Task 3.
4. **Source URL formatting drift** between `script.json` and `research.md` (`https://x.org/a/` vs `https://x.org/a`, `#fragment`, `http` vs `https`) — should match after normalization, not fail. Test in Task 4.
5. **Owner hand-edits `script.md` after approval** — `validate` on `script.json` must report "scene narration differs from approved script.md" rather than pass. Test in Task 4.

---

## File Structure

```
package.json, tsconfig.json, vitest.config.ts, .gitignore
config/channel.json            # channel + mascot + voice + limits (placeholders)
config/templates.json          # allowed templates, loose prop hints
src/config/channel.ts          # zod schema + loadChannel
src/config/templates.ts        # zod schema + loadTemplates
src/video/slug.ts              # slugify + uniqueSlug
src/cli/new-video.ts           # creates videos/<slug>/brief.md, prints slug
src/script/scriptMd.ts         # parse/serialize the script.md format
src/script/scriptJson.ts       # zod schema for script.json
src/script/urls.ts             # normalizeUrl
src/script/checks.ts           # checkScriptMd, checkScriptJson → string[]
src/cli/validate.ts            # npm run validate <script.md|script.json>
src/tts/synthesize.ts          # Synthesizer interface + kokoro implementation
src/tts/duration.ts            # wavSeconds via ffprobe
src/tts/measure.ts             # measureText, measureScript
src/cli/measure-hook.ts        # npm run measure-hook
.claude/agents/{researcher,scriptwriter,scene-director,publisher}.md
.claude/commands/make-video.md
tests/**                       # mirrors src
tests/fixtures/video-ok/{research.md,script.md,script.json}
```

### `script.md` format (fixed here; parsed by code, written by the scriptwriter)

```markdown
# Script: <topic>

Status: draft            ← coordinator changes to "approved"

## Hook
Why did the Titanic carry so few lifeboats?

## Beats
### b1
In 1912, the law didn't count passengers. It counted the ship's weight.
Sources: https://example.org/a, https://example.org/b

### b2
...

## Outro
Follow for one more fact tomorrow.

## Checks
hookSeconds: 2.64
narrationSeconds: 41.20
words: 112
```

---

### Task 1: Project scaffold and config loading

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `config/channel.json`, `config/templates.json`, `src/config/channel.ts`, `src/config/templates.ts`
- Test: `tests/config/channel.test.ts`, `tests/config/templates.test.ts`

**Interfaces:**
- Produces:
  - `type ChannelConfig` (zod-inferred, shape exactly as the spec's `channel.json` example: `channel{name,tagline,audience,outroLine,hashtagsAlways[]}`, `mascot{name,personality,speakingStyle,narration:"in-character"|"narrator",catchphrases[],avoid[],poses[]}`, `voice{engine:"kokoro",id,speed}`, `limits{hookSeconds:[min,max],narrationMaxSeconds,words:[min,max]}`)
  - `loadChannel(path = "config/channel.json"): ChannelConfig` — throws `ConfigError` whose message lists each `path: problem`
  - `type TemplatesConfig = { templates: { name: string; description: string; propsHint: Record<string,string> }[] }`, `loadTemplates(path = "config/templates.json"): TemplatesConfig`
  - `class ConfigError extends Error`
  - npm scripts: `test` (`vitest run`), `validate`, `measure-hook`, `new-video` (each `tsx src/cli/<name>.ts`)

- [ ] **Step 1:** `npm init -y`, set `"type": "module"`, install dev deps `typescript tsx vitest @types/node` and deps `zod kokoro-js`. Add the four npm scripts. `.gitignore`: `node_modules/`, `.cache/`, `*.wav`.
- [ ] **Step 2:** Write `config/channel.json` with the spec's placeholder values verbatim; `config/templates.json` with the nine templates (`title-card`, `character-bullets`, `comparison-split`, `stat-pop`, `call-to-action`, `timeline`, `map-pin`, `did-you-know`, `then-vs-now`), each with a one-line description and a loose `propsHint`.
- [ ] **Step 3: Write failing tests**

```ts
test("loads the shipped channel.json", () => {
  const c = loadChannel();
  expect(c.voice.id).toBe("af_heart");
  expect(c.limits.hookSeconds).toEqual([1.0, 3.0]);
  expect(c.limits.narrationMaxSeconds).toBe(58);
  expect(c.mascot.poses).toEqual(["idle", "talking", "pointing", "surprised"]);
});
test("bad narration mode names the field", () => {
  // write temp file with mascot.narration = "robot"
  expect(() => loadChannel(tmp)).toThrow(/mascot\.narration/);
});
test("missing file says which file", () => {
  expect(() => loadChannel("nope.json")).toThrow(/nope\.json/);
});
test("loads nine templates", () => {
  expect(loadTemplates().templates.map(t => t.name)).toHaveLength(9);
});
```

- [ ] **Step 4:** Run `npm test` → FAIL (modules missing).
- [ ] **Step 5:** Implement the schemas and loaders (zod `safeParse`, format issues as `issue.path.join(".") + ": " + issue.message`). `hookSeconds` / `words` are `[number, number]` tuples with min ≤ max.
- [ ] **Step 6:** Run `npm test` → PASS.
- [ ] **Step 7:** Commit `feat: project scaffold and channel/templates config`.

### Task 2: Slugs and `new-video`

**Files:**
- Create: `src/video/slug.ts`, `src/cli/new-video.ts`
- Test: `tests/video/slug.test.ts`

**Interfaces:**
- Produces:
  - `slugify(topic: string): string`
  - `uniqueSlug(base: string, exists: (slug: string) => boolean): string`
  - CLI `npm run new-video -- "<topic>"` → creates `videos/<slug>/brief.md` containing `# Brief\n\nTopic: <topic>\nDate: <YYYY-MM-DD>\n`, prints only the slug on stdout. Exit 1 with message if topic empty or slug empty after cleaning.

- [ ] **Step 1: Failing tests**

```ts
expect(slugify("The Great Fire of London!")).toBe("the-great-fire-of-london");
expect(slugify("  Café   Society & Coffee ")).toBe("cafe-society-coffee");
expect(slugify("Why did the Titanic sink?")).toBe("why-did-the-titanic-sink");
expect(slugify("Ancient Rome: the first 1,000 years")).toBe("ancient-rome-the-first-1000-years");
expect(uniqueSlug("titanic", s => ["titanic", "titanic-2"].includes(s))).toBe("titanic-3");
expect(uniqueSlug("titanic", () => false)).toBe("titanic");
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement: NFKD normalize, strip combining marks, drop apostrophes and commas, non-alphanumerics → `-`, collapse, trim, cap at 60 chars on a hyphen boundary.
- [ ] **Step 4:** Run → PASS. Manually: `npm run new-video -- "Test topic"` prints `test-topic`, file exists; delete it.
- [ ] **Step 5:** Commit `feat: slug helper and new-video command`.

### Task 3: Kokoro measurement and `measure-hook`

**Files:**
- Create: `src/tts/synthesize.ts`, `src/tts/duration.ts`, `src/tts/measure.ts`, `src/cli/measure-hook.ts`, `src/script/scriptMd.ts` (parser only — needed for `--full`)
- Test: `tests/tts/measure.test.ts`, `tests/script/scriptMd.test.ts`, `tests/tts/kokoro.e2e.test.ts`

**Interfaces:**
- Consumes: `loadChannel` (Task 1).
- Produces:
  - `interface Synthesizer { toWav(text: string, outPath: string): Promise<void> }`
  - `createKokoroSynthesizer(voice: ChannelConfig["voice"]): Synthesizer` — uses `KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" })`, caches the model instance; model files cache under `.cache/` (gitignored).
  - `class TtsUnavailableError extends Error`
  - `wavSeconds(path: string): Promise<number>` — `ffprobe -v error -show_entries format=duration -of csv=p=0`
  - `measureText(text: string, synth: Synthesizer, seconds = wavSeconds): Promise<number>` — temp WAV in `os.tmpdir()`, deleted afterwards
  - `type ParsedScript = { topic: string; status: "draft" | "approved"; hook: string; beats: { id: string; text: string; sources: string[] }[]; outro: string | null; checks: Record<string, number> }`
  - `parseScriptMd(md: string): ParsedScript` — throws `ScriptFormatError` naming the missing section
  - `narrationParts(s: ParsedScript): string[]` → `[hook, ...beats.text, outro?]`
  - `measureScript(s: ParsedScript, synth, seconds?): Promise<{ hookSeconds: number; narrationSeconds: number }>` — sum of per-part durations
  - CLI:
    - `npm run measure-hook -- "<text>"` → prints `2.64`; exit 0 in range, 1 out of range (stderr: `hook is 3.41 s; limit 1.0–3.0 s`), 2 on `TtsUnavailableError` (stderr: `Kokoro unavailable: <reason>`).
    - `npm run measure-hook -- --full <path/script.md>` → prints `hookSeconds: x` and `narrationSeconds: y`; exit 1 if either is out of range, 2 if TTS unavailable.

- [ ] **Step 1: Failing tests** (fake synthesizer + fake `seconds`, no real Kokoro)

```ts
test("parses the fixture script.md", () => {
  const s = parseScriptMd(read("tests/fixtures/video-ok/script.md"));
  expect(s.status).toBe("draft");
  expect(s.hook.endsWith("?")).toBe(true);
  expect(s.beats[0]).toMatchObject({ id: "b1", sources: [expect.stringMatching(/^https:/)] });
  expect(s.checks.hookSeconds).toBeCloseTo(2.64);
});
test("missing Hook section is named", () => {
  expect(() => parseScriptMd("# Script: x\n\nStatus: draft\n\n## Beats\n")).toThrow(/Hook/);
});
test("measureScript sums parts", async () => {
  const secs = vi.fn().mockResolvedValueOnce(2.5).mockResolvedValue(10);
  // fixture has hook + 3 beats + outro
  expect(await measureScript(parsed, fakeSynth, secs)).toEqual({ hookSeconds: 2.5, narrationSeconds: 42.5 });
});
test("CLI exits 2 when TTS unavailable", ...); // run main() with a synth that throws TtsUnavailableError; expect exit code 2
```

Write `tests/fixtures/video-ok/script.md` (hook + 3 beats + outro, ~90 words, Checks section) and matching `research.md` now; `script.json` comes in Task 4.

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Export the CLI as `main(argv, deps): Promise<number>` so tests inject the synthesizer; the bin file calls `process.exit(await main(process.argv.slice(2), realDeps))`. Wrap any Kokoro load/generate error in `TtsUnavailableError`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** E2E test `kokoro.e2e.test.ts`, skipped unless `KOKORO_E2E=1`: real synth measures "Why did the Titanic carry so few lifeboats?" → between 1.0 and 3.5. Run `KOKORO_E2E=1 npm test -- kokoro` once (first run downloads the model). Record the measured number in the commit message.
- [ ] **Step 6:** Commit `feat: kokoro duration measurement and measure-hook CLI`.

### Task 4: `script.json` schema and validation

**Files:**
- Create: `src/script/scriptJson.ts`, `src/script/urls.ts`, `src/script/checks.ts`, `src/cli/validate.ts`, `tests/fixtures/video-ok/script.json`
- Test: `tests/script/checks.test.ts`, `tests/script/urls.test.ts`

**Interfaces:**
- Consumes: `ChannelConfig`, `TemplatesConfig`, `parseScriptMd`, `narrationParts`.
- Produces:
  - `ScriptJson` zod schema matching the spec example plus `narrationSeconds: number`; `scenes[].role: "hook"|"body"|"outro"`, `sources?: string[]`, `templateProps: Record<string, unknown>`.
  - `normalizeUrl(u: string): string` — lowercase host, `http`→`https`, drop fragment and trailing slash.
  - `isQuestion(text: string): boolean` — trim, strip trailing quotes/brackets, ends with `?`.
  - `countWords(parts: string[]): number`
  - `checkScriptMd(s: ParsedScript, ctx: { channel: ChannelConfig; researchMd: string }): string[]` — hook is a question; words within `limits.words`; `checks.hookSeconds` in `limits.hookSeconds`; `checks.narrationSeconds` ≤ `limits.narrationMaxSeconds`; every beat has ≥ 1 source; every source in research.md (normalized).
  - `checkScriptJson(j: unknown, ctx: { channel; templates; scriptMd: ParsedScript; researchMd: string }): string[]` — zod shape; scene 1 role `hook` and narration === `hook.text`; exactly one hook; outro only last; `hook.text` is question; `hook.measuredSeconds` === `scriptMd.checks.hookSeconds` and in range; `narrationSeconds` ≤ limit; templates and poses exist; every body scene has ≥ 1 source, each found in research.md; joined scene narrations (whitespace-normalized) === joined `narrationParts(scriptMd)` else `"scene narration differs from approved script.md"`; `scriptMd.status === "approved"`; title ≤ 70; hashtags 3–5 and include every `hashtagsAlways`; thumbnailText ≤ 4 words; description contains `Sources:`.
  - CLI `npm run validate -- <path>`: `.md` → `checkScriptMd`, `.json` → `checkScriptJson` (reads sibling `script.md` and `research.md`). Prints `OK` or one error per line; exit 0 / 1.

- [ ] **Step 1: Failing tests** — each starts from the fixture and breaks one thing:

```ts
test("fixture passes", () => expect(checkScriptJson(okJson, ctx)).toEqual([]));
test("statement hook fails", () => expect(errs({ hook: "Did you know the ship sank." })).toContainEqual(expect.stringMatching(/question/)));
test('hook with closing quote passes', () => expect(isQuestion('Why so few boats?"')).toBe(true));
test("hook 3.4 s fails", ...);           // /hook.*3\.4/
test("narration 59 s fails", ...);       // /58/
test("body scene without sources fails", ...);
test("source not in research.md fails", ...);
test("trailing slash / fragment / http still matches", () => {
  expect(normalizeUrl("http://Example.org/a/#x")).toBe(normalizeUrl("https://example.org/a"));
});
test("hand-edited script.md after approval fails", ...); // change b2 text in parsed md → /differs from approved script.md/
test("draft script.md fails json validation", ...);        // /approved/
test("unknown template / pose fails", ...);
test("missing #shorts hashtag fails", ...);
test("74 words fails, 151 words fails", ...);              // checkScriptMd
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Write the fixture `script.json` to pass (fixture `script.md` gets `Status: approved` in a copy used by JSON tests).
- [ ] **Step 4:** Run → PASS. `npm run validate -- tests/fixtures/video-ok/script.json` → `OK`.
- [ ] **Step 5:** Commit `feat: script.json schema and validate CLI`.

### Task 5: Agents and `/make-video` command

**Files:**
- Create: `.claude/agents/researcher.md`, `.claude/agents/scriptwriter.md`, `.claude/agents/scene-director.md`, `.claude/agents/publisher.md`, `.claude/commands/make-video.md`
- Test: `tests/agents/agent-files.test.ts`

**Interfaces:**
- Consumes: `npm run new-video`, `npm run measure-hook`, `npm run validate`, the `script.md` format above, `config/channel.json`, `config/templates.json`.
- Produces: the user-facing `/make-video "<topic>"` and `/make-video --resume <slug>`.

Agent prompt content = the spec's "The agents" section for each agent (inputs, job, output, rules), plus:
- **researcher** (tools `WebSearch, WebFetch, Read, Write`): writes `research.md` with an `## Angle`, `## Facts` (each `F1…` with URL(s) and confidence), `## Conflicts`, `## Hook ideas`.
- **scriptwriter** (tools `Read, Write, Glob, Bash`): reads `config/channel.json` and writes in the mascot's voice when `mascot.narration` is `in-character`, neutral otherwise; ≤ 1 catchphrase; outro uses `channel.outroLine` or a variant; reads the last 3 `videos/*/script.md`; writes `script.md` in the exact format above with `Status: draft`; runs `npm run measure-hook -- "<hook>"` (rewrite on exit 1, max 3; on exit 2 stop and report), then `npm run measure-hook -- --full`, writes Checks, then `npm run validate -- <script.md>` and fixes until `OK`. Bash is allowed only for these npm scripts — say so in the prompt.
- **scene-director** (tools `Read, Write`): writes `script.json` with `version, slug, topic, format: "short-9x16", voice: channel.voice.id, hook{text, measuredSeconds}, narrationSeconds, scenes`; copies numbers from Checks; narration copied verbatim.
- **publisher** (tools `Read, Write`): adds `metadata` to `script.json`, tone from `channel` and `mascot`.
- **make-video.md** (coordinator): steps 1–8 from the spec flow. Approval loop: show `script.md` hook, beats and checks; on "approve" set `Status: approved`; anything else → scriptwriter revises. Resume: `brief.md` only → researcher; `research.md` → scriptwriter; `script.md` draft → approval; approved, no `script.json` → scene-director; `script.json` without `metadata` → publisher; then validate. Post-approval validate failures: scene errors → scene-director, metadata errors → publisher (max 2 each); narration errors → show owner and return to approval. Never writes script content itself. Final line: `Run: npm run video videos/<slug>/script.json`.

- [ ] **Step 1: Failing test**

```ts
const agents = ["researcher", "scriptwriter", "scene-director", "publisher"];
test.each(agents)("%s has name, description, tools frontmatter", a => {
  const fm = frontmatter(read(`.claude/agents/${a}.md`));
  expect(fm.name).toBe(a);
  expect(fm.description.length).toBeGreaterThan(20);
  expect(fm.tools).toBeTruthy();
});
test("no hard-coded channel identity", () => {
  const ch = loadChannel();
  for (const f of [...agents.map(a => `.claude/agents/${a}.md`), ".claude/commands/make-video.md"]) {
    const t = read(f);
    for (const s of [ch.channel.name, ch.mascot.name, ch.channel.tagline, ...ch.mascot.catchphrases]) expect(t).not.toContain(s);
  }
});
test("command references every agent and npm script", () => {
  const t = read(".claude/commands/make-video.md");
  for (const s of [...agents, "new-video", "measure-hook", "validate", "--resume"]) expect(t).toContain(s);
});
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Write the five files.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: project agents and /make-video command`.

### Task 6: End-to-end run with the owner

**Files:** none new (may adjust prompts from Task 5).

- [ ] **Step 1:** Ask the owner to restart Claude Code in this folder (so the agents and command load), then run `/make-video "the Great Fire of London"`.
- [ ] **Step 2:** Verify: `videos/the-great-fire-of-london/` has `brief.md`, `research.md`, `script.md`; the run stops for approval; hook is a question with `hookSeconds` 1.0–3.0.
- [ ] **Step 3:** Owner replies with one revision request, then "approve". Verify the revision was applied and `Status: approved`.
- [ ] **Step 4:** Verify the run ends with `OK` from validate and prints `Run: npm run video videos/the-great-fire-of-london/script.json`. Spot-check 3 source URLs load and support their beats.
- [ ] **Step 5:** Run two more topics; compare the three openings and structures. If they look alike, tighten the scriptwriter's variety rule.
- [ ] **Step 6:** Commit prompt fixes `fix: tune agent prompts after first runs` (do not commit `videos/` unless the owner wants examples kept).
