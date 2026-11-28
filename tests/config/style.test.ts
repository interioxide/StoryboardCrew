import { test, expect } from "vitest";
import { writeFileSync, mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ChannelSchema, loadChannel } from "../../src/config/channel.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";

const baseChannel = () => {
  const raw = JSON.parse(readFileSync("channels/wizzy-en/channel.json", "utf8"));
  delete raw.style;
  return raw;
};
const loadWith = (raw: unknown) => {
  const tmp = join(mkdtempSync(join(tmpdir(), "st-")), "channel.json");
  writeFileSync(tmp, JSON.stringify(raw));
  return loadChannel(tmp);
};

test("default style values match the spec", () => {
  expect(DEFAULT_STYLE).toEqual({
    palette: ["#FFD84D", "#7FD1FF", "#FF9EC7", "#9EE493", "#FFB86B", "#C7A6FF"],
    mascotColor: "#FF6B4A", textColor: "#FFFFFF", textOutline: "#1D1D1F",
    musicVolume: 0.12, sfxVolume: 0.5,
  });
});
test("missing style gets every default", () => {
  expect(ChannelSchema.parse(baseChannel()).style).toEqual(DEFAULT_STYLE);
});
test("partial style keeps given fields and defaults the rest", () => {
  const s = ChannelSchema.parse({ ...baseChannel(), style: { musicVolume: 0 } }).style;
  expect(s.musicVolume).toBe(0);
  expect(s.palette).toEqual(DEFAULT_STYLE.palette);
});
test.each([
  [{ palette: [] }, /style\.palette/],
  [{ mascotColor: "red" }, /style\.mascotColor/],
  [{ sfxVolume: 1.5 }, /style\.sfxVolume/],
])("rejects bad style %j", (style, path) => {
  expect(() => loadWith({ ...baseChannel(), style })).toThrow(path);
});
