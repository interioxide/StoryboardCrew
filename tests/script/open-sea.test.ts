import { expect, test } from "vitest";
import { isMicroscopicScene } from "../../src/script/checks.js";
import { Scene3dSchema } from "../../src/script/scriptJson.js";

test("no ground over full water is an open sea, not a microscopic world", () => {
  expect(isMicroscopicScene(Scene3dSchema.parse({ ground: { kind: "none" }, water: { layout: "full" } }))).toBe(false);
  expect(isMicroscopicScene(Scene3dSchema.parse({ ground: { kind: "none" } }))).toBe(true);
});
