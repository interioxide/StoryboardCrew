/** Bones that move. Every other bone gives its weights to the nearest of these above it. */
const SIDES = ["L", "R"];
export const BONES: string[] = [
  "root", "spine05", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "neck03", "head",
  ...SIDES.flatMap(s => [
    "clavicle", "shoulder01", "upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist", "metacarpal1", "metacarpal2", "metacarpal3", "metacarpal4",
    ...[1, 2, 3, 4, 5].flatMap(f => [1, 2, 3].map(k => `finger${f}-${k}`)),
    "pelvis", "upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot",
  ].map(b => `${b}.${s}`)),
  ...SIDES.map(s => `toe1-1.${s}`),
];
