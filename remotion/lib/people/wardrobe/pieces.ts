/** What an outfit is made of, whatever draws it. */
import type { Drape, Sleeve } from "../drape.ts";
import type { Garment, Loop, Skin } from "../fit.ts";

export type Fabric = {
  colour: string;
  kind: "cotton" | "pina" | "silk" | "leather" | "cane" | "metal" | "horn" | "wool" | "denim" | "felt" | "fur" | "straw" | "plastic" | "wood" | "plant";
  /** A second colour, in stripes this wide (metres) round the garment, or as a border at the hem. */
  second?: string; stripe?: number; border?: number;
  /** The border is lace. */
  lace?: boolean;
  /** Small sprigs of stitching in the second colour, this far apart in metres. */
  sprigs?: number;
  /** Small overlapping plates this high, in metres; laced with the second colour. */
  plates?: number;
  /** Bands of the second colour that run round, this far apart, and how much of that they take. */
  bands?: readonly [number, number];
  /** Checks of the second colour this wide. */
  checks?: number;
  /** Light of its own, 0 to 1. */
  glow?: number;
};

/** The time that a scene plays in, for things whose make changed. */
export type Age = "ancient" | "medieval" | "renaissance" | "early-modern" | "vintage" | "modern" | "futuristic";

export type Piece =
  /** Moves with the body. `hem` is metres from an edge, for borders; `calm` where a pattern is read, else the place at rest. */
  | { form: "fitted"; name: string; fabric: Fabric; skin: Skin; hem?: Float32Array; calm?: Float32Array }
  /** Hangs from a ring that moves with the body. */
  | { form: "hanging"; name: string; fabric: Fabric; ring: Loop; drape: Drape; /** Only these parts of the way round are there: the middle (0 in front, going left) and half the width, as shares of it. */ parts?: readonly (readonly [number, number])[] }
  /** A wide sleeve that falls from the arm. */
  | { form: "sleeve"; name: string; fabric: Fabric; sleeve: Sleeve }
  /** Held by one bone. */
  | { form: "solid"; name: string; fabric: Fabric; skin: Skin; hem?: Float32Array };

export type Outfit = {
  pieces: Piece[];
  /** Skin that closed clothes hide. */
  covers: Garment[];
  /** Metres that soles lift the person. */
  sole: number;
};
