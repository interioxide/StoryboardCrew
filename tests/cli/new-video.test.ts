import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { main } from "../../src/cli/new-video.js";
import { defaultChannelId } from "../../src/config/channels.js";
import { parseBriefPhotoHeads } from "../../src/script/checks.js";

test("--photo-heads writes PhotoHeads: on for documentary videos and omits it by default", () => {
  const root = mkdtempSync(join(tmpdir(), "new-video-"));
  const ch = defaultChannelId();
  const out: string[] = [];

  expect(main(["--photo-heads", "Jose Rizal story"], { root, today: "2026-12-21", log: s => out.push(s), err: s => out.push(s) })).toBe(0);
  const slug1 = out[0]!;
  const brief1 = readFileSync(join(root, "videos", ch, slug1, "brief.md"), "utf8");
  expect(brief1).toContain("PhotoHeads: on");
  expect(parseBriefPhotoHeads(brief1)).toBe(true);

  out.length = 0;
  expect(main(["Plain documentary"], { root, today: "2026-12-21", log: s => out.push(s), err: s => out.push(s) })).toBe(0);
  const slug2 = out[0]!;
  const brief2 = readFileSync(join(root, "videos", ch, slug2, "brief.md"), "utf8");
  expect(brief2).not.toContain("PhotoHeads:");
  expect(parseBriefPhotoHeads(brief2)).toBe(false);
});

test("--photo-heads is omitted when --fiction is set", () => {
  const root = mkdtempSync(join(tmpdir(), "new-video-fic-"));
  const ch = defaultChannelId();
  const out: string[] = [];
  expect(main(["--fiction", "--photo-heads", "Invented tale"], { root, today: "2026-12-21", log: s => out.push(s), err: s => out.push(s) })).toBe(0);
  const slug = out[0]!;
  const brief = readFileSync(join(root, "videos", ch, slug, "brief.md"), "utf8");
  expect(brief).toContain("Mode: fiction");
  expect(brief).not.toContain("PhotoHeads:");
  expect(parseBriefPhotoHeads(brief)).toBe(false);
});
