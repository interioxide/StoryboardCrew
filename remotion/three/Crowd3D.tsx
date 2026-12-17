import React, { useMemo } from "react";
import type { CharacterSpec, CrowdSpec, Scene3dSpec, SceneEra } from "../../src/script/scriptJson.js";
import { evaluateActor3d } from "../lib/actor3d";
import { deckSupportAt, type DeckSupport } from "../lib/worldPlacement";
import {
  CROWD_CHARACTER_SCALE,
  crowdMemberTraits,
  crowdMotion,
  evaluateCrowdOrigin,
  resolveCrowdMemberWardrobe,
  type CrowdMemberTraits,
  type ResolvedCrowdWardrobe,
} from "../lib/crowd3d";
import { Character2D3D } from "./Character2D3D";

export { CROWD_CHARACTER_SCALE, crowdMotion };

/** Max 2D articulated characters per crowd block to keep CPU renders fast and silhouettes readable. */
export const MAX_2D_CROWD_MEMBERS = 18;

function mapCrowdAction(
  behavior: CrowdSpec["behavior"],
  cheering: boolean,
): CharacterSpec["action"] {
  if (cheering) return "celebrate";
  switch (behavior) {
    case "archery":
      return "draw_bow";
    case "battle":
      return "aim_weapon";
    case "march":
      return "march";
    case "panic":
      return "run_panic";
    case "cheer":
      return "celebrate";
    case "protest":
      return "protest";
    case "dance":
      return "dance";
    case "sit":
      return "sit_idle";
    case "stroll":
      return "march";
    case "watch":
    default:
      return "standing";
  }
}

function mapCrowdExpression(
  behavior: CrowdSpec["behavior"],
  cheering: boolean,
): CharacterSpec["expression"] {
  if (cheering || behavior === "cheer" || behavior === "dance") return "happy";
  if (behavior === "panic") return "worried";
  if (behavior === "protest") return "angry";
  if (behavior === "march") return "determined";
  return "neutral";
}

function mapCrowdFacing(spec: CrowdSpec, originRotY: number): CharacterSpec["facing"] {
  if (spec.moveTo) {
    const dx = spec.moveTo[0] - spec.pos[0];
    if (dx < -0.15) return "front-left";
    if (dx > 0.15) return "front-right";
  }
  if (spec.faction === "enemy") return "front-left";
  if (spec.faction === "ally") return "front-right";
  const sx = Math.sin(originRotY);
  if (sx < -0.25) return "front-left";
  if (sx > 0.25) return "front-right";
  return "front";
}

function crowdMemberToCharacterSpec(
  blockIdx: number,
  idx: number,
  spec: CrowdSpec,
  era: SceneEra | undefined,
  traits: CrowdMemberTraits,
  wardrobe: ResolvedCrowdWardrobe,
  facing: CharacterSpec["facing"],
  action: CharacterSpec["action"],
  expression: CharacterSpec["expression"],
  castSkinTones?: string[],
  castHairColors?: string[],
): CharacterSpec {
  const isArmed = wardrobe.gear !== "none";
  const upperStyle: NonNullable<NonNullable<CharacterSpec["appearance"]>["upperClothing"]>["style"] =
    wardrobe.clothing === "armor-lamellar" || wardrobe.clothing === "armor-plate" || wardrobe.clothing === "armor-roman"
      ? "chinese-general-armor"
      : wardrobe.clothing === "robe"
        ? "hanfu"
        : wardrobe.clothing === "suit"
          ? "blazer"
          : wardrobe.clothing === "uniform"
            ? "coat"
            : wardrobe.clothing === "tunic"
              ? "tunic"
              : "shirt";

  const lowerStyle: NonNullable<NonNullable<CharacterSpec["appearance"]>["lowerClothing"]>["style"] =
    wardrobe.clothing === "armor-lamellar" || wardrobe.clothing === "armor-plate" || wardrobe.clothing === "armor-roman"
      ? "armor-tassets"
      : wardrobe.clothing === "robe" || traits.wearsSkirt
        ? "robe-skirt"
        : "trousers";

  const headwear: NonNullable<CharacterSpec["appearance"]>["headwear"] =
    wardrobe.headwear === "helmet-chinese"
      ? {
          style: idx === 0 ? "chinese-general-helmet" : "helmet",
          color: traits.hatColor,
          trimColor: wardrobe.trimColor,
        }
      : wardrobe.headwear === "helmet-roman" || wardrobe.headwear === "helmet-medieval" || wardrobe.headwear === "helmet-modern"
        ? { style: "helmet", color: traits.hatColor, trimColor: wardrobe.trimColor }
        : wardrobe.headwear === "conical-hat"
          ? { style: "conical-hat", color: traits.hatColor }
          : wardrobe.headwear === "cap"
            ? { style: "cap", color: traits.hatColor }
            : wardrobe.headwear === "beret"
              ? { style: "beret", color: traits.hatColor }
              : wardrobe.headwear === "headscarf"
                ? { style: "headscarf", color: traits.hatColor }
                : undefined;

  const weaponStyle: NonNullable<NonNullable<CharacterSpec["appearance"]>["weaponOrProp"]>["style"] | undefined =
    wardrobe.gear === "spear"
      ? "spear"
      : wardrobe.gear === "bow"
        ? "bow"
        : wardrobe.gear === "sword"
          ? "halberd"
          : wardrobe.gear === "musket"
            ? "musket"
            : undefined;

  const outerwear: NonNullable<CharacterSpec["appearance"]>["outerwear"] =
    wardrobe.cape !== "none"
      ? { style: "cape", color: wardrobe.capeColor, trimColor: wardrobe.trimColor }
      : undefined;

  const hairStyleName: NonNullable<NonNullable<CharacterSpec["appearance"]>["hairStyle"]>["style"] =
    era === "ancient" ? "topknot" : traits.hairStyle === "bald" ? "bald" : "short";

  const skinPool = spec.wardrobe?.skinTones?.length
    ? spec.wardrobe.skinTones
    : castSkinTones?.length
      ? castSkinTones
      : undefined;
  const hairPool = spec.wardrobe?.hairColors?.length
    ? spec.wardrobe.hairColors
    : castHairColors?.length
      ? castHairColors
      : undefined;
  const skinColor = skinPool ? skinPool[idx % skinPool.length]! : traits.skinColor;
  const hairColor = hairPool ? hairPool[idx % hairPool.length]! : traits.hairColor;

  return {
    id: `crowd_${blockIdx}_${idx}`,
    role: isArmed ? "soldier" : "citizen",
    expression,
    action,
    prop: "none",
    position: "center",
    x: 0,
    z: 0,
    facing,
    facingMode: "screen",
    build: idx % 4 === 0 ? "tall" : idx % 3 === 0 ? "stocky" : "average",
    age: "middle",
    palette: {
      skin: skinColor,
      hair: hairColor,
      outfit: traits.outfitColor,
    },
    appearance: {
      hairStyle: { style: hairStyleName, color: hairColor, length: 0.7 },
      ...(headwear ? { headwear } : {}),
      facialFeatures: {
        skinTone: skinColor,
        eyeShape: "almond",
        brows: isArmed ? "stern" : "normal",
        ...(era === "ancient" && isArmed
          ? { facialHair: (idx % 2 === 0 ? "drooping-mustache" : "goatee") as "drooping-mustache" | "goatee", facialHairColor: hairColor }
          : traits.hasBeard
            ? { facialHair: "beard" as const, facialHairColor: hairColor }
            : {}),
      },
      upperClothing: {
        style: upperStyle,
        color: traits.outfitColor,
        secondaryColor: traits.outerwearColor,
        trimColor: wardrobe.trimColor,
        sleeves: "full",
        collar: era === "ancient" ? "y-wrap" : "none",
        beltColor: traits.beltColor,
      },
      lowerClothing: {
        style: lowerStyle,
        color: traits.trouserColor,
        trimColor: wardrobe.trimColor,
      },
      footwear: {
        style: wardrobe.footwear === "greaves" || wardrobe.footwear === "boots" ? "boots" : "shoes",
        color: traits.shoeColor,
      },
      ...(outerwear ? { outerwear } : {}),
      ...(weaponStyle ? { weaponOrProp: { style: weaponStyle, color: "#4A3628", accentColor: "#D8DCE2" } } : {}),
    },
  };
}

const Crowd2DBlock: React.FC<{
  blockIdx: number;
  spec: CrowdSpec;
  frame: number;
  durationFrames: number;
  fps: number;
  era?: SceneEra;
  lighting?: Scene3dSpec["lighting"];
  decks?: DeckSupport[];
  castSkinTones?: string[];
  castHairColors?: string[];
}> = ({ blockIdx, spec, frame, durationFrames, fps, era, lighting, decks, castSkinTones, castHairColors }) => {
  const rows = spec.rows ?? 3;
  const cols = spec.cols ?? 6;
  const count = Math.min(Math.max(1, rows * cols), MAX_2D_CROWD_MEMBERS);
  const spacing = spec.spacing ?? 0.95;

  const origin = evaluateCrowdOrigin(spec, frame, durationFrames);
  const cosR = Math.cos(origin.rotY);
  const sinR = Math.sin(origin.rotY);

  const cheerFrame =
    spec.cheerAtPct !== undefined
      ? spec.cheerAtPct * Math.max(1, durationFrames - 1)
      : undefined;
  const cheering = cheerFrame !== undefined && frame >= cheerFrame;
  const action = mapCrowdAction(spec.behavior, cheering);
  const expression = mapCrowdExpression(spec.behavior, cheering);
  const facing = mapCrowdFacing(spec, origin.rotY);

  const members = useMemo(() => {
    const out: Array<{ idx: number; lx: number; lz: number; charSpec: CharacterSpec }> = [];
    for (let idx = 0; idx < count; idx++) {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const jitterX = (((idx * 37 + blockIdx * 13) % 7) - 3) * 0.045;
      const jitterZ = (((idx * 53 + blockIdx * 17) % 7) - 3) * 0.045;
      const lx = (col - (cols - 1) / 2) * spacing + jitterX;
      const lz = -row * spacing * 1.15 + jitterZ;
      const traits = crowdMemberTraits(idx, { colors: spec.colors, era, behavior: spec.behavior });
      const wardrobe = resolveCrowdMemberWardrobe(idx, spec, era, traits);
      const charSpec = crowdMemberToCharacterSpec(
        blockIdx,
        idx,
        spec,
        era,
        traits,
        wardrobe,
        facing,
        action,
        expression,
        castSkinTones,
        castHairColors,
      );
      out.push({ idx, lx, lz, charSpec });
    }
    return out;
  }, [blockIdx, count, cols, spacing, spec, era, facing, action, expression, castSkinTones, castHairColors]);

  return (
    <group>
      {members.map(({ idx, lx, lz, charSpec }) => {
        const wx = origin.x + lx * cosR + lz * sinR;
        const wz = origin.z - lx * sinR + lz * cosR;
        const deckY = decks && decks.length > 0 ? deckSupportAt({ decks }, wx, wz) : undefined;
        const wy = deckY !== undefined ? Math.max(deckY, spec.y ?? deckY) : (spec.y ?? 0);
        const staggeredFrame = frame + (idx * 7) % 23;
        const baseState = evaluateActor3d(charSpec, staggeredFrame, durationFrames, fps);
        const resolvedState = {
          ...baseState,
          x: wx,
          y: wy,
          z: wz,
        };
        return (
          <Character2D3D
            key={charSpec.id}
            actorId={charSpec.id ?? `crowd_${blockIdx}_${idx}`}
            spec={charSpec}
            resolvedState={resolvedState}
            lighting={lighting ?? "day"}
            frame={staggeredFrame}
            sceneFrame={staggeredFrame}
            durationFrames={durationFrames}
            fps={fps}
            revealAt={0}
            talking={false}
          />
        );
      })}
    </group>
  );
};

export const Crowd3D: React.FC<{
  crowds: CrowdSpec[];
  frame: number;
  durationFrames: number;
  fps: number;
  era?: SceneEra;
  lighting?: Scene3dSpec["lighting"];
  decks?: DeckSupport[];
  castSkinTones?: string[];
  castHairColors?: string[];
}> = ({ crowds, frame, durationFrames, fps, era, lighting, decks, castSkinTones, castHairColors }) => (
  <>
    {crowds.map((c, i) => (
      <Crowd2DBlock
        key={i}
        blockIdx={i}
        spec={c}
        frame={frame}
        durationFrames={durationFrames}
        fps={fps}
        {...(era ? { era } : {})}
        {...(lighting ? { lighting } : {})}
        {...(decks ? { decks } : {})}
        {...(castSkinTones?.length ? { castSkinTones } : {})}
        {...(castHairColors?.length ? { castHairColors } : {})}
      />
    ))}
  </>
);
