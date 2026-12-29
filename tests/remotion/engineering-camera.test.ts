import { describe, expect, it } from "vitest";
import { ENGINE_MOVES, engineFlight, engineMove } from "../../remotion/lib/engineering/engineCamera.js";

describe("engine camera", () => {
  it("moves without a jump between frames and stays in front of the cut face", () => {
    for (const move of ENGINE_MOVES) {
      for (let i = 1; i <= 120; i++) {
        const [a, b] = [engineFlight(move, (i - 1) / 120), engineFlight(move, i / 120)];
        expect(Math.abs(b.azimuth - a.azimuth), move).toBeLessThan(2.5);
        expect(Math.abs(b.elevation - a.elevation), move).toBeLessThan(2);
        expect(Math.abs(b.azimuth), move).toBeLessThanOrEqual(36);
      }
    }
  });

  it("follows the script's camera, and always opens on a whole motorcycle", () => {
    expect(engineMove("low-angle-push")).toBe("hero");
    expect(engineMove("orbit-left")).not.toBe(engineMove("orbit-right"));
    expect(engineMove("orbit-left", true)).toBe("opening");
    expect(engineMove(undefined)).toBe("steady");
  });
});
