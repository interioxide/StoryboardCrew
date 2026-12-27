/** Volcano shapes and how they erupt. Pure; lengths in any one unit, silica and gas as fractions of the magma. */
export type Form = "shield" | "strato" | "cinder" | "caldera";
export const HAZARDS = ["lava", "ash", "pyroclastic", "mudflow"] as const;
export type Hazard = (typeof HAZARDS)[number];
export type Style = "flow" | "explode";

/** Share of the summit height left at the middle of the crater. */
const FLOOR: Record<Form, number> = { shield: 0.93, strato: 0.82, cinder: 0.72, caldera: 0.3 };

/**
 * Height of the ground `r` from the middle of a volcano whose rim stands `top` high at `crater`, reaching the
 * plain at `radius`. A shield bulges, a stratovolcano steepens toward the summit, a cinder cone is straight.
 */
export function coneHeight(form: Form, r: number, radius: number, crater: number, top: number): number {
  if (r <= crater) return top * (FLOOR[form] + (1 - FLOOR[form]) * (r / crater) ** 2);
  const up = Math.max(0, (radius - r) / (radius - crater));
  return top * (form === "shield" ? 1 - (1 - up) ** 2 : form === "cinder" ? up : up ** 1.7);
}

/** Thick magma holding gas bursts; runny magma that has lost it flows. The limits are teaching figures. */
export const styleFor = (silica: number, gas: number): Style => (silica >= 0.57 && gas >= 0.02 ? "explode" : "flow");

/** Why an eruption style does not follow from the magma, unless a sourced cause such as water explains it. */
export function styleMismatch(style: Style, silica: number, gas: number, cause?: string): string | null {
  if (cause || style === styleFor(silica, gas)) return null;
  const magma = `magma with ${+(silica * 100).toFixed(1)}% silica and ${+(gas * 100).toFixed(1)}% gas`;
  return style === "explode"
    ? `an explosive eruption for runny or gas-poor ${magma}; cite what else drives it, such as water`
    : `a quiet lava flow for thick, gas-rich ${magma}; cite why it does not explode`;
}

/** Radius of the ball holding `volume`: ten times the volume is about 2.15 times as wide. */
export const ballRadius = (volume: number) => Math.cbrt((3 * volume) / (4 * Math.PI));
