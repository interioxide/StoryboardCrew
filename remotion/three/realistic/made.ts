/** Names what a hand-made material is made of, for `<meshStandardMaterial {...made("fabric")} />`. The cinematic finish draws that surface; without a name it would have to be guessed from the shine. */
import type { SurfaceMaterialKind } from "../../lib/materials.ts";

export const made = (surface: SurfaceMaterialKind): { userData: { surface: SurfaceMaterialKind } } => ({ userData: { surface } });
