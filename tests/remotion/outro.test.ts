import { test, expect } from "vitest";
import { followLabel, resolveOutroStyle } from "../../remotion/lib/outro.js";

test("resolveOutroStyle falls back to pill when the chosen style can't be drawn", () => {
  expect(resolveOutroStyle({})).toBe("pill");
  expect(resolveOutroStyle({ outro: { style: "pill", followLabel: "Follow" } })).toBe("pill");
  expect(resolveOutroStyle({ outro: { style: "logo", followLabel: "Follow" } })).toBe("pill");
  expect(resolveOutroStyle({ outro: { style: "logo", followLabel: "Follow" }, channelLogo: "logo.png" })).toBe("logo");
  expect(resolveOutroStyle({ outro: { style: "logo", followLabel: "Follow" }, channelLogo: "logo.png", hideOutroLogo: true })).toBe("pill");
  expect(resolveOutroStyle({ outro: { style: "host", followLabel: "Follow" } })).toBe("pill");
  expect(resolveOutroStyle({ outro: { style: "host", followLabel: "Follow", host: { role: "narrator", expression: "happy", action: "celebrate", prop: "none", position: "center" } } })).toBe("host");
});
test("followLabel uses the channel's label, defaulting to Follow", () => {
  expect(followLabel({})).toBe("Follow");
  expect(followLabel({ outro: { style: "pill", followLabel: "I-follow" } })).toBe("I-follow");
});
