/** Times the passages of a one-take and puts their doorways into the places they lead out of. */
import type { StyleBible } from "../config/styleBibleTypes.js";
import type { ScriptJson, SetPieceSpec } from "../script/scriptJson.js";
import type { ScenePlan } from "./types.js";

const DOORWAY: [number, number] = [1.7, 3.4];
const FRAME_M = 0.16;

export function planPassages(script: Pick<ScriptJson, "scenes">, scenes: ScenePlan[], cfg: StyleBible["passages"], fps: number): void {
  script.scenes.forEach(({ passage: p }, i) => {
    const now = scenes[i]!, before = scenes[i - 1];
    if (!p || !before?.scene3d || !now.scene3d) return;
    const third = (...of: ScenePlan[]) => Math.max(1, Math.floor(Math.min(...of.map(s => s.durationFrames)) / 3));
    const [w, h] = p.size ?? DOORWAY;
    now.passage = {
      through: p.through,
      ...(p.at ? { at: [p.at[0], p.at[1] + h / 2, p.at[2]] as [number, number, number], size: [w, h] as [number, number], turn: p.turn ?? 0 } : {}),
      ...(p.side ? { side: p.side } : {}),
      lead: Math.min(Math.round(cfg.lead_s * fps), third(before)),
      over: Math.min(Math.round(cfg.over_s * fps), third(before, now)),
      settle: Math.min(Math.round(cfg.settle_s * fps), third(now)),
    };
    if (p.through !== "doorway" || !p.at) return;
    const box = (size: [number, number, number], pos: [number, number, number], color: string) => ({ shape: "box" as const, size, pos, color, material: "matte" as const });
    const door = {
      name: `doorway to ${now.id}`, pos: p.at, rotY: ((p.turn ?? 0) * Math.PI) / 180,
      parts: [
        box([w, h, 0.04], [0, h / 2, 0], cfg.dark_color),
        ...[-1, 1].map(side => box([FRAME_M, h + FRAME_M, 0.14], [(side * (w + FRAME_M)) / 2, (h + FRAME_M) / 2, 0], cfg.frame_color)),
        box([w, FRAME_M, 0.14], [0, h + FRAME_M / 2, 0], cfg.frame_color),
      ],
    } as SetPieceSpec;
    // It stands there for as long as the shot has been in that place, so that it doesn't pop in.
    for (let k = i - 1; k >= 0 && scenes[k]!.scene3d; k--) {
      const s = scenes[k]!;
      s.scene3d = { ...s.scene3d!, setPieces: [...(s.scene3d!.setPieces ?? []), door] };
      if (!s.continuesShot) break;
    }
  });
}
