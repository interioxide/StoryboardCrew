import { test, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadChannel } from "../../src/config/channel.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { worldErrors } from "../../src/script/worldChecks.js";
import { WorldSchema } from "../../src/script/worldSchema.js";

const read = (p: string) => readFileSync(p, "utf8");
function frontmatter(md: string): Record<string, string> {
  const m = md.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return {};
  return Object.fromEntries(m[1].split("\n").map(l => l.match(/^(\w[\w-]*):\s*(.*)$/)).filter(Boolean).map(x => [x![1], x![2].trim()]));
}

const agents = ["researcher", "scriptwriter", "script-auditor", "art-director", "scene-director", "world-director", "visual-auditor", "scene-reviewer", "publisher"];
const SKILL = ".agents/skills/make-video/SKILL.md";
const entryPoints = [".claude/commands/make-video.md", ".agents/workflows/make-video.md"];
const expectedTools: Record<string, string[]> = {
  researcher: ["WebSearch", "WebFetch", "Read", "Write"],
  scriptwriter: ["Read", "Write", "Glob", "Bash"],
  "script-auditor": ["Read", "Write"],
  "art-director": ["Read", "Write", "Edit"],
  "scene-director": ["Read", "Write", "Edit", "Bash"],
  "world-director": ["Read", "Write", "Edit", "Bash"],
  "visual-auditor": ["WebSearch", "WebFetch", "Read", "Write"],
  "scene-reviewer": ["Read", "Write"],
  publisher: ["Read", "Write", "Edit"],
};

test.each(agents)("%s has name, description, tools frontmatter", a => {
  const fm = frontmatter(read(`.claude/agents/${a}.md`));
  expect(fm.name).toBe(a);
  expect(fm.description?.length ?? 0).toBeGreaterThan(20);
  expect(fm.tools.split(/,\s*/).sort()).toEqual([...expectedTools[a]].sort());
});

test("only the scriptwriter and the two directors may run shell commands", () => {
  for (const a of agents.filter(a => !["scriptwriter", "scene-director", "world-director"].includes(a)))
    expect(frontmatter(read(`.claude/agents/${a}.md`)).tools).not.toMatch(/Bash/);
});

test("roles that change script.json patch it instead of rewriting it", () => {
  for (const a of ["scene-director", "world-director", "art-director", "publisher"]) expect(read(`.claude/agents/${a}.md`), a).toMatch(/never write (the whole|either) file again/i);
  const sd = read(".claude/agents/scene-director.md");
  for (const s of ["npm run -s format-script", "npm run -s validate"]) expect(sd).toContain(s);
});

test("no hard-coded channel identity", () => {
  const ch = loadChannel("channels/wizzy-en/channel.json");
  const files = [...agents.map(a => `.claude/agents/${a}.md`), ...entryPoints, SKILL, "AGENTS.md"];
  for (const f of files) {
    const t = read(f);
    for (const s of [ch.channel.name, ch.channel.tagline, ch.channel.outroLine, ...ch.narrator.catchphrases])
      expect(t, `${f} contains "${s}"`).not.toContain(s);
  }
});

test("the shared make-video skill references every role file and npm script", () => {
  const t = read(SKILL);
  const fm = frontmatter(t);
  expect(fm.name).toBe("make-video");
  expect(fm.description?.length ?? 0).toBeGreaterThan(20);
  for (const s of [...agents.map(a => `.claude/agents/${a}.md`), "new-video", "measure-hook", "validate", "--resume", "Status: approved"]) expect(t).toContain(s);
});

test.each(entryPoints)("%s delegates to the shared skill", f => {
  expect(read(f)).toContain(SKILL);
});

test("Claude command passes its arguments", () => {
  expect(read(".claude/commands/make-video.md")).toContain("$ARGUMENTS");
});

test("AGENTS.md points every tool at the skill and the role files", () => {
  const t = read("AGENTS.md");
  for (const s of [SKILL, ...agents.map(a => `.claude/agents/${a}.md`), "npm test"]) expect(t).toContain(s);
});

test("scriptwriter knows the exit codes and the exact script.md sections", () => {
  const t = read(".claude/agents/scriptwriter.md");
  for (const s of ["exit code 1", "exit code 2", "## Hook", "## Beats", "### b1", "Sources:", "## Outro", "## Checks", "Status: draft"]) expect(t).toContain(s);
});

// final review #2–#4: prompts match the CLI contract
test("scriptwriter handles exit code 3, re-measures after edits, and always writes script.md", () => {
  const t = read(".claude/agents/scriptwriter.md");
  expect(t).toContain("exit code 3");
  expect(t).toMatch(/after any change to the hook, beats or outro, run step 2 again/i);
  expect(t).toMatch(/still write script\.md/i);
  expect(t).toContain("narrationHash:");
});
test("coordinator routes hook-length and script.md errors to the owner, and checks before showing", () => {
  const t = read(SKILL);
  expect(t).toMatch(/`hook is … s; limit`/);
  expect(t).toMatch(/lines starting `script\.md:`/i);
  expect(t).toMatch(/hook is over the limit/i);
  expect(t).toContain("npm run -s validate -- videos/<channel>/<slug>/script.md");
});

test("README documents rendering", () => {
  const t = read("README.md");
  for (const s of ["npm run setup-render", "npm run video -- videos/<channel>/<slug>/script.json", "--preview", "--force", "assets/music/", "assets/sfx/", "thumbnail.png", "upload.txt", "\"style\"", "Remotion"]) expect(t).toContain(s);
  expect(t).not.toMatch(/doesn't exist yet/);
});
test("AGENTS.md lists the render commands", () => {
  const t = read("AGENTS.md");
  expect(t).toContain("npm run video");
  expect(t).toContain("npm run setup-render");
  expect(t).toContain("remotion/");
});
test("assets/music has a README about monetization-safe music", () => {
  expect(read("assets/music/README.md")).toMatch(/monetiz/i);
});
test("scene-director documents unified Three.js scene3d, setPieces, follow-actor, and geoMap", () => {
  const sd = read(".claude/agents/scene-director.md");
  for (const s of ["scene3d", "setPieces", "follow-actor", "geoMap"]) expect(sd, s).toContain(s);
  const skill = read(SKILL);
  expect(skill).not.toContain("blender-artist.md");
  expect(skill).not.toContain("illustrator.md");
});

test("scriptwriter writes a dedicated Follow outro scene unless the video ends on the payoff", () => {
  const t = read(".claude/agents/scriptwriter.md");
  expect(t).toMatch(/end with a dedicated `## Outro`/i);
  expect(t).toMatch(/`Ending: payoff`[^\n]*write \*\*no\*\* `## Outro`/);
  expect(t).not.toMatch(/omit `## Outro` by default/i);
  expect(read(".claude/agents/scene-director.md")).toContain("Dedicated Follow Outro Scene");
});
test("art-director writes style-bible.md consumed by scene-director and scene-reviewer", () => {
  expect(read(".claude/agents/art-director.md")).toContain("style-bible.md");
  expect(read(".claude/agents/art-director.md")).toContain("Character Model Sheets");
  expect(read(".claude/agents/scene-director.md")).toContain("style-bible.md");
  expect(read(".claude/agents/scene-reviewer.md")).toContain("style-bible.md");
  expect(read(SKILL)).toContain("style-bible.md");
});
test("coordinator and AGENTS.md use interactive multiple-choice prompts when asking the owner", () => {
  expect(read(SKILL)).toMatch(/ask_question|AskUserQuestion/);
  expect(read("AGENTS.md")).toMatch(/ask_question|AskUserQuestion/);
});
test("CLAUDE.md, AGENTS.md, specialist agents, commands, and supporting docs stay in sync", () => {
  const ch = loadChannel("channels/wizzy-en/channel.json");
  const extraAgents = ["audio-engineer", "qa-reviewer"];
  const commands = ["render", "qa", "add-asset"];
  const docs = ["docs/HOOK_FORMULA.md", "docs/THUMBNAIL_GUIDE.md", "docs/CHARACTER_BIBLE.md", "docs/SCRIPT_SYNTAX.md", "docs/STYLE_GUIDE.md", "docs/ASSET_PIPELINE.md"];

  expect(read("CLAUDE.md")).toContain("AGENTS.md");
  expect(read("CLAUDE.md")).toContain("channels/<id>/style_bible.yaml");
  expect(read("AGENTS.md")).toContain("channels/<id>/style_bible.yaml");
  expect(read("AGENTS.md")).toContain("npm run qa");
  expect(read("AGENTS.md").split("\n").length).toBeLessThanOrEqual(150);

  for (const a of extraAgents) {
    const t = read(`.claude/agents/${a}.md`);
    const fm = frontmatter(t);
    expect(fm.name).toBe(a);
    expect(fm.description?.length ?? 0).toBeGreaterThan(20);
    for (const s of [ch.channel.name, ch.channel.tagline, ch.channel.outroLine, ...ch.narrator.catchphrases])
      expect(t, `${a} contains "${s}"`).not.toContain(s);
  }
  for (const c of commands) {
    expect(read(`.claude/commands/${c}.md`).length).toBeGreaterThan(20);
    expect(read(`.agents/workflows/${c}.md`).length).toBeGreaterThan(20);
  }
  for (const d of docs) {
    expect(read(d).length).toBeGreaterThan(100);
  }
});
test("publisher ends the description with the channel's outro line as the call to action", () => {
  expect(read(".claude/agents/publisher.md")).toMatch(/channel\.outroLine/);
});
test("scriptwriter keeps the hook as close as possible to the topic", () => {
  const t = read(".claude/agents/scriptwriter.md");
  expect(t).toMatch(/Stay as close as possible to the topic/i);
  expect(t).toMatch(/verbatim/i);
});
test("researcher, scriptwriter, scene-director, and AGENTS.md reference docs/HOOK_FORMULA.md", () => {
  for (const f of [".claude/agents/researcher.md", ".claude/agents/scriptwriter.md", ".claude/agents/scene-director.md", "AGENTS.md"]) {
    expect(read(f), `${f} missing docs/HOOK_FORMULA.md`).toContain("docs/HOOK_FORMULA.md");
  }
});
test("publisher, art-director, and AGENTS.md reference docs/THUMBNAIL_GUIDE.md", () => {
  for (const f of [".claude/agents/publisher.md", ".claude/agents/art-director.md", "AGENTS.md"]) {
    expect(read(f), `${f} missing docs/THUMBNAIL_GUIDE.md`).toContain("docs/THUMBNAIL_GUIDE.md");
  }
});

const mdFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(d => (d.isDirectory() ? mdFiles(join(dir, d.name)) : d.name.endsWith(".md") ? [join(dir, d.name)] : []));

test("agents, commands and skills never point at the old single-channel config paths", () => {
  for (const f of [...mdFiles(".claude"), ...mdFiles(".agents"), "CLAUDE.md", "AGENTS.md"])
    expect(read(f), f).not.toMatch(/config\/(channel(\.tl)?\.json|style_bible\.yaml|pronunciation\.yaml)|logo\/logo\.png|CHANNEL_CONFIG/);
});

const NEW_CHANNEL_SKILL = ".agents/skills/new-channel/SKILL.md";
test("new-channel is a shared skill that asks interactively and validates the result", () => {
  const t = read(NEW_CHANNEL_SKILL);
  expect(frontmatter(t).name).toBe("new-channel");
  expect(frontmatter(t).description?.length ?? 0).toBeGreaterThan(20);
  expect(t).toMatch(/ask_question/);
  expect(t).toMatch(/AskUserQuestion/);
  expect(t).toContain("npm run validate-channel");
  expect(t).toContain("channels/index.json");
});
test("new-channel offers Kokoro, Edge TTS and ElevenLabs voices", () => {
  const t = read(NEW_CHANNEL_SKILL);
  for (const engine of ['engine: "kokoro"', 'engine: "edge-tts"', 'engine: "elevenlabs"']) expect(t).toContain(engine);
  expect(t).toContain("ELEVENLABS_API_KEY");
  expect(t).toContain("eleven_multilingual_v2");
  expect(t).toMatch(/never (write|put) the (API )?key/i);
});
test.each([".claude/commands/new-channel.md", ".agents/workflows/new-channel.md"])("%s delegates to the new-channel skill", f => {
  expect(read(f)).toContain(NEW_CHANNEL_SKILL);
});
test("the Antigravity make-video workflow asks which channel", () => {
  expect(read(".agents/workflows/make-video.md")).toContain("Which channel");
});

test("/make-video picks the channel", () => {
  for (const f of [".claude/commands/make-video.md", SKILL]) {
    expect(read(f), f).toContain("--channel");
    expect(read(f), f).toContain("Which channel");
  }
  expect(read(SKILL)).toContain("Channel: <id>");
  expect(read(".claude/agents/scene-director.md")).toContain('"channel": "<id>"');
  expect(read(".claude/agents/scene-director.md")).not.toContain('"host": true');
});

test("every coordinator subagent prompt names the video's channel", () => {
  const prompts = read(SKILL).match(/"Slug: <slug>\.[^"]*"/g) ?? [];
  expect(prompts.length).toBeGreaterThan(5);
  for (const p of prompts) expect(p, p).toMatch(/^"Slug: <slug>\. Channel: <id> \(channels\/<id>\/\)\./);
  for (const a of ["researcher", "scriptwriter", "publisher"])
    expect(read(`.claude/agents/${a}.md`), a).toContain("`Channel:` line of `videos/<channel>/<slug>/brief.md`");
});

test("no stale single-channel paths in env example, channel files or repo docs", () => {
  const files = [".env.example", "README.md", "assets/music/README.md", ...readdirSync("channels").flatMap(id => (id.endsWith(".json") ? [] : [join("channels", id, "style_bible.yaml")]))];
  for (const f of files) expect(read(f), f).not.toMatch(/config\/(channel(\.tl)?\.json|style_bible\.yaml|pronunciation\.yaml)|logo\/logo\.png|CHANNEL_CONFIG/);
  expect(read("AGENTS.md")).not.toMatch(/`config\/`[^\n]*(style_bible|channel\.json|pronunciation)/);
});

test("make-video uses unified single mode without asking for 2D/3D mode", () => {
  expect(read(SKILL)).not.toContain("--mode <2d|3d>");
  expect(read(".claude/commands/make-video.md")).not.toContain("--mode");
  expect(read(".agents/workflows/make-video.md")).not.toContain("--mode");
});

test("make-video asks for the voice with the channel default recommended", () => {
  const t = read(SKILL);
  expect(t).toContain("Which voice should narrate this video?");
  expect(t).toMatch(/\(Recommended\)[^\n]*channel default/);
  expect(t).toContain("voiceOptions");
  expect(t).toContain("--voice <engine>:<id>");
  for (const f of [".claude/commands/make-video.md", ".agents/workflows/make-video.md"]) expect(read(f), f).toContain("Which voice");
  expect(read(".claude/agents/scriptwriter.md")).toContain("--voice");
  expect(read(NEW_CHANNEL_SKILL)).toContain("voiceOptions");
});

test("new-channel asks for the outro style and follow label", () => {
  const t = read(NEW_CHANNEL_SKILL);
  for (const s of ['"pill"', '"logo"', "followLabel"]) expect(t).toContain(s);
});

const REMOVE_CHANNEL_SKILL = ".agents/skills/remove-channel/SKILL.md";
test("remove-channel is a shared skill that checks usage and confirms before deleting", () => {
  const t = read(REMOVE_CHANNEL_SKILL);
  expect(frontmatter(t).name).toBe("remove-channel");
  expect(frontmatter(t).description?.length ?? 0).toBeGreaterThan(20);
  for (const s of ["npm run channel-usage", "npm run validate-channel", "channels/index.json", "LICENSES.csv", "AskUserQuestion", "ask_question"]) expect(t, s).toContain(s);
  expect(t).toMatch(/never delete[^\n]*without/i);
  expect(t).toContain("Never change, move or delete anything in `videos/`");
  expect(t).not.toMatch(/switch (it|a video) to another channel\b[^\n]*\bor\b[^\n]*leave it/i);
});
test.each([".claude/commands/remove-channel.md", ".agents/workflows/remove-channel.md"])("%s delegates to the remove-channel skill", f => {
  expect(read(f)).toContain(REMOVE_CHANNEL_SKILL);
});

test.each(["scriptwriter", "publisher", "scene-director"])("%s follows the Tagalog guide on tl channels", a => {
  const t = read(`.claude/agents/${a}.md`);
  expect(t).toContain("docs/TAGALOG_GUIDE.md");
  expect(t).toMatch(/"language": "tl"/);
  expect(t).toContain("warn tagalog:");
});
test("the Tagalog guide covers the common grammar slips", () => {
  const t = read("docs/TAGALOG_GUIDE.md");
  for (const s of ["ng vs nang", "rin/din", "raw/daw", "i-follow", "sa Tsina", "KWF", "Self-check"]) expect(t, s).toContain(s);
});

test("publisher drafts 3 title + thumbnail pairs in titles.md and uses the first in metadata", () => {
  const t = read(".claude/agents/publisher.md");
  expect(t).toContain("videos/<channel>/<slug>/titles.md");
  expect(t).toMatch(/3 (different )?title/i);
  expect(t).toMatch(/option 1[^\n]*metadata/i);
});
test("make-video asks the owner to pick the title before validating", () => {
  const t = read(SKILL);
  expect(t).toContain('"Which title should this video use?"');
  expect(t).toContain("titles.md");
  expect(t).toMatch(/\(Recommended\)[^\n]*option 1/i);
  expect(t).toMatch(/Chosen:/);
  // resume: metadata written but no choice recorded yet → ask for the title
  expect(t).toMatch(/titles\.md[^\n]*without[^\n]*Chosen:[^\n]*→ step 6b/);
  const step6 = t.slice(t.indexOf("## 6."), t.indexOf("## 7."));
  expect(step6).toMatch(/AskUserQuestion/);
});

test("researcher links a reference photo per real person instead of describing looks from memory", () => {
  const t = read(".claude/agents/researcher.md");
  expect(t).toContain("## Reference images");
  expect(t).toMatch(/never (describe|write)[^\n]*from memory/i);
});
test("make-video downloads reference photos after research", () => {
  const t = read(SKILL);
  expect(t).toContain("npm run -s fetch-refs -- videos/<channel>/<slug>");
});
test.each(["art-director", "scene-reviewer"])("%s looks at the reference photos in refs/", a => {
  const t = read(`.claude/agents/${a}.md`);
  expect(t).toContain("videos/<channel>/<slug>/refs/");
  expect(t).toMatch(/photo wins|never from memory/i);
});

test("make-video asks for aspect ratio and passes --format 16:9", () => {
  const t = read(SKILL);
  expect(t).toContain("Aspect ratio");
  expect(t).toContain("--format 16:9");
  expect(t).toMatch(/\(Recommended\) 180s/);
  expect(t).toMatch(/--resume[^\n]*Format:/);
  for (const f of [".claude/commands/make-video.md", ".agents/workflows/make-video.md"]) {
    expect(read(f), f).toContain("Aspect ratio");
  }
});

test.each([
  "art-director",
  "scene-director",
  "scene-reviewer",
  "qa-reviewer",
  "publisher",
])("%s carries 16:9 frame rules", a => {
  const t = read(`.claude/agents/${a}.md`);
  expect(t, `${a} missing Format:`).toContain("Format:");
  expect(t, `${a} missing 16:9`).toContain("16:9");
});

test("publisher and qa-reviewer enforce 16:9 specifics", () => {
  expect(read(".claude/agents/publisher.md")).toMatch(/16:9: no[^\n]*#shorts/i);
  expect(read(".claude/agents/qa-reviewer.md")).toMatch(/16:9[^\n]*5 s/);
});

test("visual-auditor checks what the viewer sees against opened sources, before render and on finished videos", () => {
  const t = read(".claude/agents/visual-auditor.md");
  for (const s of ["visual-audit.md", "research.md", "style-bible.md", "script.json", "render/review/stills/", "Status: PASS | FIX", "WRONG", "never edit"])
    expect(t, s).toContain(s);
  expect(t).toMatch(/already made/i);
  expect(t).toMatch(/Never accept memory as evidence/);
});
test("make-video runs the historical audit before the contact-sheet review", () => {
  const t = read(SKILL);
  expect(t).toContain("visual-audit.md");
  expect(t.indexOf("4c. Historical Audit")).toBeGreaterThan(-1);
  expect(t.indexOf("4c. Historical Audit")).toBeLessThan(t.indexOf("## 5. Contact-Sheet"));
  expect(read(".claude/commands/visual-audit.md")).toContain(".claude/agents/visual-auditor.md");
});

test("make-video angle selection lets the owner keep the original topic", () => {
  const t = read(SKILL);
  expect(t).toContain("Keep original topic");
  expect(t).toMatch(/Keep the exact original topic from brief\.md/);
  expect(t).toContain("Follow my story idea");
  expect(t).toContain("--structure story|explainer|top-n|versus|mystery|then-vs-now");
});

test("make-video shows 5-7 angles with short titles and honest scores", () => {
  const skill = read(SKILL);
  expect(skill).toContain("**5–7 candidates**");
  expect(skill).toContain("Short title");
  expect(skill).toContain("Show more angles");
  const researcher = read(".claude/agents/researcher.md");
  expect(researcher).toContain("never fewer than 5");
  expect(researcher).toContain("Short: <3–8 everyday words>");
  expect(researcher).toContain("Score honestly");
});

test("scriptwriter and script-auditor enforce plain-language anti-jargon rules", () => {
  const sw = read(".claude/agents/scriptwriter.md");
  expect(sw).toMatch(/Anti-Jargon Rule/i);
  expect(sw).toContain("## Plain Words First");
  expect(sw).toContain("Dropping the term beats explaining it.");
  expect(sw).toContain("Retell test");
  const sa = read(".claude/agents/script-auditor.md");
  expect(sa).toMatch(/Low-Jargon/i);
  expect(sa).toContain("## Easy-to-Understand Gate");
  expect(sa).toContain("## Retell test");
});

test("scriptwriter and script-auditor ban awkward phrasing and require direct, simple everyday words", () => {
  const sw = read(".claude/agents/scriptwriter.md");
  expect(sw).toMatch(/Get straight to the point/i);
  expect(sw).toMatch(/Zero awkward phrases or unnatural wording/i);
  expect(sw).toMatch(/Simple words everyone already knows/i);
  expect(sw).toMatch(/Read-aloud naturalness test/i);
  const sa = read(".claude/agents/script-auditor.md");
  expect(sa).toMatch(/Awkward phrasing or roundabout explanation/i);
  expect(sa).toMatch(/Every suggested replacement must itself use simple, natural everyday speech/i);
});

test("scriptwriter and script-auditor enforce strict chronology and ban skip-bridging", () => {
  const sw = read(".claude/agents/scriptwriter.md");
  expect(sw).toMatch(/Strict Chronological Accuracy Rule/i);
  expect(sw).toMatch(/Zero Skip-Bridging/i);
  expect(sw).toMatch(/hollow transition fillers/i);
  const sa = read(".claude/agents/script-auditor.md");
  expect(sa).toMatch(/Strict Chronological Accuracy Gate/i);
  expect(sa).toMatch(/skip-bridging/i);
  expect(sa).toContain("Chronological order & causal accuracy:");
});

test("make-video asks for overlays per video, captions-only first, and scene-director copies either value", () => {
  const skill = read(".agents/skills/make-video/SKILL.md");
  expect(skill).toContain("(Recommended) Captions only");
  expect(skill).toContain("Full overlays");
  expect(skill).toContain("always append `Overlays: <captions-only|full>`");
  expect(read(".claude/agents/scene-director.md")).toContain("(`captions-only` or `full`)");
});

test("make-video runs the audio-engineer before validating", () => {
  const t = read(SKILL);
  expect(t.indexOf("6c. Audio check")).toBeGreaterThan(-1);
  expect(t.indexOf("6c. Audio check")).toBeLessThan(t.indexOf("## 7. Validate"));
  expect(read(".claude/commands/make-video.md")).toContain("`audio-engineer`");
});

test("the world-director's example is a world the schema and the checks accept", () => {
  const t = read(".claude/agents/world-director.md");
  const example = JSON.parse(t.match(/```json\n([\s\S]*?)\n```/)![1]!.replace(/<Checks \w+>/g, "3"));
  const world = WorldSchema.parse(example.world);
  const scenes = [["s1", "Kapag naglatag ka ng troso sa ilog, may tulay ka na."], ["s2", "Pero dumaan ang mabigat na kariton. Lumundo ang troso, at nabali."]].map(([id, narration]) => ({ id, narration, role: "body" }));
  expect(worldErrors({ ...example, world, scenes, format: "short-9x16" } as never, DEFAULT_STYLE_BIBLE)).toEqual([]);
});
test("a one-take goes to the world-director only when its place changes", () => {
  expect(read(SKILL)).toMatch(/step 4w \(world-director\)/);
  expect(read(".claude/agents/scene-director.md")).toMatch(/`Shot: world`.*: stop and report/);
  for (const a of ["scriptwriter", "art-director", "scene-director", "scene-reviewer", "script-auditor"]) expect(read(`.claude/agents/${a}.md`), a).toMatch(/one shot through (several places|ordinary)/i);
  expect(read(".claude/agents/scriptwriter.md")).toContain("npm run -s world-places");
});

test("every story gets the three camera options, and the screen shape stays", () => {
  const t = read(SKILL);
  for (const o of ["`One-take`", "`One-take with a few cuts`", "`Separate scenes`", "`Shot: world`", "`Shot: places`"]) expect(t).toContain(o);
  expect(t).not.toMatch(/in vertical|becomes 9:16|No ready place fits/);
});

test("make-video knows the Characters question, where it belongs, and that it is asked", () => {
  const t = read(SKILL), at = (s: string) => { const i = t.indexOf(s); expect(i, s).toBeGreaterThan(-1); return i; };
  expect(at("**Camera** (header `Camera`")).toBeLessThan(at("**Characters** (header `Characters`"));
  // The camera comes first after the channel, then the people, then everything else.
  const order = ["Which channel is this video for?", "How should the camera move?", "Is this video about real events", "Which voice should narrate", "What should the people look like?", "How should the story be laid out?", "How long should the video be?", "How should the narrator tell it?"].map(at);
  expect(order).toEqual([...order].sort((a, b) => a - b));
  expect(at("`(Recommended) 3D characters` —")).toBeLessThan(at("`2D characters` —"));
  expect(at("`2D characters` —")).toBeLessThan(at("`2D with cutout photo heads` —"));
  at("[--characters 2d|3d] [--photo-heads]"); at("cutouts are `--characters 2d --photo-heads`");
  expect(t).not.toMatch(/header `Photo heads`|Real photo heads|Should the characters be 2D or 3D/);
  for (const f of [".claude/commands/make-video.md", ".agents/workflows/make-video.md"]) {
    const c = read(f), q = ["Which channel", "How should the camera move?", "What should the people look like?"].map(s => c.indexOf(s));
    expect(q[0], f).toBeGreaterThan(-1);
    expect(q, f).toEqual([...q].sort((a, b) => a - b));
  }
  expect(read(".claude/commands/make-video.md")).toContain("[--characters 2d|3d|cutout]");
  // The question recommends 3D, so 3D is every channel's default.
  for (const c of readdirSync("channels", { withFileTypes: true }).filter(d => d.isDirectory())) expect(/^  characters: (\w+)/m.exec(read(`channels/${c.name}/style_bible.yaml`))?.[1] === "3d", c.name).toBe(true);
  expect(t).not.toContain("SWITCHED OFF");
});

test("make-video asks about the people for one-takes too, and keeps the pick when the camera changes", () => {
  const t = read(SKILL);
  expect(t).toContain("before you ask **Characters**");
  expect(t).toContain("This video will use separate scenes instead of a one-take.");
  expect(t).toMatch(/If the owner picks one, the camera is `scenes`.*next ask what the one-take had skipped \(\*\*Target duration\*\*/);
  expect(t).toContain("works only with 3D people. Which do you prefer?");
  expect(t).toMatch(/tell the owner in one line and skip \*\*Target duration\*\*/);
  expect(t.match(/`Characters:` and `PhotoHeads:` stay as the owner chose them/g)).toHaveLength(2);
  for (const a of ["scene-director", "scene-reviewer"]) expect(read(`.claude/agents/${a}.md`), a).toMatch(/2D people.*facingMode/);
});

test("the roles know 3D people", () => {
  for (const [a, words] of Object.entries({ researcher: ["### People", "never from where the person comes from"], "art-director": ["likeness table", "uniform", "newLook", "gender"], "scene-director": ["\"gender\"", "newLook", "uniform", "warn characters:"], "visual-auditor": ["Every slot of every person"], "scene-reviewer": ["Likeness", "Poke-through", "Plain or alike"] }))
    for (const w of words) expect(read(`.claude/agents/${a}.md`), a).toContain(w);
});
