/** Settings for 3D people, which a channel may change under `people_3d`. Pure, so checks and tests can read it. */
export const CHARACTER_STYLES = ["2d", "3d"] as const;
export type CharacterStyle = (typeof CHARACTER_STYLES)[number];

export const FACE_SHAPES = ["oval", "round", "square", "long", "heart", "diamond"] as const;
export type FaceShape = (typeof FACE_SHAPES)[number];
/** Where a face starts from. Skin tone is set apart from it. */
export const HERITAGES = ["southeast-asian", "east-asian", "south-asian", "european", "middle-eastern", "african", "american", "pacific"] as const;
export type Heritage = (typeof HERITAGES)[number];
export const JAWS = ["soft", "strong", "narrow"] as const;
export const LIPS = ["thin", "medium", "full"] as const;
export const CHEEKS = ["hollow", "full", "high"] as const;

/** Where a tattoo can be, and its patterns, in the order the skin counts them. */
export const INK_PLACES = ["neck", "right-arm", "left-arm", "chest", "face", "back"] as const;
export const INK_STYLES = ["blackwork", "tribal", "batok", "sleeve", "band", "minimal"] as const;

export type People3d = {
  /** Where people without face settings come from, when nobody else in the script says. */
  heritage: Heritage | "varied";
  /** Strength of facial expressions: 1 as written. */
  expression_strength: number;
  /** Largest size of the prepared human model, in megabytes. */
  max_model_mb: number;
  /** Most time a scene may take against the same scene with 2D people. */
  max_render_ratio: number;
};
export const DEFAULT_PEOPLE_3D: People3d = { heritage: "varied", expression_strength: 1, max_model_mb: 15, max_render_ratio: 2 };

/** Doors, chairs and cameras in ordinary scenes are made for people whose eyes are at 2.48; so everyone is drawn this much over life size. */
export const SCENE_PEOPLE_SCALE = 1.5;
