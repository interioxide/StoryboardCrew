/** Depth-of-field settings (BokehShader units: blur in UV = clamp(|focus - depth| × aperture, maxblur)). */
export type DofParams = { enabled: boolean; aperture: number; maxblur: number };

const AERIAL = new Set([
  "drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal", "birds-eye", "top-down", "fly-over", "fly-between", "spiral-crane",
]);

/**
 * Reference DOF: strong background blur on close-ups and inserts, gentle on medium shots, none on wides and aerials.
 * `strength` is style_bible render_flags.dof_strength (1 = reference look).
 */
export function dofParams(shot: "ECU" | "CU" | "MS" | "WIDE" | "ESTAB" | undefined, camera: string, strength: number): DofParams {
  if (strength <= 0 || AERIAL.has(camera) || shot === "WIDE" || shot === "ESTAB") return { enabled: false, aperture: 0, maxblur: 0 };
  const macro = camera === "macro-prop-orbit" || camera === "prop-ecu" || camera === "ground-skim";
  const base = camera === "rack-focus" ? { aperture: 0.0024, maxblur: 0.015 }
    : shot === "ECU" || macro ? { aperture: 0.0026, maxblur: 0.016 }
      : shot === "CU" || camera === "close-up-push" ? { aperture: 0.0018, maxblur: 0.012 }
        : { aperture: 0.0009, maxblur: 0.006 };
  return { enabled: true, aperture: base.aperture * strength, maxblur: base.maxblur * Math.min(1.6, strength) };
}

/** The lens partway (`t` 0..1) from one depth of field to another. */
export function blendDof(a: DofParams, b: DofParams, t: number): DofParams {
  const mix = (x: number, y: number) => x + (y - x) * t;
  return { enabled: a.enabled || b.enabled, aperture: mix(a.aperture, b.aperture), maxblur: mix(a.maxblur, b.maxblur) };
}
