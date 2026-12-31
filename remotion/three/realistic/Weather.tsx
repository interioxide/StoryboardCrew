/** Rain, snow, falling ash and mist for the realistic look, spread through the space in front of the camera. */
import React from "react";
import { hash2i } from "../../lib/noise";
import { UNMIRRORED } from "../finish/mirror";
import { Puffs, Streaks, type Puff, type Streak } from "./particles";

type V3 = readonly [number, number, number];
const wrap = (x: number, size: number) => x - Math.floor(x / size + 0.5) * size;
/** A drop's home in a box that follows the eye; it stays put in the world while the camera moves past. */
const place = (i: number, seed: number, eye: V3, ahead: V3, box: V3, drift: V3): [number, number, number] => [
  ahead[0] + wrap(hash2i(i, 1, seed) * box[0] + drift[0] - ahead[0], box[0]),
  (((hash2i(i, 2, seed) * box[1] + drift[1]) % box[1]) + box[1]) % box[1],
  ahead[2] + wrap(hash2i(i, 3, seed) * box[2] + drift[2] - ahead[2], box[2]),
];

export const RealisticWeather: React.FC<{ kind: "rain" | "snow" | "ash" | "mist"; t: number; eye: V3; look: V3; haze: string }> = ({ kind, t, eye, look, haze }) => {
  const d = Math.hypot(look[0] - eye[0], look[2] - eye[2]) || 1;
  const ahead = (m: number): V3 => [eye[0] + ((look[0] - eye[0]) / d) * m, 0, eye[2] + ((look[2] - eye[2]) / d) * m];
  if (kind === "mist") {
    const puffs: Puff[] = Array.from({ length: 34 }, (_, i) => {
      const at = place(i, 5, eye, ahead(13), [34, 1.4, 22], [t * 0.28, 0, 0]);
      const near = Math.hypot(at[0] - eye[0], at[2] - eye[2]);
      return { at: [at[0], 0.15 + at[1] * 0.5, at[2]], size: 2.2 + 2 * hash2i(i, 4, 5), turn: hash2i(i, 5, 5) * 6 + 0.03 * t, alpha: 0.3 * Math.min(1, Math.max(0, (near - 3) / 4)), color: haze };
    });
    return <group userData={UNMIRRORED}><Puffs puffs={puffs} floor={0} soft={0.9} /></group>;
  }
  if (kind === "rain") {
    const fall: Streak[] = Array.from({ length: 3600 }, (_, i) => {
      const speed = 8.5 + 1.5 * hash2i(i, 6, 3);
      const at = place(i, 3, eye, ahead(6.5), [12, 8, 13], [t * 1.3, -t * speed, 0]);
      return { from: [at[0] - 0.06, at[1] + 0.42, at[2]], to: at, width: 0.0028, alpha: 0.6, color: "#DCE6EE" };
    });
    // Each drop that lands throws up a tiny crown.
    const land: Streak[] = Array.from({ length: 260 }, (_, i) => {
      const cycle = t * 3.2 + hash2i(i, 1, 8);
      const [turn, age] = [Math.floor(cycle), cycle % 1];
      const spot = ahead(5);
      const [x, z] = [spot[0] + (hash2i(i, turn, 9) - 0.5) * 13, spot[2] + (hash2i(i, turn, 10) - 0.5) * 11];
      return { from: [x, 0.012, z], to: [x + (hash2i(i, turn, 11) - 0.5) * 0.05, 0.014 + 0.09 * Math.sin(Math.PI * Math.min(1, age * 2)), z], width: 0.005, alpha: age < 0.5 ? 0.42 * (1 - age * 2) : 0, color: "#E4ECF2" };
    });
    return <group userData={UNMIRRORED}><Streaks streaks={[...fall, ...land]} glow={false} /></group>;
  }
  const ash = kind === "ash";
  const flakes: Streak[] = Array.from({ length: ash ? 1100 : 2800 }, (_, i) => {
    const r = hash2i(i, 6, 4);
    const sway = 0.22 * Math.sin(t * (0.7 + r) + i);
    const at = place(i, 4, eye, ahead(6), [11, 7.5, 12], [t * 0.35 + sway, -t * (ash ? 0.45 : 0.95) * (0.7 + 0.6 * r), 0.15 * Math.cos(t * 0.8 + i)]);
    const long = ash ? 0.012 * hash2i(i, 7, 4) : 0.003;
    return { from: at, to: [at[0] + long * Math.cos(t * 2 + i), at[1] + long * Math.sin(t * 2 + i), at[2]], width: ash ? 0.005 + 0.007 * r : 0.009 + 0.014 * r, alpha: ash ? 0.85 : 0.9, color: ash ? "#6D6964" : "#F6F9FC" };
  });
  return <group userData={UNMIRRORED}><Streaks streaks={flakes} glow={false} /></group>;
};
