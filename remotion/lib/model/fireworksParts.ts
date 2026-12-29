/** An aerial shell and the mortar that throws it, cut open: the back half is drawn. Every part is placed at the foot of the mortar. */
import { registerPart, type PartContext } from "./registry.ts";
import { revolve } from "./volcanoParts.ts";
import { fireworksSite } from "./fireworksSite.ts";

/** Every part is given the same sizes, and works out its own place from them, as the realistic view does. */
const plan = ({ size }: PartContext) => fireworksSite({ shell: size.diameter!, bore: size.bore!, tube: size.length!, height: 1, width: 1 });
const SIZES = ["diameter", "bore", "length"] as const;
const ball = (r: number, y: number, inner = 0): [number, number][] => {
  const arc = (q: number, flip: boolean) => Array.from({ length: 25 }, (_, i): [number, number] => {
    const a = (-Math.PI / 2 + (Math.PI * i) / 24) * (flip ? -1 : 1);
    return [q * Math.cos(a), y + q * Math.sin(a)];
  });
  return inner ? [...arc(r, false), ...arc(inner, true)] : arc(r, false);
};
const middle = () => ({ middle: [0, 0, 0] as [number, number, number] });

registerPart("mortar-tube", {
  summary: "The closed-bottomed tube an aerial shell is fired from, `bore` wide inside and `length` tall, cut open.",
  sizes: SIZES, air: true, material: "forged-steel",
  anchor: c => { const p = plan(c); return [-(p.bore / 2 + p.wall / 2), p.tube * 0.7, 0]; },
  points: middle,
  shapes: c => {
    const p = plan(c);
    const [i, o] = [p.bore / 2, p.bore / 2 + p.wall];
    return [revolve([[0, 0], [o, 0], [o, p.tube], [i, p.tube], [i, p.plug], [0, p.plug]])];
  },
});

registerPart("shell-casing", {
  summary: "The pasted paper ball that holds an aerial shell together, `diameter` across, cut open.",
  sizes: SIZES, air: true, material: "timber",
  anchor: c => { const p = plan(c); return [p.R * 0.68, p.rest + p.R * 0.68, 0]; },
  points: middle,
  shapes: c => { const p = plan(c); return [revolve(ball(p.R, p.rest, p.R - p.paper))]; },
});

registerPart("lift-charge", {
  summary: "The bag of powder under an aerial shell that throws it out of the mortar.",
  sizes: SIZES, air: true, material: "rock",
  anchor: c => { const p = plan(c); return [0, p.plug + p.bag * 0.45, 0]; },
  points: middle,
  shapes: c => { const p = plan(c); return [revolve([[0, p.plug], [p.R * 0.6, p.plug], [p.R * 0.66, p.plug + p.bag * 0.4], [p.R * 0.3, p.plug + p.bag], [0, p.plug + p.bag]])]; },
});

registerPart("delay-fuse", {
  summary: "The slow fuse from an aerial shell's foot to its middle, which burns while the shell climbs.",
  sizes: SIZES, air: true, material: "timber",
  anchor: c => { const p = plan(c); return [0, p.rest - p.R * 0.6, 0]; },
  points: middle,
  shapes: c => { const p = plan(c); return [revolve([[0, p.rest - p.R * 1.08], [p.R * 0.075, p.rest - p.R * 1.08], [p.R * 0.075, p.rest - p.R * 0.08], [0, p.rest - p.R * 0.08]], { lift: p.R * 0.02 })]; },
});

registerPart("burst-charge", {
  summary: "The powder in the middle of an aerial shell that breaks it open and lights its stars.",
  sizes: SIZES, air: true, material: "rock",
  anchor: c => { const p = plan(c); return [p.R * 0.3, p.rest + p.R * 0.22, 0]; },
  points: middle,
  shapes: c => { const p = plan(c); return [revolve(ball(p.R * 0.63, p.rest))]; },
});

registerPart("shell-stars", {
  summary: "The pellets packed round an aerial shell's middle, which burn as the coloured points of its burst.",
  sizes: SIZES, air: true, material: "cast-iron",
  anchor: c => { const p = plan(c); return [-p.R * 0.56, p.rest + p.R * 0.56, 0]; },
  points: middle,
  shapes: c => { const p = plan(c); return [revolve(ball(p.R * 0.89, p.rest, p.R * 0.66))]; },
});
