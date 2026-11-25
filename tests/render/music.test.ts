import { test, expect } from "vitest";
import { pickMusic } from "../../src/render/music.js";

test("ignores non-audio files and picks deterministically", () => {
  const files = ["b.mp3", "README.md", "a track.WAV", ".DS_Store"];
  expect(pickMusic(files, "nvidia", null)).toBe(pickMusic([...files].reverse(), "nvidia", null));
  expect(["b.mp3", "a track.WAV"]).toContain(pickMusic(files, "nvidia", null));
});
test("pinned pick wins while it still exists", () => {
  expect(pickMusic(["a.mp3", "b.mp3", "c.mp3"], "nvidia", "c.mp3")).toBe("c.mp3");
  expect(pickMusic(["a.mp3"], "nvidia", "gone.mp3")).toBe("a.mp3");
});
test("no tracks → null", () => expect(pickMusic(["README.md"], "x", null)).toBeNull());
