import { test, expect } from "vitest";
import { slugify, uniqueSlug } from "../../src/video/slug.js";
import { main } from "../../src/cli/new-video.js";
import { cpSync, mkdtempSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("slugify cleans topics", () => {
  expect(slugify("The Great Fire of London!")).toBe("the-great-fire-of-london");
  expect(slugify("  Café   Society & Coffee ")).toBe("cafe-society-coffee");
  expect(slugify("Why did the Titanic sink?")).toBe("why-did-the-titanic-sink");
  expect(slugify("Ancient Rome: the first 1,000 years")).toBe("ancient-rome-the-first-1000-years");
  expect(slugify("Earth's oldest tree")).toBe("earths-oldest-tree");
  expect(slugify("!!!")).toBe("");
});

test("slugify caps long topics on a hyphen boundary", () => {
  const s = slugify("a very long topic about the history of every single lighthouse ever built on earth");
  expect(s.length).toBeLessThanOrEqual(60);
  expect(s.endsWith("-")).toBe(false);
});

test("uniqueSlug appends a number when taken", () => {
  expect(uniqueSlug("titanic", s => ["titanic", "titanic-2"].includes(s))).toBe("titanic-3");
  expect(uniqueSlug("titanic", () => false)).toBe("titanic");
});

test("new-video creates brief.md and prints the slug", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-"));
  const out: string[] = [];
  const code = main(["The Great Fire of London"], { root, today: "2026-11-25", log: s => out.push(s), err: () => {} });
  expect(code).toBe(0);
  expect(out).toEqual(["the-great-fire-of-london"]);
  // no --channel: the default channel's folder, recorded in brief.md
  expect(readFileSync(join(root, "videos/kahit-ano-tl/the-great-fire-of-london/brief.md"), "utf8"))
    .toBe("# Brief\n\nTopic: The Great Fire of London\nChannel: kahit-ano-tl\nLook: realistic\nFinish: cinematic\nCharacters: 3d\nDate: 2026-11-25\nNames: hide-all\n");
  main(["The Great Fire of London"], { root, today: "2026-11-25", log: s => out.push(s), err: () => {} });
  expect(out[1]).toBe("the-great-fire-of-london-2");
});

test("new-video --channel records the channel in brief.md", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-"));
  const err: string[] = [];
  expect(main(["Rizal", "--channel", "wizzy-en"], { root, today: "2026-11-28", log: () => {}, err: s => err.push(s) })).toBe(0);
  expect(readFileSync(join(root, "videos/wizzy-en/rizal/brief.md"), "utf8")).toBe("# Brief\n\nTopic: Rizal\nChannel: wizzy-en\nLook: realistic\nFinish: cinematic\nCharacters: 3d\nDate: 2026-11-28\nNames: hide-all\n");
  expect(main(["Rizal", "--channel", "nope"], { root, today: "2026-11-28", log: () => {}, err: s => err.push(s) })).toBe(1);
  expect(err.join()).toContain('channel "nope" not found');
});

test("new-video --voice records the voice in brief.md", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-"));
  const err: string[] = [];
  expect(main(["Rizal", "--channel", "wizzy-en", "--voice", "edge-tts:fil-PH-BlessicaNeural"], { root, today: "2026-11-28", log: () => {}, err: s => err.push(s) })).toBe(0);
  expect(readFileSync(join(root, "videos/wizzy-en/rizal/brief.md"), "utf8")).toBe("# Brief\n\nTopic: Rizal\nChannel: wizzy-en\nVoice: edge-tts:fil-PH-BlessicaNeural\nLook: realistic\nFinish: cinematic\nCharacters: 3d\nDate: 2026-11-28\nNames: hide-all\n");
  expect(main(["Rizal", "--voice", "af_heart"], { root, today: "2026-11-28", log: () => {}, err: s => err.push(s) })).toBe(1);
  expect(err.join()).toContain("must look like <engine>:<id>");
});

test("new-video rejects an empty topic", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-"));
  const errs: string[] = [];
  expect(main(["  ?! "], { root, today: "2026-11-25", log: () => {}, err: s => errs.push(s) })).toBe(1);
  expect(errs.join()).toMatch(/topic/i);
  expect(existsSync(join(root, "videos"))).toBe(false);
});

test("new-video puts each channel's videos in videos/<channel>/, and slugs are unique per channel", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-"));
  const channelsRoot = join(root, "channels");
  for (const id of ["wizzy-en", "wizzy-tl"]) cpSync("channels/wizzy-en", join(channelsRoot, id), { recursive: true });
  writeFileSync(join(channelsRoot, "index.json"), JSON.stringify({ default: "wizzy-en" }));
  const out: string[] = [];
  const deps = { root, channelsRoot, today: "2026-11-28", log: (s: string) => out.push(s), err: () => {} };
  main(["Rizal", "--channel", "wizzy-tl"], deps);
  main(["Rizal", "--channel", "wizzy-en"], deps);
  main(["Rizal", "--channel", "wizzy-en"], deps);
  expect(out).toEqual(["rizal", "rizal", "rizal-2"]);
  expect(existsSync(join(root, "videos/wizzy-tl/rizal/brief.md"))).toBe(true);
  expect(existsSync(join(root, "videos/wizzy-en/rizal-2/brief.md"))).toBe(true);
});

test("new-video --format 16:9 records Format: 16:9; 9:16 and no flag record nothing", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-"));
  const d = (err: string[] = []) => ({ root, today: "2026-11-29", log: () => {}, err: (s: string) => err.push(s) });
  expect(main(["Wide", "--format", "16:9"], d())).toBe(0);
  expect(readFileSync(join(root, "videos/kahit-ano-tl/wide/brief.md"), "utf8")).toBe("# Brief\n\nTopic: Wide\nChannel: kahit-ano-tl\nFormat: 16:9\nLook: realistic\nFinish: cinematic\nCharacters: 3d\nDate: 2026-11-29\nNames: hide-all\n");
  expect(main(["Wider", "--format=16:9"], d())).toBe(0);
  expect(readFileSync(join(root, "videos/kahit-ano-tl/wider/brief.md"), "utf8")).toContain("Format: 16:9\n");
  expect(main(["Tall", "--format", "9:16"], d())).toBe(0);
  expect(readFileSync(join(root, "videos/kahit-ano-tl/tall/brief.md"), "utf8")).not.toContain("Format:");
  expect(main(["Plain"], d())).toBe(0);
  expect(readFileSync(join(root, "videos/kahit-ano-tl/plain/brief.md"), "utf8")).not.toContain("Format:");
  const err: string[] = [];
  expect(main(["Bad", "--format", "4:3"], d(err))).toBe(1);
  expect(err.join()).toContain("9:16|16:9");
});
