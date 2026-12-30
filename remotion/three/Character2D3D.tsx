import { Crown } from "./Crown2D";
import type { ThrowObject } from "../../src/script/scriptJson";
import { ThrownObject2D } from "./ThrownObject2D";
import { HeldGift2D } from "./HeldGift2D";
import { carry, carryArms, carrySheet, GIFT_DRAW_SCALE, GIFT_GRIP, GRIP_HAND_LIFT, type Pass } from "../lib/holding";
import { THROW_CYCLE_SEC, THROW_RELEASE, throwArc, throwObjects, throwPose } from "../lib/throwing";
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { staffFaceClearance, GRIN_MOUTH_H, KNEEL_HIP_Y, FRONT_OF_FACE_ARM_ACTIONS, actorBlinkAmount, aimGunPropTransform, billboardYaw, bodyProportions, cameraPitchParallaxY, clapAmount, clapArmKinematics, clapPulse, contextualToolGripRot, EYE_HEIGHT_2D, eyeGlanceOffset, gazeOffset, HAND_GRIP_OFFSET_Y, handWristAlignRot, heldPropGripTransform, heldPropLocalZ, isLyingAction, isSideViewAction, isStraddling, type RideFit, profileShoulderY, propClearanceAngle, resolveCharacterProfileLayout, resolveHandFacing, resolveRenderArmZ, viewWhileTurning, characterShading, evaluateActor3d, evaluateActorPose, isSeatedAction, isChairSeated, kneelAmount, kneelLegLayout, kneelLowerGarmentScaleY, kneelSideLegs, lyingAmount, lyingBodyLayout, seatedLegLayout, seatedSideLegs, sitAmount, type Actor3dState, type ActorSocialContext, type HandFacing, type HandShape, type NeighborClearance, type VisemeKind } from "../lib/actor3d";
import { moodFor, rimLight } from "../lib/lighting";
import { StoryGroundProps2D, StoryHandProps2D, StoryHeadProps2D } from "./StoryProps2D";
import { FaceFx3D, softFaceOverlayTexture } from "./FaceFx3D";
import { PhotoHead2D } from "./PhotoHead2D";
import type { PhotoHeadMeta } from "../../src/render/types.js";
import type { PhotoHeadVariant } from "../../src/script/photoHeadVariants.js";
import { PHOTO_HEAD_HEADWEAR_Z, PHOTO_HEAD_NECK_H, PHOTO_HEAD_NECK_POS_Y, PHOTO_HEAD_NECK_W, PHOTO_HEAD_NECK_W_FEMININE, photoHeadPhotos, pickPhotoHead } from "../lib/photoHead";
import { useDocTextures } from "./Document3D";
import type { DocLook } from "../lib/docTexture";
import { DOC_ASPECT, HELD_SHEET_GRIP_Y, HELD_SHEET_Y, heldWidth } from "../lib/docReveal";
import type { DocRevealSpec } from "../../src/script/scriptJson.js";
import { BACK_THREE_QUARTER_HAIR_OUTLINES, earPlacement, FRONT_HAIR_OUTLINES, FRONT_HEAD_OUTLINE, headYaw, hidesEar, morphHeadOutline, sideLipContours, sideMouthX, sideTorso, THREE_QUARTER_FACE, THREE_QUARTER_HAIR_OUTLINES, type TorsoFit } from "../lib/profileShapes";
import { FACIAL_HAIR_Y, FRONT_BEARDS, frontBeardPlacement, type FrontBeardStyle } from "../lib/beardShapes";
import { useInkWeight } from "./RenderStyleContext";
import { ILLUSTRATED } from "./realistic/RealisticEverything";
import { OutlinePart, Smooth, ProfileHead, SideFacialHair, SideHairPart, SideTorsoPart, ThreeQuarterNose } from "./ProfileParts";
import { clothSway } from "../lib/clothSway";
import { changingFrom, HAND_STEPS, mixHands } from "../lib/handPose";
import { hoseLimbPoints, jointedLimbPoints, type InkPath, type RibbonWidth } from "../lib/hoseLimb";
import { AUTO_INK_SAG } from "../lib/motionClip";
import { footwearHemLayer, lowerGarmentScale, resolveHairUnderHeadwear, sleeveRenderConfig, upperGarmentFinish, type ClothingView, type LowerLegPose, type SleeveRenderConfig } from "../lib/clothing";
import { FOOTWEAR_ANKLE_OFFSET_X, footwearShaftRotZ, hasBootShaft, resolveFootwearFlipX, resolveFootwearRotZ } from "../lib/footwear";
import { resolveMonkeyHead16Way } from "../lib/monkeyFace";
import { BOOT_SHAFT_TOP, buildLimbScale, makeBootShaftShape, makeBlinkArcShape, makeEarConchaShape, makeEarShape, makeEyelidCreaseShape, makeEyeScleraShape, makeFaceCoreShadowShape, makeFootwearShape, makeFrontNoseShapes, makeLowerLipShadowShape, makeOpenMouthContours, makePelvisBridgeShape, makeTaperedBrowShape, makeUpperLashArcShape, type EyeShapeKind, type NoseShapeKind } from "../lib/anatomyShapes";
import { ribbonStripGeometry } from "./ribbonCache";
import { armTattooCoverage } from "../lib/tattoos";
import {
  DynamicAccessoriesLayer,
  DynamicArmTattooLayer,
  DynamicFaceTattooLayer,
  DynamicNeckTattooLayer,
  DynamicTorsoTattooLayer,
  FitContext,
  makeTorsoShape,
  DynamicBlindfoldLayer,
  DynamicCustomAccentsLayer,
  DynamicFaceMaskLayer,
  DynamicHairLayer,
  DynamicHeadwearLayer,
  DynamicLowerClothingLayer,
  DynamicOffhandLayer,
  DynamicOuterwearLayer,
  Sway,
  DynamicUpperClothingLayer,
  DynamicWeaponLayer,
  Flat2DPart,
  INK,
  makeRoundedRectShape,
  OUTLINE_PAD,
  ShadingContext,
  Shape2DPart,
  Torso2DPart,
  type TorsoVariant,
} from "./CharacterAppearanceLayers";

/** Hollow spectacle rim + subtle translucent glass tint so eyes, pupils, and blinks remain visible through glasses. */
const SpectacleLens2D: React.FC<{
  w: number;
  h: number;
  r: number;
  rimThickness?: number;
  position?: [number, number, number];
}> = ({ w, h, r, rimThickness = 0.028, position = [0, 0, 0] }) => {
  const { rimGeo, glassGeo } = useMemo(() => {
    const outer = makeRoundedRectShape(w + rimThickness * 2, h + rimThickness * 2, r + rimThickness);
    const iw = Math.max(0.02, w - rimThickness * 0.4);
    const ih = Math.max(0.02, h - rimThickness * 0.4);
    const ir = Math.min(Math.max(0.01, r - rimThickness * 0.2), iw / 2, ih / 2);
    const hole = new THREE.Path(makeRoundedRectShape(iw, ih, ir).getPoints(16).reverse());
    outer.holes.push(hole);
    return {
      rimGeo: new THREE.ShapeGeometry(outer),
      glassGeo: new THREE.ShapeGeometry(makeRoundedRectShape(iw, ih, ir)),
    };
  }, [w, h, r, rimThickness]);
  return (
    <group position={position}>
      <mesh geometry={glassGeo} position={[0, 0, -0.002]}>
        <meshBasicMaterial color="#E0F2FE" transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={rimGeo}>
        <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const handTexCache = new Map<string, THREE.CanvasTexture>();
const HAND_TEX_MAX = 400;
const HAND_CANVAS_SIZE = 224;
const HAND_CANVAS_PAD = 32;
const HAND_PLANE_SIZE = 0.35; // 0.35 / 224 === 0.25 / 160 === 0.0015625 world units per px
const HAND_PX_TO_WORLD = HAND_PLANE_SIZE / HAND_CANVAS_SIZE;
let handSrcCanvas: HTMLCanvasElement | null = null;
let handHaloCanvas: HTMLCanvasElement | null = null;
const HAND_INK = "#070709"; // Darker than INK (#1D1D1F) so lit meshStandardMaterial matches unlit HoseLimb ink luminance.

function getScratchCanvas(slot: "src" | "halo"): HTMLCanvasElement {
  let c = slot === "src" ? handSrcCanvas : handHaloCanvas;
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = HAND_CANVAS_SIZE;
    if (slot === "src") handSrcCanvas = c;
    else handHaloCanvas = c;
  }
  return c;
}

const FIST_ACTIONS = new Set([
  "protest", "slam_desk", "celebrate", "celebrating", "charge", "pulling",
  "arrest", "sword_swing", "aim_weapon", "block_shield", "row", "carry",
  "gavel_bang", "megaphone_shout", "steer_wheel", "ride_mount", "ride_moto", "dig_shovel",
  "climb_ladder", "sit_cheer", "pour_flask", "toast_drink", "binoculars",
  "telescope_look", "phone_call", "mic_drop",
]);

type HandTexShape =
  | "open"
  | "point"
  | "fist"
  | "clap"
  | "thumbs_up"
  | "thumbs_down"
  | "peace"
  | "ok"
  | "rock_on"
  | "finger_gun"
  | "pinch"
  | "grip-back"
  | "grip-front"
  | "pinch-thumb"
  | "top-carry";

/**
 * Crisp bold-ink illustrated cartoon hand with distinct front (palm) and back (dorsum) art,
 * anatomical arm mirroring, inward-forearm thumb orientation, ergonomic object grips,
 * uniform outer silhouette ink matching `HoseLimb`, and a pivot-centered wrist joint.
 *
 * Coordinate orientation in local forearm space (wrist pivot `[0, 0]` at logical `(80, 48)`, `-Y` = finger direction):
 * - Base (unmirrored) drawing places the thumb on `-X` (left of canvas) and pinky on `+X`.
 * - Mirroring flips for `side === "right"` and toggles when `flipThumb` is true (forearm bent inward)
 *   or when `facing === "back"` (dorsum facing viewer flips thumb to the medial/inner edge).
 */
function cartoonHandTexture(
  shape: HandTexShape,
  color: string,
  side: "left" | "right",
  facing: HandFacing = "front",
  flipThumb = false,
  from?: { shape: HandShape; step: number },
  sideDir: -1 | 1 = 1,
  wristWidth = 0.104,
  bareWrist = false,
  thin = false,
): THREE.CanvasTexture {
  const changing = from && from.shape !== shape && from.step < HAND_STEPS ? from : undefined;
  // Quantize wrist width to 4px buckets so the texture cache stays compact.
  const wristPx = Math.max(48, Math.min(84, Math.round(wristWidth / HAND_PX_TO_WORLD / 4) * 4));
  const isOverlayLayer = shape === "grip-front" || shape === "pinch-thumb";
  const seamlessWrist = bareWrist && !isOverlayLayer;
  const usesSideDir = facing === "side" || facing === "three-quarter";
  const key = `${shape}:${color}:${side}:${facing}:${usesSideDir ? sideDir : flipThumb ? 1 : 0}:w${wristPx}:b${seamlessWrist ? 1 : 0}${thin ? ":thin" : ""}${changing ? `:${changing.shape}${changing.step}` : ""}`;
  const hit = handTexCache.get(key);
  if (hit) {
    handTexCache.delete(key);
    handTexCache.set(key, hit);
    return hit;
  }

  const c = document.createElement("canvas");
  c.width = c.height = HAND_CANVAS_SIZE;
  const outCtx = c.getContext("2d");
  const src = getScratchCanvas("src");
  const ctx = src.getContext("2d");
  if (ctx && outCtx) {
    ctx.clearRect(0, 0, HAND_CANVAS_SIZE, HAND_CANVAS_SIZE);
    ctx.save();
    const isBack = facing === "back";
    const isSide = facing === "side";
    const isThreeQuarter = facing === "three-quarter";
    // Base side/3-4 profile drawing faces -X (thumb forward to the left); mirror when character faces right (sideDir === 1).
    const mirrorX = isSide || isThreeQuarter
      ? sideDir === 1
      : (side === "right") !== Boolean(flipThumb) !== (isBack && (shape === "open" || shape === "point" || shape === "fist"));
    if (mirrorX) {
      ctx.translate(HAND_CANVAS_SIZE, 0);
      ctx.scale(-1, 1);
    }
    ctx.translate(HAND_CANVAS_PAD, HAND_CANVAS_PAD);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Tapered organic finger (slightly narrower at fingertip, fine interior crease stroke — bold outer silhouette comes from Pass 1 halo).
    const drawCapsule = (x: number, y: number, w: number, h: number, rot = 0, fill = color, lineW = 5) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const rBase = w * 0.5;
      const rTip = w * 0.42;
      const halfH = h * 0.5;
      ctx.beginPath();
      ctx.moveTo(-rBase, -halfH + rBase);
      ctx.quadraticCurveTo(-rBase, -halfH, 0, -halfH);
      ctx.quadraticCurveTo(rBase, -halfH, rBase, -halfH + rBase);
      ctx.lineTo(rTip, halfH - rTip);
      ctx.quadraticCurveTo(rTip, halfH, 0, halfH);
      ctx.quadraticCurveTo(-rTip, halfH, -rTip, halfH - rTip);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = Math.min(lineW, 5.2);
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      ctx.restore();
    };

    // Sculpted Bézier palm contour (slimmer wrist, curved thenar thumb-pad, angled knuckle ridge) + soft cel-shading wash.
    const drawSculptedPalm = (x: number, y: number, w: number, h: number, shaded = true) => {
      const l = x;
      const r = x + w;
      const t = y;
      const b = y + h;
      const midX = x + w * 0.5;
      ctx.beginPath();
      ctx.moveTo(l + w * 0.14, t);
      ctx.quadraticCurveTo(midX, t - 4, r - w * 0.14, t);
      ctx.bezierCurveTo(r + 3, t + h * 0.25, r + 4, b - h * 0.28, r - w * 0.08, b - 4);
      ctx.quadraticCurveTo(midX, b + 5, l + w * 0.12, b - 2);
      ctx.bezierCurveTo(l - 5, b - h * 0.26, l - 4, t + h * 0.28, l + w * 0.14, t);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      if (shaded) {
        // Subtle baked palm-hollow / edge cel-shading
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(midX + w * 0.06, y + h * 0.54, w * 0.26, h * 0.24, 0.12, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(29,29,31,0.09)";
        ctx.fill();
        ctx.restore();
      }
    };

    // Pivot-centered wrist collar starting cleanly at the wrist joint (y = 48, slight tuck to y = 42 when bare)
    // so rotating the hand around [0, 0] never swings a neck sideways out of the forearm.
    const drawWristBridge = (mode: "front" | "side" = "front", botY = 60) => {
      const cx = 80;
      const topY = seamlessWrist ? 42 : 45;
      const topW = mode === "side" ? Math.max(46, Math.round(wristPx * 0.86)) : wristPx;
      const botW = mode === "side" ? Math.max(48, Math.round(wristPx * 0.9)) : Math.max(wristPx + 4, 68);
      const tHalf = topW / 2;
      const bHalf = botW / 2;
      ctx.beginPath();
      ctx.moveTo(cx - tHalf, topY);
      ctx.quadraticCurveTo(cx - tHalf, (topY + botY) * 0.55, cx - bHalf, botY);
      ctx.lineTo(cx + bHalf, botY);
      ctx.quadraticCurveTo(cx + tHalf, (topY + botY) * 0.55, cx + tHalf, topY);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.strokeStyle = HAND_INK;
      ctx.beginPath();
      ctx.moveTo(cx - tHalf, topY);
      ctx.quadraticCurveTo(cx - tHalf, (topY + botY) * 0.55, cx - bHalf, botY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + tHalf, topY);
      ctx.quadraticCurveTo(cx + tHalf, (topY + botY) * 0.55, cx + bHalf, botY);
      ctx.stroke();
    };

    if (changing) {
      if (isSide) {
        ctx.translate(80, 0);
        ctx.scale(0.82, 1);
        ctx.translate(-80, 0);
      }
      const hand = mixHands(changing.shape, shape as HandShape, changing.step);
      const { x, y, w, h } = hand.palm;
      const palm = (inset: number) => {
        ctx.beginPath();
        ctx.roundRect(x - w / 2 + inset, y - h / 2 + inset, w - inset * 2, h - inset * 2, 27 - inset);
        ctx.fillStyle = color;
        ctx.fill();
      };
      const fingers = () => hand.fingers.forEach(p => drawCapsule(p.x, p.y, p.w, p.h, p.rot, color, 9.5));
      if (!hand.curled) fingers();
      palm(0);
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      if (hand.curled) fingers();
      drawCapsule(hand.thumb.x, hand.thumb.y, hand.thumb.w, hand.thumb.h, hand.thumb.rot, color, 9.5);
      // Hide the ink where the fingers and thumb join an open palm.
      if (!hand.curled) palm(6);
      drawWristBridge(isSide ? "side" : "front", 58);
    } else if (isSide && shape === "open") {
      // Side-profile relaxed/open hand: thumb on forward edge (-X), curved dorsum on +X, fingers neatly stacked in profile.
      // Recessed middle/ring finger peeking behind for subtle 3D depth
      drawCapsule(89, 108, 21, 56, -0.06, color, 9.5);
      // Main side-profile hand blade (wrist -> curved dorsum -> natural index finger curve -> soft palm heel)
      ctx.beginPath();
      ctx.moveTo(57, 42);
      ctx.quadraticCurveTo(100, 38, 104, 62);
      ctx.quadraticCurveTo(105, 92, 91, 130);
      ctx.quadraticCurveTo(79, 140, 67, 128);
      ctx.quadraticCurveTo(58, 98, 57, 62);
      ctx.quadraticCurveTo(56, 46, 57, 42);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      // Subtle stacked-finger contour ticks near tips
      ctx.strokeStyle = "rgba(29,29,31,0.26)";
      ctx.lineWidth = 4.5;
      for (const [fx, fy] of [[82, 115], [89, 106]] as const) {
        ctx.beginPath();
        ctx.moveTo(fx, fy - 11);
        ctx.lineTo(fx - 2, fy + 9);
        ctx.stroke();
      }
      // Natural forward-angled opposable thumb along -X edge
      drawCapsule(51, 76, 21, 44, 0.28, color, 9.5);
      // Seamless fill bridge from thumb heel into palm
      ctx.beginPath();
      ctx.arc(64, 67, 13, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    } else if (isSide && shape === "point") {
      // Side-profile pointing hand: extended index finger along -X, compact curled fingers tucked on +X, thumb forward.
      drawCapsule(68, 112, 22, 66, 0.04, color, 9.5);
      // Narrower side-profile palm/back aligned to wrist pivot
      ctx.beginPath();
      ctx.roundRect(53, 38, 54, 54, [22, 24, 22, 22]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      // Seamless blend into pointing index finger
      ctx.beginPath();
      ctx.roundRect(60, 66, 17, 26, 8);
      ctx.fillStyle = color;
      ctx.fill();
      drawWristBridge("side", 58);
      // Compact curled middle/ring fingers tucked behind index
      drawCapsule(88, 86, 22, 28, -0.05, color, 9.5);
      drawCapsule(98, 81, 19, 24, -0.1, color, 9);
      // Tucked forward thumb
      drawCapsule(53, 72, 20, 36, 0.34, color, 9.5);
    } else if (isSide && (shape === "thumbs_up" || shape === "thumbs_down")) {
      // Side-profile thumbs-up / thumbs-down: compact fist with bold extended thumb.
      const thumbDir = shape === "thumbs_up" ? 1 : -1;
      drawCapsule(80 + thumbDir * 40, 66, 50, 23, thumbDir * -0.14, color, 10);
      ctx.beginPath();
      ctx.roundRect(52, 40, 56, 60, [22, 22, 24, 24]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      ctx.beginPath();
      ctx.arc(80 + thumbDir * 20, 68, 14, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      // Stacked side knuckles
      const fX = 80 - thumbDir * 10;
      drawCapsule(fX, 53, 32, 16, 0, color, 8.5);
      drawCapsule(fX, 69, 34, 16, 0, color, 8.5);
      drawCapsule(fX, 85, 30, 15, 0, color, 8.5);
    } else if (isSide && shape === "peace") {
      drawCapsule(72, 114, 21, 62, 0.12, color, 9.5);
      drawCapsule(90, 112, 21, 58, -0.1, color, 9.5);
      ctx.beginPath();
      ctx.roundRect(52, 38, 56, 54, [24, 24, 22, 22]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      drawCapsule(88, 86, 20, 26, -0.05, color, 9.5);
      drawCapsule(56, 70, 20, 36, 0.3, color, 9.5);
    } else if (isSide && shape === "ok") {
      drawCapsule(94, 110, 20, 50, -0.08, color, 9.5);
      drawCapsule(84, 106, 20, 48, -0.02, color, 9.5);
      ctx.beginPath();
      ctx.roundRect(52, 38, 56, 54, [24, 24, 22, 22]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      drawCapsule(55, 86, 19, 36, 0.25, color, 9.5);
      drawCapsule(64, 96, 19, 34, -0.35, color, 9.5);
    } else if (isSide && shape === "rock_on") {
      drawCapsule(66, 112, 21, 60, 0.08, color, 9.5);
      drawCapsule(96, 106, 19, 46, -0.12, color, 9.5);
      ctx.beginPath();
      ctx.roundRect(52, 38, 56, 54, [24, 24, 22, 22]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      drawCapsule(82, 86, 20, 26, 0, color, 9.5);
      drawCapsule(56, 70, 20, 36, 0.28, color, 9.5);
    } else if (isSide && shape === "finger_gun") {
      drawCapsule(66, 114, 21, 64, 0.04, color, 9.5);
      drawCapsule(82, 112, 20, 58, 0, color, 9.5);
      ctx.beginPath();
      ctx.roundRect(52, 38, 56, 54, [24, 24, 22, 22]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      drawCapsule(94, 84, 19, 24, -0.08, color, 9.5);
      drawCapsule(42, 62, 22, 46, 0.62, color, 9.5);
    } else if (isSide && shape === "pinch") {
      ctx.beginPath();
      ctx.roundRect(52, 38, 56, 52, [24, 24, 22, 22]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      drawCapsule(74, 98, 19, 40, -0.1, color, 9.5);
      drawCapsule(88, 95, 19, 36, -0.04, color, 9.5);
      drawCapsule(56, 92, 19, 36, 0.34, color, 9.5);
    } else if (isSide && shape === "fist") {
      // Side-profile closed fist: rounded dorsum on +X, curled front fingers on -X, wrapped forward thumb.
      ctx.beginPath();
      ctx.roundRect(52, 38, 56, 56, [24, 26, 22, 24]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      // Curled front finger stack in profile
      drawCapsule(68, 88, 23, 28, 0.06, color, 9.5);
      drawCapsule(86, 86, 21, 25, -0.06, color, 9.5);
      // Wrapped thumb resting neatly on the forward -X side
      drawCapsule(56, 70, 22, 38, 0.24, color, 9.5);
    } else if (isThreeQuarter && (shape === "open" || shape === "point" || shape === "fist")) {
      // Dedicated three-quarter hand silhouette: foreshortened angled palm, staggered tapered fingers, forward thumb, baked shading.
      if (shape === "open") {
        drawCapsule(104, 102, 18, 42, -0.16, color, 4.5); // far pinky
        drawCapsule(92, 112, 20, 49, -0.07, color, 4.5);  // ring
        drawCapsule(77, 115, 21, 54, 0.02, color, 4.5);   // middle
        drawCapsule(62, 109, 21, 49, 0.1, color, 4.5);    // leading index
        drawSculptedPalm(47, 38, 66, 56, true);
        // Seamless knuckle blend bridge
        ctx.beginPath();
        ctx.roundRect(53, 58, 54, 34, 15);
        ctx.fillStyle = color;
        ctx.fill();
        drawWristBridge("front", 59);
        drawCapsule(44, 73, 21, 42, 0.42, color, 4.8);
        ctx.beginPath();
        ctx.arc(58, 68, 13, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        // Soft thenar palm crease
        ctx.beginPath();
        ctx.arc(76, 72, 15, 0.4, 1.85);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(29,29,31,0.22)";
        ctx.stroke();
      } else if (shape === "point") {
        drawCapsule(64, 113, 22, 66, 0.05, color, 4.8);
        drawSculptedPalm(48, 38, 64, 54, true);
        ctx.beginPath();
        ctx.roundRect(56, 66, 17, 26, 8);
        ctx.fillStyle = color;
        ctx.fill();
        drawWristBridge("front", 58);
        drawCapsule(86, 86, 20, 28, -0.04, color, 4.5);
        drawCapsule(100, 82, 19, 24, -0.1, color, 4.5);
        drawCapsule(48, 72, 20, 38, 0.36, color, 4.8);
      } else {
        drawSculptedPalm(48, 38, 64, 56, true);
        drawWristBridge("front", 59);
        drawCapsule(62, 87, 21, 29, 0.04, color, 4.5);
        drawCapsule(79, 88, 21, 30, 0, color, 4.5);
        drawCapsule(95, 85, 19, 27, -0.08, color, 4.5);
        drawCapsule(54, 70, 34, 20, 0.18, color, 4.8);
      }
    } else if (shape === "open") {
      // 4 naturally proportioned tapered fingers (index -> pinky)
      drawCapsule(58, 109, 22, 48, 0.12, color, 4.6);  // index
      drawCapsule(78, 115, 22, 54, 0.02, color, 4.6);  // middle
      drawCapsule(97, 111, 21, 48, -0.08, color, 4.6); // ring
      drawCapsule(114, 100, 19, 38, -0.2, color, 4.6); // pinky

      // Sculpted Bézier palm / dorsum aligned cleanly to wrist pivot
      drawSculptedPalm(42, 38, 78, 56, !isBack);

      // Seamless fill bridge across knuckles
      ctx.beginPath();
      ctx.roundRect(49, 58, 65, 34, 15);
      ctx.fillStyle = color;
      ctx.fill();
      drawWristBridge("front", 60);

      if (isBack) {
        // Back of hand (dorsum): thumb tucked slightly behind the inner edge + subtle knuckle contour ticks
        drawCapsule(37, 74, 20, 38, 0.42, color, 9.5);
        ctx.beginPath();
        ctx.arc(50, 70, 12, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = "rgba(29,29,31,0.22)";
        ctx.lineWidth = 4.5;
        for (const [kx, ky] of [[60, 88], [79, 90], [97, 88], [112, 83]] as const) {
          ctx.beginPath();
          ctx.arc(kx, ky, 7, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        }
      } else {
        // Front of hand (palm): opposable thumb angled out + subtle palm crease
        drawCapsule(34, 70, 22, 42, 0.58, color, 9.5);
        ctx.beginPath();
        ctx.arc(49, 66, 13, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(79, 71, 17, 0.35, 1.85);
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(29,29,31,0.26)";
        ctx.stroke();
      }
    } else if (shape === "clap") {
      // Edge-on clapping palm: fingers held neatly together in a sleek side-edge silhouette
      drawCapsule(86, 100, 22, 62, -0.05, color, 9.5);
      ctx.beginPath();
      ctx.moveTo(57, 42);
      ctx.quadraticCurveTo(100, 38, 104, 62);
      ctx.quadraticCurveTo(106, 94, 92, 131);
      ctx.quadraticCurveTo(80, 141, 68, 129);
      ctx.quadraticCurveTo(58, 98, 57, 62);
      ctx.quadraticCurveTo(56, 46, 57, 42);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("side", 58);
      // Subtle finger-tip separation ticks along the outer edge
      ctx.strokeStyle = "rgba(29,29,31,0.28)";
      ctx.lineWidth = 4.5;
      for (const [fx, fy] of [[84, 115], [90, 105]] as const) {
        ctx.beginPath();
        ctx.moveTo(fx, fy - 12);
        ctx.lineTo(fx - 3, fy + 10);
        ctx.stroke();
      }
      // Opposable thumb angled neatly along the inner palm edge (-X)
      drawCapsule(51, 76, 21, 44, 0.26, color, 9.5);
      ctx.beginPath();
      ctx.arc(64, 68, 13, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    } else if (shape === "point") {
      // Extended pointing index finger + 3 curled fingers
      drawCapsule(62, 113, 23, 66, 0.04, color, 9.5);

      // Palm / dorsum
      ctx.beginPath();
      ctx.roundRect(42, 38, 76, 52, [24, 24, 26, 26]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();

      // Seamless blend into pointing index finger
      ctx.beginPath();
      ctx.roundRect(53, 66, 18, 26, 8);
      ctx.fillStyle = color;
      ctx.fill();
      drawWristBridge("front", 58);

      if (isBack) {
        ctx.beginPath();
        ctx.roundRect(76, 70, 44, 24, 11);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 9.5;
        ctx.strokeStyle = HAND_INK;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(60, 80);
        ctx.lineTo(112, 76);
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = "rgba(29,29,31,0.22)";
        ctx.stroke();
      } else {
        drawCapsule(84, 85, 21, 29, 0, color, 9.5);
        drawCapsule(101, 82, 20, 27, -0.05, color, 9.5);
        drawCapsule(116, 77, 18, 23, -0.1, color, 9.5);
        drawCapsule(45, 72, 21, 38, -0.52, color, 9.5);
      }
    } else if (shape === "peace") {
      if (isThreeQuarter) {
        ctx.translate(80, 0);
        ctx.scale(0.86, 1);
        ctx.translate(-80, 0);
      }
      drawCapsule(58, 112, 22, 62, 0.18, color, 4.6);
      drawCapsule(84, 114, 22, 64, -0.14, color, 4.6);
      drawSculptedPalm(44, 38, 76, 54, !isBack);
      ctx.beginPath();
      ctx.roundRect(50, 62, 42, 28, 12);
      ctx.fillStyle = color;
      ctx.fill();
      drawWristBridge("front", 58);
      drawCapsule(95, 86, 20, 28, -0.05, color, 9.5);
      drawCapsule(110, 81, 18, 24, -0.1, color, 9);
      drawCapsule(56, 72, 22, 38, 1.32, color, 9.5);
    } else if (shape === "ok") {
      if (isThreeQuarter) {
        ctx.translate(80, 0);
        ctx.scale(0.86, 1);
        ctx.translate(-80, 0);
      }
      drawCapsule(79, 112, 21, 52, 0.04, color, 4.6);
      drawCapsule(97, 110, 21, 48, -0.08, color, 4.6);
      drawCapsule(114, 100, 19, 38, -0.18, color, 4.6);
      drawSculptedPalm(44, 38, 76, 56, !isBack);
      ctx.beginPath();
      ctx.roundRect(66, 62, 48, 30, 14);
      ctx.fillStyle = color;
      ctx.fill();
      drawWristBridge("front", 58);
      // Curved index & thumb forming the OK ring
      drawCapsule(58, 86, 19, 34, 0.42, color, 9.5);
      drawCapsule(46, 84, 19, 34, -0.38, color, 9.5);
    } else if (shape === "rock_on") {
      if (isThreeQuarter) {
        ctx.translate(80, 0);
        ctx.scale(0.86, 1);
        ctx.translate(-80, 0);
      }
      drawCapsule(58, 112, 22, 60, 0.1, color, 4.6);
      drawCapsule(112, 104, 19, 46, -0.16, color, 4.6);
      drawSculptedPalm(44, 38, 76, 54, !isBack);
      ctx.beginPath();
      ctx.roundRect(50, 62, 64, 26, 12);
      ctx.fillStyle = color;
      ctx.fill();
      drawWristBridge("front", 58);
      drawCapsule(75, 86, 20, 28, 0, color, 9.5);
      drawCapsule(92, 86, 20, 28, -0.04, color, 9.5);
      drawCapsule(56, 70, 22, 40, 1.35, color, 9.5);
    } else if (shape === "finger_gun") {
      if (isThreeQuarter) {
        ctx.translate(80, 0);
        ctx.scale(0.86, 1);
        ctx.translate(-80, 0);
      }
      drawCapsule(62, 114, 23, 66, 0.04, color, 4.6);
      drawCapsule(80, 112, 21, 60, 0.02, color, 4.6);
      drawSculptedPalm(44, 38, 76, 54, !isBack);
      ctx.beginPath();
      ctx.roundRect(52, 62, 40, 26, 12);
      ctx.fillStyle = color;
      ctx.fill();
      drawWristBridge("front", 58);
      drawCapsule(95, 86, 20, 28, -0.05, color, 9.5);
      drawCapsule(110, 81, 18, 24, -0.1, color, 9);
      drawCapsule(36, 62, 22, 46, 0.62, color, 9.5);
    } else if (shape === "pinch") {
      if (isThreeQuarter) {
        ctx.translate(80, 0);
        ctx.scale(0.86, 1);
        ctx.translate(-80, 0);
      }
      drawSculptedPalm(44, 38, 74, 54, !isBack);
      drawWristBridge("front", 58);
      drawCapsule(66, 98, 20, 42, -0.16, color, 9.5);
      drawCapsule(80, 98, 20, 42, 0.05, color, 9.5);
      drawCapsule(95, 92, 19, 34, 0.12, color, 9.5);
      drawCapsule(108, 86, 18, 30, 0.15, color, 9.5);
      drawCapsule(52, 92, 20, 38, 0.36, color, 9.5);
    } else if (shape === "thumbs_up" || shape === "thumbs_down") {
      const thumbDir = shape === "thumbs_up" ? 1 : -1;
      drawCapsule(80 + thumbDir * 44, 66, 54, 24, thumbDir * -0.14, color, 10);
      ctx.beginPath();
      ctx.roundRect(46, 40, 68, 60, [24, 24, 26, 26]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("front", 60);
      ctx.beginPath();
      ctx.arc(80 + thumbDir * 24, 68, 15, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      const fX = 80 - thumbDir * 14;
      drawCapsule(fX, 50, 40, 17, 0, color, 8.5);
      drawCapsule(fX, 66, 42, 17, 0, color, 8.5);
      drawCapsule(fX, 82, 40, 17, 0, color, 8.5);
      drawCapsule(fX, 95, 34, 15, 0, color, 8.5);
    } else if (shape === "pinch-thumb") {
      // Palm-connected thumb pinching cleanly onto the front margin of a flat document/book/phone
      drawCapsule(48, 68, 24, 30, 0.1, color, 9.5);
      drawCapsule(68, 72, 42, 21, 0.14, color, 9.5);
      ctx.beginPath();
      ctx.arc(54, 70, 11, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    } else if (shape === "top-carry") {
      // Back-of-hand knuckles wrapping cleanly OVER a top handle (briefcase, lantern, astrolabe)
      ctx.beginPath();
      ctx.roundRect(42, 38, 78, 48, [24, 24, 18, 18]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("front", 58);
      drawCapsule(54, 84, 21, 28, 0, color, 9.5);
      drawCapsule(73, 86, 21, 30, 0, color, 9.5);
      drawCapsule(92, 85, 21, 28, 0, color, 9.5);
      drawCapsule(109, 80, 19, 24, -0.08, color, 9.5);
    } else if (shape === "grip-back") {
      // Back palm + wrist heel supporting the held object from behind (z = -0.010)
      ctx.beginPath();
      ctx.roundRect(41, 38, 78, 58, [26, 26, 28, 28]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("front", 60);
    } else if (shape === "grip-front") {
      // Front curled fingers + wrapped thumb gripping OVER the handle (z = +0.006)
      drawCapsule(56, 86, 21, 30, 0, color, 9.5);
      drawCapsule(75, 88, 21, 32, 0, color, 9.5);
      drawCapsule(93, 87, 21, 30, 0, color, 9.5);
      drawCapsule(109, 82, 19, 26, -0.08, color, 9.5);
      drawCapsule(60, 68, 44, 21, 0.14, color, 9.5);
    } else if (isBack) {
      // Back of fist (dorsum): compact rounded hand with smooth back + subtle knuckle ridges
      ctx.beginPath();
      ctx.roundRect(41, 38, 78, 56, [26, 26, 24, 24]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("front", 60);
      ctx.strokeStyle = "rgba(29,29,31,0.24)";
      ctx.lineWidth = 4.5;
      for (const [kx, ky] of [[56, 82], [74, 84], [92, 83], [108, 78]] as const) {
        ctx.beginPath();
        ctx.arc(kx, ky, 7, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    } else {
      // Front of fist: compact rounded fist with 4 curled fingers + wrapped thumb from -X side
      ctx.beginPath();
      ctx.roundRect(41, 38, 78, 56, [26, 26, 26, 26]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = HAND_INK;
      ctx.stroke();
      drawWristBridge("front", 60);

      drawCapsule(55, 86, 21, 30, 0, color, 9.5);
      drawCapsule(74, 88, 21, 32, 0, color, 9.5);
      drawCapsule(92, 87, 21, 30, 0, color, 9.5);
      drawCapsule(109, 82, 19, 26, -0.08, color, 9.5);
      drawCapsule(60, 69, 44, 21, 0.12, color, 9.5);
    }
    ctx.restore();

    // Pass 1: Build a bold outer ink silhouette halo matching HoseLimb's outline weight without thickening interior finger lines.
    const halo = getScratchCanvas("halo");
    const hCtx = halo.getContext("2d");
    if (hCtx) {
      hCtx.clearRect(0, 0, HAND_CANVAS_SIZE, HAND_CANVAS_SIZE);
      hCtx.globalCompositeOperation = "source-over";
      const haloR = thin ? 2 : isOverlayLayer ? 7 : 10;
      const haloSteps = 16;
      for (let i = 0; i < haloSteps; i++) {
        const a = (i / haloSteps) * Math.PI * 2;
        hCtx.drawImage(src, Math.cos(a) * haloR, Math.sin(a) * haloR);
      }
      hCtx.globalCompositeOperation = "source-in";
      hCtx.fillStyle = HAND_INK;
      hCtx.fillRect(0, 0, HAND_CANVAS_SIZE, HAND_CANVAS_SIZE);
      hCtx.globalCompositeOperation = "source-over";
      outCtx.drawImage(halo, 0, 0);
    }

    // Pass 2: Composite the crisp interior hand art over the bold silhouette halo.
    outCtx.drawImage(src, 0, 0);

    // Pass 3: For bare-skin wrists (sleeveless / short / rolled), place an un-inked circular skin blend cap
    // centered on the wrist pivot (80, 48) so the forearm flows into the palm with zero ink seam across the wrist
    // and stays concentric under wrist flexion.
    if (seamlessWrist) {
      const cx = HAND_CANVAS_PAD + 80;
      const cy = HAND_CANVAS_PAD + 48;
      const r = wristPx / 2;
      // Clear any top-of-wrist halo ink protruding above the pivot line inside the forearm width.
      outCtx.save();
      outCtx.globalCompositeOperation = "destination-out";
      outCtx.beginPath();
      outCtx.rect(cx - r - 2, 0, (r + 2) * 2, cy - 2);
      outCtx.fill();
      outCtx.restore();

      // Fill a clean skin bridge centered at the wrist pivot so bare forearm skin blends seamlessly into the palm.
      outCtx.save();
      outCtx.fillStyle = color;
      outCtx.beginPath();
      outCtx.arc(cx, cy, r, 0, Math.PI * 2);
      outCtx.fill();
      outCtx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  handTexCache.set(key, tex);
  if (handTexCache.size > HAND_TEX_MAX) {
    const [oldest, oldTex] = handTexCache.entries().next().value!;
    handTexCache.delete(oldest);
    oldTex.dispose();
  }
  return tex;
}

const CartoonHand2D: React.FC<{
  shape: HandTexShape;
  color: string;
  side: "left" | "right";
  facing?: HandFacing;
  sideDir?: -1 | 1;
  flipThumb?: boolean;
  z?: number;
  rotationZ?: number;
  wristWidth?: number;
  bareWrist?: boolean;
  /** The shape the fingers are changing from, and how far along they are. */
  from?: { shape: HandShape; step: number } | undefined;
}> = ({ shape, color, side, facing = "front", sideDir = 1, flipThumb = false, z = 0.004, rotationZ = 0, wristWidth = 0.104, bareWrist = false, from }) => {
  const shading = React.useContext(ShadingContext);
  const thin = useInkWeight() < 1;
  const tex = cartoonHandTexture(shape, color, side, facing, flipThumb, from, sideDir, wristWidth, bareWrist, thin);
  // Pivot at the wrist joint [0, 0] so wrist flexion stays seamlessly connected to the forearm/cuff.
  return (
    <group position={[0, 0, z]} rotation={[0, 0, rotationZ]}>
      <mesh position={[0, -0.05, 0]} userData={thin ? { cutout: true } : {}}>
        <planeGeometry args={[HAND_PLANE_SIZE, HAND_PLANE_SIZE]} />
        <meshStandardMaterial
          map={tex}
          emissiveMap={tex}
          emissive={shading.tint}
          emissiveIntensity={shading.emissiveIntensity}
          roughness={0.78}
          metalness={0.02}
          transparent
          // In the realistic look the hand keeps its depth, so smoke behind a person is not drawn over it.
          alphaTest={thin ? 0.3 : 0.04}
          side={THREE.DoubleSide}
          depthWrite={thin}
        />
      </mesh>
    </group>
  );
};

/** Graceful downward-sweeping tapered whisker (historical Ming/imperial Chinese bāzìhú 八字胡). */
function makeDroopingWhiskerShape(side: 1 | -1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(side * 0.016, 0.046);
  s.quadraticCurveTo(side * 0.14, 0.035, side * 0.195, -0.04);
  s.quadraticCurveTo(side * 0.225, -0.105, side * 0.205, -0.175);
  s.quadraticCurveTo(side * 0.165, -0.105, side * 0.138, -0.028);
  s.quadraticCurveTo(side * 0.09, 0.004, side * 0.016, 0.006);
  s.closePath();
  return s;
}

/**
 * One half of a classic upper-lip mustache: full and rounded under the nose, parted at the
 * philtrum, tapering outward to a tip that flicks slightly up. side = -1 (viewer's left) or 1.
 */
function makeMustacheLobeShape(side: 1 | -1, scale = 1): THREE.Shape {
  const p = (x: number, y: number): [number, number] => [side * x * scale, y * scale];
  const s = new THREE.Shape();
  s.moveTo(...p(0.012, 0.05));
  s.quadraticCurveTo(...p(0.06, 0.078), ...p(0.115, 0.06));
  s.quadraticCurveTo(...p(0.175, 0.04), ...p(0.205, 0.012));
  s.quadraticCurveTo(...p(0.228, -0.002), ...p(0.242, 0.022));
  s.quadraticCurveTo(...p(0.236, -0.022), ...p(0.19, -0.03));
  s.quadraticCurveTo(...p(0.12, -0.044), ...p(0.06, -0.026));
  s.quadraticCurveTo(...p(0.028, -0.016), ...p(0.012, 0.0));
  s.closePath();
  return s;
}

const MUSTACHE_L = makeMustacheLobeShape(-1);
const MUSTACHE_R = makeMustacheLobeShape(1);
/** Slightly smaller upper-lip mustache that sits inside beards and goatees. */
const BEARD_MUSTACHE_L = makeMustacheLobeShape(-1, 0.9);
const BEARD_MUSTACHE_R = makeMustacheLobeShape(1, 0.9);

/** Upper-lip mustache: two parted lobes with an ink outline and a few hair-strand strokes. */
const Mustache2D: React.FC<{ color: string; small?: boolean; z?: number }> = ({ color, small = false, z = 0.002 }) => {
  const k = small ? 0.9 : 1;
  const strand = shadeHex(color, 0.55);
  return (
    <group position={[0, 0, z]}>
      <Shape2DPart shape={small ? BEARD_MUSTACHE_L : MUSTACHE_L} color={color} outlineScale={[1.07, 1.16]} castShadow={false} />
      <Shape2DPart shape={small ? BEARD_MUSTACHE_R : MUSTACHE_R} color={color} outlineScale={[1.07, 1.16]} castShadow={false} />
      {([-1, 1] as const).flatMap(side => [
        [0.05, 0.03, 0.5],
        [0.1, 0.022, 0.62],
        [0.15, 0.01, 0.78],
      ].map(([x, y, rot], i) => (
        <Flat2DPart
          key={`${side}-${i}`}
          w={0.01 * k}
          h={0.042 * k}
          r={0.005 * k}
          color={strand}
          outline={false}
          castShadow={false}
          position={[side * x! * k, y! * k, 0.004]}
          rotationZ={side * rot!}
        />
      )))}
    </group>
  );
};

const DROOPING_WHISKER_L = makeDroopingWhiskerShape(-1);
const DROOPING_WHISKER_R = makeDroopingWhiskerShape(1);

/** A chin beard: inked wavy silhouette with darker and lighter locks for volume. */
const FrontBeard: React.FC<{ style: FrontBeardStyle; color: string }> = ({ style, color }) => {
  const { outline: points, shadows, lights } = FRONT_BEARDS[style];
  return (
    <group>
      <Smooth points={points} color={color} ink={0.015} />
      {shadows.map((pts, i) => <OutlinePart key={`s${i}`} pts={pts} color={shadeHex(color, 0.8)} ink={0} position={[0, 0, 0.003]} />)}
      {lights.map((pts, i) => <OutlinePart key={`l${i}`} pts={pts} color={shadeHex(color, 1.16)} ink={0} position={[0, 0, 0.004]} />)}
    </group>
  );
};

/** Lower-jaw 5-o'clock shadow contour that matches the exact rounded chin & cheek curve of the head (w=0.82, h=0.88, r=0.36 at y=0.42). */
function makeJawStubbleShape(): THREE.Shape {
  const hw = 0.402;
  const r = 0.352;
  const bottomY = -0.012;
  const arcY = bottomY + r; // 0.34
  const arcX = hw - r;      // 0.05
  const s = new THREE.Shape();
  s.moveTo(-hw, 0.36);
  s.lineTo(-hw, arcY);
  s.absarc(-arcX, arcY, r, Math.PI, Math.PI * 1.5, false);
  s.lineTo(arcX, bottomY);
  s.absarc(arcX, arcY, r, -Math.PI * 0.5, 0, false);
  s.lineTo(hw, 0.36);
  // Sculpted natural cheek & upper-lip hairline (stays cleanly below the nose at y=0.302 and frames the mouth at y=0.21)
  s.quadraticCurveTo(0.28, 0.25, 0.14, 0.282);
  s.quadraticCurveTo(0, 0.292, -0.14, 0.282);
  s.quadraticCurveTo(-0.28, 0.25, -hw, 0.36);
  s.closePath();
  return s;
}

/** Side hair worn under the hats that older scripts pick as a hair style. */
const LEGACY_SIDE_HAIR: Record<string, string> = { papal_tiara: "slick", mitre: "slick", crown: "long", helmet: "slick", cap: "slick" };
const JAW_STUBBLE = makeJawStubbleShape();
const STUBBLE_DOTS: ReadonlyArray<readonly [number, number]> = [
  [-0.29, 0.21], [-0.21, 0.13], [-0.11, 0.07], [0, 0.05], [0.11, 0.07], [0.21, 0.13], [0.29, 0.21],
  [-0.25, 0.17], [-0.06, 0.10], [0.06, 0.10], [0.25, 0.17],
];

const ROLE_COLORS: Record<CharacterSpec["role"], { skin: string; hair: string; outfit: string }> = {
  founder: { skin: "#F3C39B", hair: "#2B2D34", outfit: "#23262E" },
  executive: { skin: "#F0C5A2", hair: "#3B3E47", outfit: "#2C3E66" },
  worker: { skin: "#E5B28A", hair: "#4E342E", outfit: "#4A8FE7" },
  scientist: { skin: "#F5CBA7", hair: "#6B7280", outfit: "#F5F7FA" },
  soldier: { skin: "#E2B18C", hair: "#3A312A", outfit: "#4B644A" },
  leader: { skin: "#F1C29B", hair: "#4B4F58", outfit: "#3B2F63" },
  citizen: { skin: "#DDA67E", hair: "#2E2421", outfit: "#E76F51" },
  narrator: { skin: "#F2C6A0", hair: "#3E2723", outfit: "#2A9D8F" },
};

/** Tapered curved smile or frown mouth shape (fuller at center, finely pointed at corners). */
function makeCurvedMouthShape(w: number, curve: number, thickness: number): THREE.Shape {
  const hw = w / 2;
  const ht = thickness / 2;
  const endHt = Math.min(ht * 0.28, 0.0045);
  const s = new THREE.Shape();
  s.moveTo(-hw, endHt);
  s.quadraticCurveTo(0, curve + ht, hw, endHt);
  s.lineTo(hw, -endHt);
  s.quadraticCurveTo(0, curve - ht, -hw, -endHt);
  s.closePath();
  return s;
}

function makeMonkeyFaceMaskShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Realistic sculpted simian heart/widow's-peak face mask: crisp brow arches, softer temple pinch, full rounded muzzle
  s.moveTo(0, 0.555);
  // Right brow arch curving cleanly over the eye socket
  s.bezierCurveTo(0.095, 0.675, 0.285, 0.685, 0.335, 0.545);
  // Natural zygomatic/temple contour
  s.bezierCurveTo(0.355, 0.465, 0.315, 0.405, 0.295, 0.365);
  // Fuller, rounder simian muzzle & cheek pads
  s.bezierCurveTo(0.385, 0.305, 0.39, 0.165, 0.285, 0.068);
  // Contoured simian chin
  s.bezierCurveTo(0.195, 0.012, 0.085, 0.004, 0, 0.004);
  // Mirror left half
  s.bezierCurveTo(-0.085, 0.004, -0.195, 0.012, -0.285, 0.068);
  s.bezierCurveTo(-0.39, 0.165, -0.385, 0.305, -0.295, 0.365);
  s.bezierCurveTo(-0.315, 0.405, -0.355, 0.465, -0.335, 0.545);
  s.bezierCurveTo(-0.285, 0.685, -0.095, 0.675, 0, 0.555);
  s.closePath();
  return s;
}

function makeMonkeyProfileSnoutShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Protruding curved simian muzzle/snout for 3/4 and side views (replaces pointy human nose with authentic primate snout)
  s.moveTo(0.12, 0.42);
  s.bezierCurveTo(0.24, 0.40, 0.34, 0.35, 0.36, 0.27);
  s.bezierCurveTo(0.38, 0.18, 0.33, 0.09, 0.21, 0.04);
  s.bezierCurveTo(0.11, 0.01, 0.02, 0.03, -0.04, 0.12);
  s.bezierCurveTo(-0.06, 0.24, 0.0, 0.38, 0.12, 0.42);
  s.closePath();
  return s;
}

function makeMonkeyCheekTuftShape(side: -1 | 1): THREE.Shape {
  const s = new THREE.Shape();
  // Soft curved layered simian cheek fur tufts (organic curves instead of rigid triangles)
  s.moveTo(side * 0.32, 0.39);
  s.quadraticCurveTo(side * 0.44, 0.38, side * 0.485, 0.34);
  s.quadraticCurveTo(side * 0.44, 0.31, side * 0.41, 0.285);
  s.quadraticCurveTo(side * 0.48, 0.265, side * 0.505, 0.22);
  s.quadraticCurveTo(side * 0.44, 0.20, side * 0.39, 0.185);
  s.quadraticCurveTo(side * 0.44, 0.15, side * 0.42, 0.115);
  s.quadraticCurveTo(side * 0.35, 0.115, side * 0.28, 0.13);
  s.closePath();
  return s;
}

const FRONT_EAR_L = makeEarShape(-1, "front");
const FRONT_EAR_R = makeEarShape(1, "front");
const FRONT_CONCHA_L = makeEarConchaShape(-1);
const FRONT_CONCHA_R = makeEarConchaShape(1);
const FRONT_NOSE_SHAPES: Record<NoseShapeKind, ReturnType<typeof makeFrontNoseShapes>> = {
  straight: makeFrontNoseShapes("straight"),
  button: makeFrontNoseShapes("button"),
  aquiline: makeFrontNoseShapes("aquiline"),
  broad: makeFrontNoseShapes("broad"),
};
const FACE_CORE_SHADOW_GEO = new THREE.ShapeGeometry(makeFaceCoreShadowShape(), 16);
const BLINK_ARC_SHAPE = makeBlinkArcShape(0.148, 0.024, 0.017);
const EYELID_CREASE = makeEyelidCreaseShape(0.145, 0.022);
const MONKEY_FACE_MASK = makeMonkeyFaceMaskShape();
const MONKEY_PROFILE_SNOUT = makeMonkeyProfileSnoutShape();
const MONKEY_CHEEK_TUFT_L = makeMonkeyCheekTuftShape(-1);
const MONKEY_CHEEK_TUFT_R = makeMonkeyCheekTuftShape(1);
const FOOTWEAR_SHAPES = {
  shoes: makeFootwearShape("shoes"),
  sneakers: makeFootwearShape("sneakers"),
  boots: makeFootwearShape("boots"),
  barefoot: makeFootwearShape("barefoot"),
  "barefoot-front": makeFootwearShape("barefoot-front"),
  "barefoot-back": makeFootwearShape("barefoot-back"),
  back: makeFootwearShape("back"),
};
const BOOT_SHAFT_SHAPE = makeBootShaftShape();

/**
 * Shin-aligned boot shaft pivoting on the ankle joint at (0, 0). Drawn at the same depth as the boot foot so both
 * ink outlines sit behind both fills: the shaft and foot read as one seamless boot at every ankle bend.
 */
const BootShaft2D: React.FC<{ style: string; shoeColor: string; rotZ: number; widthScale: number }> = ({ style, shoeColor, rotZ, widthScale }) => (
  <group rotation={[0, 0, rotZ]} scale={[widthScale, 1, 1]}>
    <Shape2DPart shape={BOOT_SHAFT_SHAPE} color={shoeColor} finish={style === "greaves" ? "metal" : "leather"} outlineScale={[1.14, 1.05]} outlineOffset={[0, -0.003]} castShadow={false} />
    {/* Turned-down top rim so the boot's opening reads clearly against the trouser */}
    <Flat2DPart w={0.156} h={0.026} r={0.01} color={shadeHex(shoeColor, 0.8)} outline={false} castShadow={false} position={[0, BOOT_SHAFT_TOP - 0.012, 0.006]} />
    {style === "greaves" && (
      <Flat2DPart w={0.14} h={0.038} r={0.014} color="#E6B84C" finish="metal" outline={false} castShadow={false} position={[0, 0.095, 0.008]} />
    )}
  </group>
);

/** Sculpted anatomical vector footwear & bare-foot component across front, 3/4, side, and back views. */
const Footwear2D: React.FC<{
  style: string;
  shoeColor: string;
  skin: string;
  isBack?: boolean;
  isFront?: boolean;
  bareShin?: boolean;
  isPapal?: boolean;
  /** Ankle bend: boot-shaft rotation in this component's local frame (see `footwearShaftRotZ`). */
  shaftRotZ?: number;
  /** Build-aware limb width so the boot shaft always covers the shin. */
  shaftWidthScale?: number;
}> = ({ style, shoeColor, skin, isBack = false, isFront = false, bareShin = false, isPapal = false, shaftRotZ = 0, shaftWidthScale = 1 }) => {
  const skinShade = shadeHex(skin, 0.78);
  const skinCrease = shadeHex(skin, 0.54);
  const shaft = hasBootShaft(style) ? (
    <BootShaft2D style={style} shoeColor={shoeColor} rotZ={shaftRotZ} widthScale={shaftWidthScale} />
  ) : null;
  if (isBack) {
    if (style === "barefoot") {
      return (
        <group position={[0, 0.018, 0]}>
          <Shape2DPart shape={FOOTWEAR_SHAPES["barefoot-back"]} color={skin} outlineScale={[1.12, 1.08]} outlineOffset={[0, 0.0054]} castShadow={false} />
          {/* Subtle Achilles tendon vertical contour */}
          <Flat2DPart w={0.014} h={0.055} r={0.007} color={skinShade} outline={false} castShadow={false} position={[0, 0.012, 0.005]} />
          {bareShin && (
            <Flat2DPart w={0.118} h={0.036} r={0.016} color={skin} outline={false} castShadow={false} position={[0, 0.052, 0.006]} />
          )}
        </group>
      );
    }
    return (
      <>
        {shaft}
        <group position={[0, 0.018, 0]}>
          <Shape2DPart shape={FOOTWEAR_SHAPES.back} color={shoeColor} finish="leather" outlineScale={[1.14, 1.08]} outlineOffset={[0, 0.0054]} castShadow={false} />
          <Flat2DPart w={0.21} h={0.03} r={0.012} color={style === "sneakers" ? "#F8FAFC" : "#111827"} outline={false} castShadow={false} position={[0, -0.054, 0.006]} />
        </group>
      </>
    );
  }
  if (style === "barefoot") {
    if (isFront) {
      return (
        <group position={[FOOTWEAR_ANKLE_OFFSET_X, 0.018, 0]}>
          <Shape2DPart shape={FOOTWEAR_SHAPES["barefoot-front"]} color={skin} outlineScale={[1.1, 1.08]} outlineOffset={[0, 0.0053]} castShadow={false} />
          {/* Delicate inter-toe crease ticks separating big toe through pinky */}
          {([-0.052, -0.008, 0.032, 0.068] as const).map((tx, ti) => (
            <Flat2DPart key={ti} w={0.008} h={0.024 - ti * 0.003} r={0.004} color={skinCrease} outline={false} castShadow={false} position={[tx, -0.052 + ti * 0.003, 0.007]} rotationZ={-0.08 * ti} />
          ))}
          {/* Subtle dorsal forefoot shadow */}
          <Flat2DPart w={0.12} h={0.016} r={0.008} color={skinShade} outline={false} castShadow={false} position={[-0.01, -0.015, 0.005]} />
          {bareShin && (
            <Flat2DPart w={0.1} h={0.034} r={0.016} color={skin} outline={false} castShadow={false} position={[-FOOTWEAR_ANKLE_OFFSET_X, 0.048, 0.008]} />
          )}
        </group>
      );
    }
    return (
      <group position={[FOOTWEAR_ANKLE_OFFSET_X, 0.018, 0]}>
        <Shape2DPart shape={FOOTWEAR_SHAPES.barefoot} color={skin} outlineScale={[1.1, 1.08]} outlineOffset={[0, 0.0053]} castShadow={false} />
        {/* Soft plantar arch shadow + delicate toe-separation crease (replaces solid black toe block) */}
        <Flat2DPart w={0.072} h={0.015} r={0.007} color={skinShade} outline={false} castShadow={false} position={[-0.004, -0.05, 0.005]} rotationZ={0.06} />
        <Flat2DPart w={0.008} h={0.022} r={0.004} color={skinCrease} outline={false} castShadow={false} position={[0.106, -0.034, 0.007]} rotationZ={-0.2} />
        <Flat2DPart w={0.007} h={0.017} r={0.0035} color={skinCrease} outline={false} castShadow={false} position={[0.086, -0.038, 0.007]} rotationZ={-0.14} />
        {bareShin && (
          <Flat2DPart w={0.104} h={0.034} r={0.016} color={skin} outline={false} castShadow={false} position={[-FOOTWEAR_ANKLE_OFFSET_X, 0.048, 0.008]} />
        )}
      </group>
    );
  }
  if (style === "sandals" || style === "waraji") {
    return (
      <group position={[FOOTWEAR_ANKLE_OFFSET_X, 0.018, 0]}>
        <Shape2DPart shape={FOOTWEAR_SHAPES.barefoot} color={skin} outlineScale={[1.1, 1.08]} outlineOffset={[0, 0.0053]} castShadow={false} />
        <Flat2DPart w={0.26} h={0.034} r={0.014} color={shoeColor} finish="leather" outline={false} castShadow={false} position={[0.016, -0.054, 0.006]} />
        <Flat2DPart w={0.13} h={0.03} r={0.012} color={shoeColor} finish="leather" outline={false} castShadow={false} position={[0.03, 0.002, 0.008]} rotationZ={-0.24} />
        {style === "waraji" && (
          <Flat2DPart w={0.13} h={0.026} r={0.01} color={shoeColor} outline={false} castShadow={false} position={[-0.04, 0.06, 0.008]} />
        )}
        {bareShin && (
          <Flat2DPart w={0.102} h={0.032} r={0.015} color={skin} outline={false} castShadow={false} position={[-FOOTWEAR_ANKLE_OFFSET_X, 0.048, 0.007]} />
        )}
      </group>
    );
  }
  if (style === "sneakers") {
    return (
      <group position={[FOOTWEAR_ANKLE_OFFSET_X, 0.018, 0]}>
        <Shape2DPart shape={FOOTWEAR_SHAPES.sneakers} color={shoeColor} finish="fabric" outlineScale={[1.09, 1.08]} outlineOffset={[0, 0.0054]} castShadow={false} />
        <Flat2DPart w={0.265} h={0.032} r={0.012} color="#F8FAFC" outline={false} castShadow={false} position={[0.016, -0.054, 0.005]} />
        <Flat2DPart w={0.08} h={0.028} r={0.012} color="#F8FAFC" outline={false} castShadow={false} position={[0.108, -0.026, 0.008]} />
        <Flat2DPart w={0.085} h={0.02} r={0.008} color="#F8FAFC" outline={false} castShadow={false} position={[0.022, 0.012, 0.011]} rotationZ={-0.22} />
      </group>
    );
  }
  if (style === "boots" || style === "combat-boots" || style === "greaves") {
    return (
      <>
        {shaft}
        <group position={[FOOTWEAR_ANKLE_OFFSET_X, 0.018, 0]}>
          <Shape2DPart shape={FOOTWEAR_SHAPES.boots} color={shoeColor} finish={style === "greaves" ? "metal" : "leather"} outlineScale={[1.1, 1.08]} outlineOffset={[0, 0.0054]} castShadow={false} />
          <Flat2DPart w={0.265} h={0.032} r={0.012} color="#111827" outline={false} castShadow={false} position={[0.014, -0.054, 0.007]} />
          {style === "combat-boots" && (
            <Flat2DPart w={0.09} h={0.022} r={0.008} color="#94A3B8" finish="metal" outline={false} castShadow={false} position={[0.008, 0.042, 0.008]} />
          )}
        </group>
      </>
    );
  }
  return (
    <group position={[FOOTWEAR_ANKLE_OFFSET_X, 0.018, 0]}>
      <Shape2DPart shape={FOOTWEAR_SHAPES.shoes} color={shoeColor} finish="leather" outlineScale={[1.09, 1.08]} outlineOffset={[0, 0.0054]} castShadow={false} />
      <Flat2DPart w={0.265} h={0.026} r={0.01} color="#111827" outline={false} castShadow={false} position={[0.016, -0.056, 0.006]} />
      <Flat2DPart w={0.08} h={0.02} r={0.009} color="#FFFFFF" outline={false} castShadow={false} position={[0.085, 0.008, 0.008]} rotationZ={-0.18} />
      {isPapal && (
        <Flat2DPart w={0.065} h={0.045} r={0.014} color="#E6B84C" finish="metal" outline={false} castShadow={false} position={[0.025, 0.022, 0.011]} />
      )}
    </group>
  );
};

/** Curved tapered limb: a flat ribbon along a Bézier centreline with joint crease, optional cuff, sleeve split, shoulder blend, and ink ribbon behind it. */
const HoseLimb: React.FC<{
  root: [number, number];
  upperRot: number;
  lowerRot: number;
  upperLen: number;
  lowerLen: number;
  width: RibbonWidth;
  color: string;
  z: number;
  cuffColor?: string;
  blendShoulder?: boolean;
  sleeveSplit?: SleeveRenderConfig["split"];
  /** Terminates the distal end cleanly at the wrist pivot (no protruding round ink cap into the palm). */
  wristJoin?: boolean;
  /** Terminates the distal end flat (no protruding round cap below ankle/footwear). */
  flatDistal?: boolean;
  /** Optional continuous curved ink stroke instead of a jointed elbow (hoseLimb.ts). */
  inkPath?: InkPath;
  /** Knee/elbow geometry style: `"hose"` quadratic Bézier (default) or `"jointed"` tight rounded corner. */
  bendStyle?: "hose" | "jointed";
}> = ({ root, upperRot, lowerRot, upperLen, lowerLen, width, color, z, cuffColor, blendShoulder = false, sleeveSplit, wristJoin = false, flatDistal = false, inkPath, bendStyle = "hose" }) => {
  const pad = OUTLINE_PAD * useInkWeight();
  const shading = React.useContext(ShadingContext);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  const distalEmissive = useMemo(
    () => (sleeveSplit ? new THREE.Color(sleeveSplit.distalColor).multiply(new THREE.Color(shading.tint)) : null),
    [sleeveSplit, shading.tint],
  );
  // Rebuild only when the pose changes by ≥0.01 rad.
  const r1 = Math.round(upperRot * 100) / 100;
  const r2 = Math.round(lowerRot * 100) / 100;
  const wKey = typeof width === "number" ? `${width}` : width.join("-");
  const distalInkPad = wristJoin ? pad * 1.45 : pad * 2;
  const inkW: RibbonWidth = typeof width === "number"
    ? (wristJoin ? [width + pad * 2, width + pad * 2, width + distalInkPad] : width + pad * 2)
    : [width[0] + pad * 2, width[1] + pad * 2, width[2] + distalInkPad];
  const inkKey = typeof inkW === "number" ? `${inkW}` : inkW.join("-");
  // Shared LRU-cached geometry (disposed on eviction) instead of a new, never-disposed one per pose.
  // Ink-path mix and sag are rounded like the angles so the shared geometry cache stays small.
  const inkMix = inkPath?.mode === "continuous" ? Math.round((inkPath.mix ?? 1) * 50) / 50 : 0;
  const inkSag = inkMix > 0 ? Math.round((inkPath?.sag ?? 0) * 200) / 200 : 0;
  const isJointed = bendStyle === "jointed";
  const key = `${root[0]},${root[1]},${r1},${r2},${upperLen},${lowerLen}${inkMix > 0 ? `,c${inkMix},${inkSag}` : ""}${isJointed ? ",j" : ""}`;
  const fullPts = useMemo(
    () =>
      isJointed
        ? jointedLimbPoints(root, r1, r2, upperLen, lowerLen)
        : hoseLimbPoints(root, r1, r2, upperLen, lowerLen, 12, inkMix > 0 ? { mode: "continuous", sag: inkSag, mix: inkMix } : undefined),
    [root[0], root[1], r1, r2, upperLen, lowerLen, inkMix, inkSag, isJointed],
  );
  const pts = () => fullPts;
  const useFlatDistal = wristJoin || flatDistal;
  const distalCap = useFlatDistal ? "flat" : "round";
  const capTag = useFlatDistal ? ",f" : "";
  const inkGeo = ribbonStripGeometry(`${key},${inkKey}${capTag}`, pts, inkW, 8, distalCap);
  const startW = typeof width === "number" ? width : width[0];
  const midW = typeof width === "number" ? width : width[1];
  const endW = typeof width === "number" ? width : width[2];

  const splitIdx = sleeveSplit ? Math.max(2, Math.min(fullPts.length - 2, Math.round((fullPts.length - 1) * sleeveSplit.splitAt))) : 0;
  const splitW = sleeveSplit ? startW + (endW - startW) * sleeveSplit.splitAt : endW;
  const proxGeo = sleeveSplit
    ? ribbonStripGeometry(`${key},p${splitIdx},${wKey}`, () => fullPts.slice(0, splitIdx + 1), [startW, (startW + splitW) / 2, splitW])
    : ribbonStripGeometry(`${key},${wKey}${capTag}`, pts, width, 8, distalCap);
  const distGeo = sleeveSplit
    ? ribbonStripGeometry(`${key},d${splitIdx},${wKey}${capTag}`, () => fullPts.slice(splitIdx), [splitW * 0.94, (splitW + endW) / 2, endW], 8, distalCap)
    : null;

  // A continuous ink stroke has no elbow, so it shows no elbow crease.
  const showCrease = Math.abs(r2) > Math.PI / 4 && inkMix < 0.5;
  const midCurvePt = fullPts[Math.floor(fullPts.length / 2)]!;
  const jointX = midCurvePt[0];
  const jointY = midCurvePt[1];
  const distalA = r1 + r2;
  const cuffInset = wristJoin ? 0.02 : 0.04;
  const cuffX = root[0] + upperLen * Math.sin(r1) + (lowerLen - cuffInset) * Math.sin(distalA);
  const cuffY = root[1] - upperLen * Math.cos(r1) - (lowerLen - cuffInset) * Math.cos(distalA);
  const cuffRimX = root[0] + upperLen * Math.sin(r1) + (lowerLen - 0.002) * Math.sin(distalA);
  const cuffRimY = root[1] - upperLen * Math.cos(r1) - (lowerLen - 0.002) * Math.cos(distalA);
  const splitPt = sleeveSplit ? fullPts[splitIdx]! : null;
  const splitNext = sleeveSplit ? fullPts[Math.min(fullPts.length - 1, splitIdx + 1)]! : null;
  const splitAngle = splitPt && splitNext ? Math.atan2(splitNext[0] - splitPt[0], -(splitNext[1] - splitPt[1])) : r1;

  return (
    <group position={[0, 0, z]}>
      <mesh geometry={inkGeo} position={[0, 0, -0.006]} castShadow={false}>
        <meshBasicMaterial color={INK} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
      </mesh>
      {distGeo && sleeveSplit && distalEmissive && (
        <mesh geometry={distGeo} position={[0, 0, -0.0025]} castShadow>
          <meshStandardMaterial color={sleeveSplit.distalColor} emissive={distalEmissive} emissiveIntensity={shading.emissiveIntensity} roughness={0.78} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
      )}
      <mesh geometry={proxGeo} castShadow>
        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={shading.emissiveIntensity} roughness={0.86} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      {blendShoulder && (
        <Flat2DPart
          w={startW * 1.12}
          h={startW * 0.9}
          r={startW * 0.45}
          color={color}
          outline={false}
          castShadow={false}
          position={[root[0], root[1], 0.002]}
        />
      )}
      {splitPt && sleeveSplit && (
        <Flat2DPart
          w={splitW + 0.022}
          h={sleeveSplit.bandHeight}
          r={0.014}
          color={sleeveSplit.bandColor}
          outline={false}
          castShadow={false}
          position={[splitPt[0], splitPt[1], 0.004]}
          rotationZ={splitAngle}
        />
      )}
      {showCrease && (
        <Flat2DPart
          w={midW * 0.52}
          h={0.015}
          r={0.0075}
          color={shadeHex(sleeveSplit && sleeveSplit.splitAt < 0.5 ? sleeveSplit.distalColor : color, 0.72)}
          outline={false}
          castShadow={false}
          position={[jointX, jointY, 0.004]}
          rotationZ={r1 + r2 * 0.5}
        />
      )}
      {!sleeveSplit && cuffColor && (
        <>
          <Flat2DPart
            w={endW + 0.022}
            h={0.042}
            r={0.012}
            color={cuffColor}
            outline={false}
            castShadow={false}
            position={[cuffX, cuffY, 0.004]}
            rotationZ={distalA}
          />
          {wristJoin && (
            <Flat2DPart
              w={endW + pad * 1.4}
              h={0.018}
              r={0.008}
              color={INK}
              outline={false}
              castShadow={false}
              position={[cuffRimX, cuffRimY, 0.005]}
              rotationZ={distalA}
            />
          )}
        </>
      )}
    </group>
  );
};

/** End point of a two-bone limb (forward kinematics, rig angle convention). */
const thrownKind = (spec: { throwObject?: { kind: ThrowObject["kind"] } }) => {
  const kind = spec.throwObject?.kind ?? "stone";
  return kind === "none" ? "stone" : kind;
};
/** Height of the hips, where the torso group stands. */
const HIP_HEIGHT = 0.92;

function limbEnd(root: [number, number], a1: number, a2: number, l1: number, l2: number): [number, number] {
  const ex = root[0] + l1 * Math.sin(a1);
  const ey = root[1] - l1 * Math.cos(a1);
  return [ex + l2 * Math.sin(a1 + a2), ey - l2 * Math.cos(a1 + a2)];
}

function hexLuminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0.5;
  const n = parseInt(m[1]!, 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function shadeHex(hex: string, factor: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#7A6252";
  const n = parseInt(m[1]!, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Builds a closed Three.js shape from polygon points (used for asymmetric side-profile lips). */
function makePolyShape(pts: ReadonlyArray<readonly [number, number]>): THREE.Shape {
  const s = new THREE.Shape();
  if (pts.length === 0) return s;
  s.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i]![0], pts[i]![1]);
  s.closePath();
  return s;
}

/** Side-profile open mouth cavity (facing +X right): tapers back to the corner at -X, opens wider at the front lip edge +X. */
function makeSideOpenMouthShape(w: number, h: number): THREE.Shape {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw * 0.85, 0);
  s.quadraticCurveTo(hw * 0.2, hh * 0.95, hw * 0.98, hh * 0.85);
  s.quadraticCurveTo(hw * 1.08, 0, hw * 0.94, -hh * 0.88);
  s.quadraticCurveTo(hw * 0.15, -hh * 0.95, -hw * 0.85, 0);
  s.closePath();
  return s;
}

/** Sculpted upper cartoon lip with a subtle cupid's-bow dip in the center. */
function makeUpperLipShape(w: number, curve: number): THREE.Shape {
  const hw = w * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.quadraticCurveTo(-hw * 0.45, curve * 0.35 + 0.036, -hw * 0.14, curve * 0.5 + 0.032);
  s.quadraticCurveTo(0, curve * 0.55 + 0.018, hw * 0.14, curve * 0.5 + 0.032);
  s.quadraticCurveTo(hw * 0.45, curve * 0.35 + 0.036, hw, 0);
  s.quadraticCurveTo(0, curve * 0.9, -hw, 0);
  s.closePath();
  return s;
}

/** Soft, fuller rounded lower cartoon lip curving naturally beneath the mouth crease. */
function makeLowerLipShape(w: number, curve: number): THREE.Shape {
  const hw = w * 0.46;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.quadraticCurveTo(0, curve * 0.9, hw, 0);
  s.quadraticCurveTo(hw * 0.42, curve * 0.85 - 0.038, 0, curve * 0.9 - 0.042);
  s.quadraticCurveTo(-hw * 0.42, curve * 0.85 - 0.038, -hw, 0);
  s.closePath();
  return s;
}

/** A skin-coloured face patch lit exactly like the face parts (Flat2DPart's material), from any geometry. */
const SkinPatch: React.FC<{ geometry: THREE.BufferGeometry; color: string; position: [number, number, number]; scale: [number, number, number] }> = ({ geometry, color, position, scale }) => {
  const shading = React.useContext(ShadingContext);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  return (
    <mesh geometry={geometry} position={position} scale={scale}>
      <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={shading.emissiveIntensity} roughness={0.78} metalness={0.02} side={THREE.DoubleSide} />
    </mesh>
  );
};

const cheekCache = new Map<number, THREE.ShapeGeometry>();
/** Cached cheek patch (unit width) at a depth rounded to 1/1000, with the squint crease's 0.035 rise. */
function cheekGeometry(depth: number): THREE.ShapeGeometry {
  const key = Math.round(depth * 1000);
  let g = cheekCache.get(key);
  if (!g) {
    g = new THREE.ShapeGeometry(makeCheekShape(0.035, key / 1000));
    cheekCache.set(key, g);
  }
  return g;
}

/** Cheek pushed up under a squinting eye: unit width (scale x per eye); `arch` = top-centre rise, `depth` below (head units). */
function makeCheekShape(arch: number, depth: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -depth);
  s.lineTo(0.5, -depth);
  s.lineTo(0.5, 0);
  s.quadraticCurveTo(0, arch * 2, -0.5, 0);
  s.closePath();
  return s;
}

/**
 * Grin mouth outline in mouth-local units: corners raised, a gently smiling top lip line and a deep rounded
 * lower bowl (the classic cartoon "D" grin). Returns the top and bottom edge heights at x.
 */
export function grinEdges(w: number, h: number): { hw: number; cornerY: number; top: (x: number) => number; bottom: (x: number) => number } {
  const hw = w / 2;
  const cornerY = h * 0.3;
  const topCtrl = h * 0.14;
  const botCtrl = -h * 1.5;
  const q = (ctrl: number) => (x: number) => {
    const t = Math.max(0, Math.min(1, (x / hw + 1) / 2));
    return (1 - t) * (1 - t) * cornerY + 2 * t * (1 - t) * ctrl + t * t * cornerY;
  };
  return { hw, cornerY, top: q(topCtrl), bottom: q(botCtrl) };
}

/** Closed shape between two edge functions across [-hw, hw] (sampled, so any pair of curves works). */
function bandShape(hw: number, upper: (x: number) => number, lower: (x: number) => number, n = 18): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i <= n; i++) {
    const x = -hw + (2 * hw * i) / n;
    if (i === 0) s.moveTo(x, upper(x));
    else s.lineTo(x, upper(x));
  }
  for (let i = n; i >= 0; i--) {
    const x = -hw + (2 * hw * i) / n;
    s.lineTo(x, lower(x));
  }
  s.closePath();
  return s;
}

const TEETH = "#FBF8F1";
const TEETH_SHADE = "#EAE2D3";
const TOOTH_GAP = "#D2C9B8";
const BITE_LINE = "#4A4540";
const MOUTH_DARK = "#6B1F24";
const TONGUE_PINK = "#D96B70";
const CHEEK_BLUSH = "#E89286";

/**
 * Expressive cartoon toothy grin: uniform bold-ink "D" smile with bright curved teeth, soft upper-lip shadow,
 * subtle bite seam and minimal upper-tooth hints (never busy clenched dentures), a warm tongue arc when parted
 * on talking syllables, and petite tucked corner dimples.
 */
const GrinMouth2D: React.FC<{ w: number; h: number; part: number; outline: string }> = ({ w, h, part, outline }) => {
  const geos = useMemo(() => {
    const e = grinEdges(w, h);
    const pad = 0.017;
    const o = grinEdges(w + pad * 2, h + pad * 1.6);
    const bite = (x: number) => e.top(x) + (e.bottom(x) - e.top(x)) * 0.52;
    const upperLow = (x: number) => Math.min(e.top(x), bite(x) + part * 0.52);
    const lowerTop = (x: number) => Math.max(e.bottom(x), bite(x) - part * 0.48);
    const shade = (x: number) => e.top(x) - Math.min(0.015, (e.top(x) - e.bottom(x)) * 0.16);
    const tongueTop = (x: number) => {
      const span = e.top(x) - e.bottom(x);
      return e.bottom(x) + Math.min(part * 0.55, span * 0.34);
    };
    const g = (s: THREE.Shape) => new THREE.ShapeGeometry(s);
    return {
      e,
      outline: g(bandShape(o.hw, x => o.top(x) + pad * 0.55, x => o.bottom(x) - pad * 0.38, 22)),
      inside: g(bandShape(e.hw, e.top, e.bottom, 22)),
      upper: g(bandShape(e.hw, e.top, upperLow, 22)),
      lower: g(bandShape(e.hw, lowerTop, e.bottom, 22)),
      gum: g(bandShape(e.hw * 0.94, e.top, shade, 20)),
      bite: part < 0.004 ? g(bandShape(e.hw * 0.86, x => bite(x) + 0.0038, x => bite(x) - 0.0038, 18)) : null,
      tongue: part >= 0.008 ? g(bandShape(e.hw * 0.52, tongueTop, e.bottom, 14)) : null,
      bitePt: bite,
      upperLow,
      lowerTop,
    };
  }, [w, h, part]);
  const { e } = geos;
  // Clean, restrained upper-tooth hints (3 subtle lines — avoids a cluttered "dentures" grid).
  const upperGaps = [-0.36, 0, 0.36].map(f => f * e.hw);
  const dimple = useMemo(() => new THREE.ShapeGeometry(makeCurvedMouthShape(0.044, 0.022, 0.011)), []);
  return (
    <group position={[0, 0.2, 0.024]}>
      <mesh geometry={geos.outline} position={[0, 0, -0.003]}>
        <meshBasicMaterial color={outline} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geos.inside} position={[0, 0, -0.002]}>
        <meshBasicMaterial color={MOUTH_DARK} side={THREE.DoubleSide} />
      </mesh>
      {geos.tongue && (
        <mesh geometry={geos.tongue} position={[0, 0, -0.001]}>
          <meshBasicMaterial color={TONGUE_PINK} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={geos.upper}>
        <meshBasicMaterial color={TEETH} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geos.lower}>
        <meshBasicMaterial color={TEETH} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geos.gum} position={[0, 0, 0.001]}>
        <meshBasicMaterial color={TEETH_SHADE} side={THREE.DoubleSide} />
      </mesh>
      {geos.bite && (
        <mesh geometry={geos.bite} position={[0, 0, 0.002]}>
          <meshBasicMaterial color={BITE_LINE} side={THREE.DoubleSide} />
        </mesh>
      )}
      {upperGaps.map(x => {
        const top = e.top(x) - 0.006, bot = geos.upperLow(x) + 0.005;
        return top - bot > 0.008 ? <Flat2DPart key={`u${x}`} w={0.0055} h={top - bot} r={0.0025} color={TOOTH_GAP} outline={false} castShadow={false} position={[x, (top + bot) / 2, 0.003]} /> : null;
      })}
      {/* Petite smile dimples tucked right beside the raised corners */}
      {[-1, 1].map(side => (
        <mesh key={side} geometry={dimple} position={[side * (e.hw + 0.02), e.cornerY + 0.002, 0.002]} rotation={[0, 0, side * 1.15]}>
          <meshBasicMaterial color={outline} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

const CurvedMouth2D: React.FC<{
  mood: "neutral" | "smile" | "frown" | "open" | "grit" | "grin";
  w: number;
  h: number;
  open: boolean;
  visemeKind?: VisemeKind;
  cornerBias?: number;
  color?: string;
  lipColor?: string;
  /** True when lipColor is an intentional styled lip tint (renders sculpted cupid's-bow + lower lip). */
  sculptedLips?: boolean;
  /** True in full side profile so lips render asymmetrically at the leading face edge (+X) instead of front-view cupid's-bow. */
  isSide?: boolean;
}> = ({ mood, w, h, open, visemeKind = "parted", cornerBias = 0, color = INK, lipColor, sculptedLips = false, isSide = false }) => {
  const smileGeo = useMemo(() => new THREE.ShapeGeometry(makeCurvedMouthShape(w, -0.055, 0.028)), [w]);
  const frownGeo = useMemo(() => new THREE.ShapeGeometry(makeCurvedMouthShape(w, 0.05, 0.028)), [w]);
  const curve = mood === "smile" ? -0.048 : mood === "frown" ? 0.042 : 0;
  const sideLips = useMemo(() => (isSide && sculptedLips ? sideLipContours(w * 0.96, curve) : null), [isSide, sculptedLips, w, curve]);
  const upperLipGeo = useMemo(
    () => (sculptedLips ? new THREE.ShapeGeometry(sideLips ? makePolyShape(sideLips.upper) : makeUpperLipShape(w * 0.95, curve)) : null),
    [sculptedLips, sideLips, w, curve],
  );
  const lowerLipGeo = useMemo(
    () => (sculptedLips ? new THREE.ShapeGeometry(sideLips ? makePolyShape(sideLips.lower) : makeLowerLipShape(w * 0.95, curve)) : null),
    [sculptedLips, sideLips, w, curve],
  );
  const creaseGeo = useMemo(
    () => (sculptedLips ? new THREE.ShapeGeometry(sideLips ? makePolyShape(sideLips.crease) : makeCurvedMouthShape(w * 0.9, curve * 0.9, 0.011)) : null),
    [sculptedLips, sideLips, w, curve],
  );
  const sideOpenGeo = useMemo(() => (isSide && (mood === "open" || open) ? new THREE.ShapeGeometry(makeSideOpenMouthShape(w, h)) : null), [isSide, mood, open, w, h]);
  const sideOpenRimGeo = useMemo(() => (isSide && sculptedLips && (mood === "open" || open) ? new THREE.ShapeGeometry(makeSideOpenMouthShape(w + 0.048, h + 0.044)) : null), [isSide, sculptedLips, mood, open, w, h]);

  if (mood === "grin") {
    return <GrinMouth2D w={w} h={Math.min(h, GRIN_MOUTH_H)} part={Math.max(0, h - GRIN_MOUTH_H)} outline={lipColor && sculptedLips ? shadeHex(lipColor, 0.55) : INK} />;
  }

  if (mood === "grit") {
    // Realistic clenched-teeth reaction for anger, battle strain, and tension (thin lip rim, soft tooth-gap shading, no heavy black fence bars).
    const gh = Math.max(0.064, h);
    const gw = Math.max(0.19, w);
    return (
      <group position={[0, 0.21, 0.024]}>
        <Flat2DPart w={gw} h={gh} r={gh * 0.42} color={TEETH} outline outlinePad={0.01} castShadow={false} />
        {/* Subtle upper gum shadow */}
        <Flat2DPart w={gw * 0.92} h={gh * 0.22} r={gh * 0.1} color={TEETH_SHADE} outline={false} castShadow={false} position={[0, gh * 0.32, 0.002]} />
        {/* Clean bite seam */}
        <Flat2DPart w={gw * 0.9} h={0.007} r={0.003} color={BITE_LINE} outline={false} castShadow={false} position={[0, 0, 0.004]} />
        {/* Subtle vertical tooth hints in soft shadow tone */}
        {[-gw * 0.25, 0, gw * 0.25].map((tx, ti) => (
          <Flat2DPart key={ti} w={0.006} h={gh * 0.78} r={0.003} color={TOOTH_GAP} outline={false} castShadow={false} position={[tx, 0, 0.004]} />
        ))}
      </group>
    );
  }

  if (mood === "open" || open) {
    const isRound = visemeKind === "round";
    const isDental = visemeKind === "dental";
    const isTongue = visemeKind === "tongue";
    const effW = isRound ? Math.min(w, h * 1.45) : w;
    const jawDropY = h > 0.085 ? -(h - 0.085) * 0.35 : 0;
    if (isSide && sideOpenGeo) {
      return (
        <group position={[0, 0.21 + jawDropY, 0.024]}>
          {/* Crisp thin profile lip rim */}
          <mesh geometry={sideOpenGeo} position={[0.003, 0, -0.003]} scale={[1.07, 1.1, 1]}>
            <meshBasicMaterial color={lipColor && sculptedLips ? shadeHex(lipColor, 0.55) : INK} side={THREE.DoubleSide} />
          </mesh>
          {lipColor && sideOpenRimGeo && (
            <mesh geometry={sideOpenRimGeo} position={[0.004, 0, -0.002]}>
              <meshBasicMaterial color={lipColor} side={THREE.DoubleSide} />
            </mesh>
          )}
          {/* Deep oral cavity */}
          <mesh geometry={sideOpenGeo} position={[0, 0, 0]}>
            <meshBasicMaterial color={MOUTH_DARK} side={THREE.DoubleSide} />
          </mesh>
          {/* Upper tooth row + subtle upper gum shadow in side profile */}
          {!isRound && h >= 0.042 && (
            <>
              <Flat2DPart
                w={effW * 0.46}
                h={Math.min(0.032, h * 0.32)}
                r={0.009}
                color={TEETH}
                outline={false}
                castShadow={false}
                position={[effW * 0.17, h * 0.24, 0.002]}
              />
              <Flat2DPart
                w={effW * 0.42}
                h={Math.min(0.012, h * 0.12)}
                r={0.005}
                color={TEETH_SHADE}
                outline={false}
                castShadow={false}
                position={[effW * 0.17, h * 0.34, 0.003]}
              />
            </>
          )}
          {/* Lower tooth hint on wide shouts/gasps in side profile */}
          {!isRound && h >= 0.1 && (
            <Flat2DPart
              w={effW * 0.34}
              h={Math.min(0.02, h * 0.18)}
              r={0.007}
              color={TEETH}
              outline={false}
              castShadow={false}
              position={[effW * 0.18, -h * 0.34, 0.002]}
            />
          )}
          {/* Anatomical curved inner tongue */}
          {!isRound && (isTongue || h >= 0.062) && (
            <Flat2DPart
              w={effW * 0.44}
              h={Math.min(0.036, h * 0.34)}
              r={0.015}
              color={TONGUE_PINK}
              outline={false}
              castShadow={false}
              position={[effW * 0.11, -h * 0.22, 0.003]}
            />
          )}
        </group>
      );
    }
    const contours = makeOpenMouthContours(effW, h, isRound);
    return (
      <group position={[0, 0.21 + jawDropY, 0.024]}>
        {/* Thin organic outer lip contour */}
        <Shape2DPart
          shape={contours.rim}
          color={lipColor && sculptedLips ? shadeHex(lipColor, 0.55) : INK}
          outline={false}
          castShadow={false}
          position={[0, 0, -0.003]}
        />
        {lipColor && (
          <Shape2DPart
            shape={makeOpenMouthContours(effW + (sculptedLips ? 0.044 : 0.032), h + (sculptedLips ? 0.04 : 0.03), isRound).cavity}
            color={lipColor}
            outline={sculptedLips}
            outlineScale={[1.08, 1.1]}
            castShadow={false}
            position={[0, 0, -0.002]}
          />
        )}
        <Shape2DPart
          shape={contours.cavity}
          color={MOUTH_DARK}
          outline={false}
          castShadow={false}
          position={[0, 0, 0]}
        />
        {/* Fitted curved upper teeth row + upper gum shadow */}
        {!isRound && h >= 0.042 && (
          <>
            <Shape2DPart
              shape={contours.upperTeeth}
              color={TEETH}
              outline={false}
              castShadow={false}
              position={[0, isDental ? -h * 0.06 : 0, 0.002]}
            />
            <Flat2DPart
              w={effW * 0.68}
              h={Math.min(0.011, h * 0.1)}
              r={0.005}
              color={TEETH_SHADE}
              outline={false}
              castShadow={false}
              position={[0, h * (isDental ? 0.28 : 0.36), 0.003]}
            />
          </>
        )}
        {/* Lower teeth hint on wide shouts/screams */}
        {!isRound && h >= 0.105 && (
          <Flat2DPart
            w={effW * 0.56}
            h={Math.min(0.02, h * 0.16)}
            r={0.008}
            color={TEETH}
            outline={false}
            castShadow={false}
            position={[0, -h * 0.36, 0.002]}
          />
        )}
        {/* Fitted curved pink tongue pad */}
        {!isRound && (isTongue || h >= 0.062) && (
          <Shape2DPart
            shape={contours.tongue}
            color={TONGUE_PINK}
            outline={false}
            castShadow={false}
            position={[0, isTongue ? h * 0.18 : 0, 0.003]}
          />
        )}
      </group>
    );
  }
  if (sculptedLips && lipColor && upperLipGeo && lowerLipGeo && creaseGeo) {
    const lipY = mood === "smile" ? 0.222 : mood === "frown" ? 0.198 : 0.21;
    const upperCol = shadeHex(lipColor, 0.9);
    const creaseCol = shadeHex(lipColor, 0.42);
    return (
      <group position={[0, lipY, 0.024]}>
        {/* Thin ink halo behind sculpted lips so they match the bold-ink cartoon style */}
        <mesh geometry={upperLipGeo} position={[0, 0, -0.002]} scale={[1.1, 1.28, 1]}>
          <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={lowerLipGeo} position={[0, 0, -0.002]} scale={[1.1, 1.24, 1]}>
          <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={upperLipGeo} position={[0, 0, 0]}>
          <meshBasicMaterial color={upperCol} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={lowerLipGeo} position={[0, 0, 0]}>
          <meshBasicMaterial color={lipColor} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={creaseGeo} position={[0, 0, 0.002]}>
          <meshBasicMaterial color={creaseCol} side={THREE.DoubleSide} />
        </mesh>
        {/* Subtle cartoon lip sheen highlight on lower lip */}
        <Flat2DPart
          w={w * (isSide ? 0.18 : 0.22)}
          h={0.01}
          r={0.005}
          color="#FFF1F2"
          outline={false}
          castShadow={false}
          position={[sideLips ? sideLips.highlight[0] : 0.01, sideLips ? sideLips.highlight[1] : curve * 0.65 - 0.02, 0.003]}
        />
      </group>
    );
  }
  if (mood === "smile") {
    return (
      <mesh geometry={smileGeo} position={[0, 0.225, 0.024]}>
        <meshBasicMaterial color={color} side={THREE.DoubleSide} />
      </mesh>
    );
  }
  if (mood === "frown") {
    return (
      <mesh geometry={frownGeo} position={[0, 0.195, 0.024]}>
        <meshBasicMaterial color={color} side={THREE.DoubleSide} />
      </mesh>
    );
  }
  return (
    <Flat2DPart
      w={w}
      h={0.026}
      r={0.013}
      color={color}
      outline={false}
      castShadow={false}
      position={[0, 0.21, 0.024]}
    />
  );
};

/** Held document/scroll showing the scene's real document (same texture the camera reads later). */
const HeldDocument: React.FC<{ doc: NonNullable<Character2D3DProps["heldDoc"]>; prop: "document" | "scroll" }> = ({ doc, prop }) => {
  const tex = useDocTextures(doc.spec, doc.look);
  const kind = doc.spec.kind;
  const aspect = DOC_ASPECT[kind];
  if (kind === "phone" || kind === "id-card" || kind === "receipt") {
    // Hand-sized objects: a phone (dark body around the lit screen), a card, a curling receipt.
    const w = kind === "phone" ? 0.15 : kind === "id-card" ? 0.24 : 0.2;
    const h = w / aspect;
    const phone = kind === "phone";
    return (
      <group position={[0.03, 0.04 + h / 2, 0]} rotation={[0, 0, phone ? -0.05 : -0.1]}>
        <Flat2DPart w={phone ? w + 0.03 : w} h={phone ? h + 0.05 : h} r={phone ? 0.035 : 0.018} color={phone ? "#1E2128" : "#F7F4EC"} />
        {tex && (
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[w * (phone ? 1 : 0.97), h * (phone ? 1 : 0.97)]} />
            <meshBasicMaterial map={tex.written} color={phone ? "#E9E9E9" : doc.tint} toneMapped={false} transparent alphaTest={0.5} />
          </mesh>
        )}
      </group>
    );
  }
  const w = prop === "scroll" ? 0.36 : 0.34;
  return (
    <group position={[0.03, 0.06 + w / aspect / 2, 0]} rotation={[0, 0, -0.08]}>
      <HeldSheet doc={doc} w={w} />
    </group>
  );
};

/** The written page itself, centred, as wide as the sheet that later flies to the lens. */
const HeldSheet: React.FC<{ doc: NonNullable<Character2D3DProps["heldDoc"]>; w?: number }> = ({ doc, w = heldWidth(doc.spec.kind) }) => {
  const tex = useDocTextures(doc.spec, doc.look);
  const h = w / DOC_ASPECT[doc.spec.kind];
  return (
    <group>
      <Flat2DPart w={w} h={h} r={0.01} color="#F7F4EC" />
      {tex && (
        <mesh position={[0, 0, 0.012]}>
          <planeGeometry args={[w * 0.97, h * 0.97]} />
          <meshBasicMaterial map={tex.written} color={doc.tint} toneMapped={false} />
        </mesh>
      )}
      {doc.spec.kind === "scroll" && (
        <>
          <Flat2DPart w={w + 0.06} h={0.06} r={0.03} color="#D9C398" position={[0, h / 2, 0.016]} />
          <Flat2DPart w={w + 0.06} h={0.06} r={0.03} color="#D9C398" position={[0, -h / 2, 0.016]} />
        </>
      )}
    </group>
  );
};

const HeldProp2D: React.FC<{ prop: CharacterSpec["prop"]; heldDoc?: Character2D3DProps["heldDoc"]; hidden?: boolean }> = ({ prop, heldDoc, hidden }) => {
  if (hidden) return null;
  if (heldDoc && (prop === "document" || prop === "scroll")) return <HeldDocument doc={heldDoc} prop={prop} />;
  if (prop === "none") return null;
  if (prop === "bandage") {
    // Clean, non-graphic white cloth hand wrap (zero blood/gore — policy-safe historical shorthand).
    return (
      <group position={[0, 0, 0.008]}>
        <Flat2DPart w={0.23} h={0.23} r={0.105} color="#F7F5EE" outlinePad={0.02} />
        <Flat2DPart w={0.18} h={0.022} r={0.01} color="#C9C3B4" outline={false} castShadow={false} position={[0, 0.035, 0.006]} rotationZ={0.35} />
        <Flat2DPart w={0.18} h={0.022} r={0.01} color="#C9C3B4" outline={false} castShadow={false} position={[0, -0.025, 0.006]} rotationZ={-0.3} />
        <Flat2DPart w={0.19} h={0.075} r={0.03} color="#EFECE3" outlinePad={0.016} position={[0, 0.1, 0.004]} />
      </group>
    );
  }
  if (prop === "briefcase") {
    return (
      <group position={[0, -0.18, 0]}>
        <Flat2DPart w={0.44} h={0.32} r={0.05} color="#7C4A22" />
        <Flat2DPart w={0.18} h={0.08} r={0.03} color="#D4A373" position={[0, 0.18, -0.01]} />
      </group>
    );
  }
  if (prop === "money") {
    return (
      <group position={[0.04, 0.03, 0]} rotation={[0, 0, -0.12]}>
        <Flat2DPart w={0.38} h={0.22} r={0.03} color="#22C55E" />
        <Flat2DPart w={0.1} h={0.23} r={0.01} color="#FACC15" outline={false} position={[0, 0, 0.012]} />
      </group>
    );
  }
  if (prop === "document" || prop === "chart") {
    return (
      <group position={[0.03, 0.14, 0]} rotation={[0, 0, -0.08]}>
        <Flat2DPart w={0.34} h={0.44} r={0.03} color="#F7F4EC" />
        <Flat2DPart w={0.22} h={0.04} r={0.01} color={prop === "chart" ? "#2563EB" : "#94A3B8"} outline={false} position={[0, 0.08, 0.012]} />
        <Flat2DPart w={0.18} h={0.04} r={0.01} color={prop === "chart" ? "#EF4444" : "#94A3B8"} outline={false} position={[-0.02, -0.02, 0.012]} />
      </group>
    );
  }
  if (prop === "gavel") {
    return (
      <group position={[0, 0.14, 0]}>
        <Flat2DPart w={0.08} h={0.42} r={0.02} color="#8D5524" />
        <Flat2DPart w={0.3} h={0.14} r={0.03} color="#5C3A21" position={[0, 0.18, 0.012]} />
      </group>
    );
  }
  if (prop === "megaphone") {
    return (
      <group position={[0.02, 0.14, 0]}>
        <Flat2DPart w={0.07} h={0.18} r={0.025} color="#334155" position={[-0.02, -0.14, -0.004]} />
        <Flat2DPart w={0.36} h={0.22} r={0.04} color="#EF4444" />
        <Flat2DPart w={0.12} h={0.24} r={0.03} color="#F7F4EC" position={[0.16, 0, 0.012]} />
      </group>
    );
  }
  if (prop === "magnifying-glass") {
    return (
      <group position={[0, 0.16, 0]}>
        <Flat2DPart w={0.07} h={0.28} r={0.02} color="#475569" position={[0, -0.14, 0]} />
        <Flat2DPart w={0.28} h={0.28} r={0.14} color="#BAE6FD" position={[0, 0.08, 0.012]} />
      </group>
    );
  }
  if (prop === "crozier") {
    return (
      <group position={[0, 0.25, 0]} rotation={[0, 0, -0.06]}>
        {/* Tall golden medieval papal/episcopal pastoral staff with cross finial */}
        <Flat2DPart w={0.065} h={1.55} r={0.02} color="#D4A438" position={[0, -0.05, 0]} />
        <Flat2DPart w={0.14} h={0.08} r={0.03} color="#E6B84C" position={[0, 0.52, 0.008]} />
        <Flat2DPart w={0.07} h={0.34} r={0.02} color="#E6B84C" position={[0, 0.72, 0.008]} />
        <Flat2DPart w={0.28} h={0.07} r={0.02} color="#E6B84C" position={[0, 0.78, 0.012]} />
        <Flat2DPart w={0.18} h={0.055} r={0.02} color="#E6B84C" position={[0, 0.67, 0.012]} />
      </group>
    );
  }
  if (prop === "scroll") {
    return (
      <group position={[0.02, 0.18, 0]} rotation={[0, 0, -0.1]}>
        <Flat2DPart w={0.38} h={0.44} r={0.04} color="#EFE1C4" />
        <Flat2DPart w={0.44} h={0.075} r={0.035} color="#D9C398" position={[0, 0.21, 0.008]} />
        <Flat2DPart w={0.44} h={0.075} r={0.035} color="#D9C398" position={[0, -0.21, 0.008]} />
        <Flat2DPart w={0.22} h={0.035} r={0.01} color="#786652" outline={false} position={[0, 0.06, 0.012]} />
        <Flat2DPart w={0.18} h={0.035} r={0.01} color="#786652" outline={false} position={[-0.02, -0.02, 0.012]} />
        {/* Crimson wax papal/royal seal */}
        <Flat2DPart w={0.11} h={0.11} r={0.055} color="#B91C1C" outline={false} position={[0.08, -0.11, 0.014]} />
      </group>
    );
  }
  if (prop === "scepter") {
    return (
      <group position={[0, 0.18, 0]} rotation={[0, 0, -0.14]}>
        <Flat2DPart w={0.07} h={0.78} r={0.02} color="#E6B84C" position={[0, 0.1, 0]} />
        <Flat2DPart w={0.18} h={0.18} r={0.09} color="#FACC15" position={[0, 0.52, 0.008]} />
        <Flat2DPart w={0.05} h={0.16} r={0.015} color="#FACC15" position={[0, 0.65, 0.01]} />
        <Flat2DPart w={0.14} h={0.05} r={0.015} color="#FACC15" position={[0, 0.67, 0.012]} />
      </group>
    );
  }
  if (prop === "chip") {
    return (
      <group position={[0.02, 0.08, 0]}>
        <Flat2DPart w={0.28} h={0.28} r={0.04} color="#1E293B" />
        <Flat2DPart w={0.14} h={0.14} r={0.02} color="#76B900" outline={false} position={[0, 0, 0.012]} />
      </group>
    );
  }
  return (
    <group position={[0, 0.16, 0]}>
      <Flat2DPart w={0.06} h={0.44} r={0.02} color="#78716C" position={[0, -0.1, 0]} />
      <Flat2DPart w={0.46} h={0.26} r={0.04} color="#FEF08A" position={[0, 0.16, 0.012]} />
    </group>
  );
};

/**
 * Contextual, realistic 2D illustrated props rendered automatically for scenario actions
 * (phone, camera, binoculars, spyglass, flask, goblet, shovel, microphone, banknotes, map)
 * whenever the character has no explicit `weaponOrProp`/`prop` or `offhand` override.
 */
const ActionContextualProp2D: React.FC<{
  action: Actor3dState["action"];
  side: "left" | "right";
  actionElapsedSec: number;
  facingDir?: -1 | 1;
  hidden?: boolean;
}> = ({ action, side, actionElapsedSec, facingDir = 1, hidden }) => {
  if (hidden) return null;
  if (side === "right") {
    if (action === "phone_call") {
      return (
        <group position={[0.02, 0.06, 0]} rotation={[0, 0, -0.14]}>
          <Flat2DPart w={0.14} h={0.26} r={0.03} color="#1E293B" />
          <Flat2DPart w={0.105} h={0.205} r={0.018} color="#38BDF8" outline={false} position={[0, 0.005, 0.008]} />
          <Flat2DPart w={0.045} h={0.012} r={0.006} color="#94A3B8" outline={false} position={[0, 0.112, 0.01]} />
        </group>
      );
    }
    if (action === "binoculars") {
      return (
        <group position={[-0.08, 0.06, 0.01]}>
          <Flat2DPart w={0.14} h={0.16} r={0.04} color="#334155" position={[-0.08, 0, 0]} />
          <Flat2DPart w={0.14} h={0.16} r={0.04} color="#334155" position={[0.08, 0, 0]} />
          <Flat2DPart w={0.1} h={0.06} r={0.02} color="#B45309" outline={false} position={[0, 0.01, 0.006]} />
          <Flat2DPart w={0.08} h={0.08} r={0.04} color="#7DD3FC" outline={false} position={[-0.08, 0, 0.01]} />
          <Flat2DPart w={0.08} h={0.08} r={0.04} color="#7DD3FC" outline={false} position={[0.08, 0, 0.01]} />
        </group>
      );
    }
    if (action === "telescope_look") {
      return (
        <group position={[0.08, 0.08, 0.01]} rotation={[0, 0, -0.1]}>
          <Flat2DPart w={0.54} h={0.1} r={0.03} color="#D4A438" />
          <Flat2DPart w={0.22} h={0.115} r={0.025} color="#7C4A22" outline={false} position={[-0.1, 0, 0.006]} />
          <Flat2DPart w={0.08} h={0.135} r={0.025} color="#B45309" position={[0.25, 0, 0.008]} />
          <Flat2DPart w={0.03} h={0.105} r={0.015} color="#BAE6FD" outline={false} position={[0.285, 0, 0.012]} />
        </group>
      );
    }
    if (action === "take_photo") {
      const flash = (actionElapsedSec % 1.8) < 0.14;
      return (
        <group position={[-0.06, 0.06, 0.015]}>
          <Flat2DPart w={0.32} h={0.2} r={0.04} color="#1E293B" />
          <Flat2DPart w={0.12} h={0.06} r={0.02} color="#334155" position={[-0.02, 0.11, -0.004]} />
          <Flat2DPart w={0.14} h={0.14} r={0.07} color="#94A3B8" position={[0.01, -0.01, 0.008]} />
          <Flat2DPart w={0.09} h={0.09} r={0.045} color="#0F172A" outline={false} position={[0.01, -0.01, 0.014]} />
          <Flat2DPart w={0.03} h={0.03} r={0.015} color="#7DD3FC" outline={false} position={[0.03, 0.01, 0.018]} />
          {flash && (
            <Flat2DPart w={0.22} h={0.22} r={0.11} color="#FEF08A" outline={false} castShadow={false} position={[0.1, 0.08, 0.024]} />
          )}
        </group>
      );
    }
    if (action === "pour_flask") {
      return (
        <group position={[0.02, 0.1, 0]} rotation={[0, 0, 0.55]}>
          <Flat2DPart w={0.075} h={0.18} r={0.02} color="#E0F2FE" position={[0, 0.12, 0]} />
          <Flat2DPart w={0.22} h={0.2} r={0.08} color="#E0F2FE" position={[0, -0.02, 0.004]} />
          <Flat2DPart w={0.17} h={0.11} r={0.045} color="#10B981" outline={false} position={[0, -0.055, 0.01]} />
        </group>
      );
    }
    if (action === "toast_drink") {
      return (
        <group position={[0.01, 0.14, 0]}>
          <Flat2DPart w={0.14} h={0.035} r={0.015} color="#CBD5E1" position={[0, -0.14, 0]} />
          <Flat2DPart w={0.04} h={0.16} r={0.015} color="#E2E8F0" position={[0, -0.05, 0]} />
          <Flat2DPart w={0.18} h={0.2} r={0.06} color="#F8FAFC" position={[0, 0.09, 0.004]} />
          <Flat2DPart w={0.135} h={0.11} r={0.035} color="#F59E0B" outline={false} position={[0, 0.06, 0.01]} />
        </group>
      );
    }
    if (action === "work_tool") {
      return (
        <group position={[0, 0, -0.004]} rotation={[0, 0, contextualToolGripRot("work_tool", facingDir)]}>
          {/* Handle extends from grip inside fist (y=0) outward to mallet head (y=+0.34) */}
          <Flat2DPart w={0.072} h={0.42} r={0.02} color="#8D5524" position={[0, 0.16, 0]} />
          <Flat2DPart w={0.28} h={0.14} r={0.03} color="#475569" position={[0, 0.36, 0.006]} />
          <Flat2DPart w={0.2} h={0.038} r={0.012} color="#94A3B8" outline={false} position={[0, 0.395, 0.012]} />
        </group>
      );
    }
    if (action === "dig_shovel") {
      return (
        <group position={[0.02, -0.12, 0]} rotation={[0, 0, -0.22]}>
          <Flat2DPart w={0.065} h={1.08} r={0.02} color="#8D5524" position={[0, 0.08, 0]} />
          <Flat2DPart w={0.16} h={0.055} r={0.02} color="#5C3A21" position={[0, 0.62, 0.004]} />
          <Flat2DPart w={0.24} h={0.3} r={0.06} color="#64748B" position={[0, -0.52, 0.006]} />
          <Flat2DPart w={0.16} h={0.18} r={0.03} color="#94A3B8" outline={false} position={[0.01, -0.5, 0.01]} />
        </group>
      );
    }
    if (action === "mic_drop") {
      const tDrop = Math.max(0, actionElapsedSec - 0.38);
      const dropY = -Math.min(1.35, 0.5 * 4.8 * tDrop * tDrop);
      const dropRot = Math.min(1.35, tDrop * 2.2);
      return (
        <group position={[0.02, 0.1 + dropY, 0.01]} rotation={[0, 0, dropRot]}>
          <Flat2DPart w={0.07} h={0.26} r={0.025} color="#1E293B" position={[0, -0.05, 0]} />
          <Flat2DPart w={0.082} h={0.03} r={0.01} color="#CBD5E1" outline={false} position={[0, 0.05, 0.006]} />
          <Flat2DPart w={0.14} h={0.15} r={0.07} color="#94A3B8" position={[0, 0.14, 0.008]} />
        </group>
      );
    }
    if (action === "gavel_bang") {
      return (
        <group position={[0, 0, -0.004]} rotation={[0, 0, contextualToolGripRot("gavel_bang", facingDir)]}>
          <Flat2DPart w={0.075} h={0.4} r={0.02} color="#8D5524" position={[0, 0.15, 0]} />
          <Flat2DPart w={0.28} h={0.14} r={0.03} color="#5C3A21" position={[0, 0.34, 0.008]} />
        </group>
      );
    }
    if (action === "megaphone_shout") {
      return (
        <group position={[0.02, 0.14, 0]}>
          <Flat2DPart w={0.07} h={0.18} r={0.025} color="#334155" position={[-0.02, -0.14, -0.004]} />
          <Flat2DPart w={0.36} h={0.22} r={0.04} color="#EF4444" />
          <Flat2DPart w={0.12} h={0.24} r={0.03} color="#F7F4EC" position={[0.16, 0, 0.012]} />
        </group>
      );
    }
    return null;
  }

  // Left-hand contextual props
  if (action === "scroll_phone") {
    return (
      <group position={[0.04, 0.06, 0.01]} rotation={[0, 0, 0.18]}>
        <Flat2DPart w={0.145} h={0.26} r={0.03} color="#1E293B" />
        <Flat2DPart w={0.11} h={0.205} r={0.018} color="#E0F2FE" outline={false} position={[0, 0.005, 0.008]} />
        <Flat2DPart w={0.075} h={0.02} r={0.008} color="#38BDF8" outline={false} position={[0, 0.045, 0.012]} />
        <Flat2DPart w={0.06} h={0.018} r={0.008} color="#94A3B8" outline={false} position={[-0.008, 0.005, 0.012]} />
      </group>
    );
  }
  if (action === "pour_flask") {
    return (
      <group position={[0.04, 0.06, 0.01]}>
        <Flat2DPart w={0.2} h={0.24} r={0.03} color="#E0F2FE" />
        <Flat2DPart w={0.155} h={0.12} r={0.02} color="#38BDF8" outline={false} position={[0, -0.04, 0.008]} />
      </group>
    );
  }
  if (action === "count_money") {
    return (
      <group position={[0.06, 0.04, 0.01]} rotation={[0, 0, 0.12]}>
        <Flat2DPart w={0.34} h={0.2} r={0.03} color="#16A34A" position={[-0.02, -0.02, -0.004]} />
        <Flat2DPart w={0.34} h={0.2} r={0.03} color="#22C55E" />
        <Flat2DPart w={0.08} h={0.21} r={0.01} color="#FACC15" outline={false} position={[0, 0, 0.01]} />
      </group>
    );
  }
  if (action === "read_map") {
    return (
      <group position={[0.24, 0.1, 0.012]} rotation={[0, 0, 0.04]}>
        <Flat2DPart w={0.62} h={0.44} r={0.03} color="#F5E6C8" />
        <Flat2DPart w={0.018} h={0.42} r={0.005} color="#D4B895" outline={false} position={[-0.14, 0, 0.006]} />
        <Flat2DPart w={0.018} h={0.42} r={0.005} color="#D4B895" outline={false} position={[0.14, 0, 0.006]} />
        <Flat2DPart w={0.22} h={0.14} r={0.05} color="#A7C4A0" outline={false} position={[-0.06, 0.05, 0.008]} />
        <Flat2DPart w={0.16} h={0.12} r={0.04} color="#C4A484" outline={false} position={[0.12, -0.06, 0.008]} />
      </group>
    );
  }
  return null;
};

export type Character2D3DProps = {
  spec: CharacterSpec;
  /** Stable per-character key (actorKey); offsets the blink cycle. */
  actorId?: string;
  /** World point the eyes look at (another character's eyes), or the camera. */
  gaze?: [number, number, number] | "camera";
  /** Scene light mood; sets how much the flat parts self-light. */
  lighting?: Scene3dSpec["lighting"];
  /** Lie flat facing up (top-down shots), head toward -z. */
  lieFlat?: boolean;
  /** Surface the character lies on when lieFlat (e.g. a bed's top). */
  lieHeight?: number;
  frame: number;
  sceneFrame: number;
  durationFrames: number;
  fps: number;
  revealAt: number;
  talking?: boolean;
  mouthShape?: string;
  /** Horizontal reach direction for directional actions like `carry` (-1 = left, +1 = right). */
  reachDir?: -1 | 1;
  /** Camera-space neighbor clearance for depth separation and outward arm-reach damping during orbits. */
  clearance?: NeighborClearance;
  /** 0..1 narration emphasis pulse on stressed words (speaking/hero gesture accent). */
  emphasisPulse?: number;
  /** 0..1 delayed (~4-frame) emphasis pulse for listening characters' reactive nod/brow raise. */
  listenerEmphasisPulse?: number;
  /** Neighbor/social reactivity computed by computeSocialContext in Scene3D. */
  social?: ActorSocialContext;
  /** Obstacle-resolved actor state from Scene3D (prevents clipping through 3D props, setPieces, and dressing). */
  resolvedState?: Actor3dState;
  /** The scene's zoom-to-read document, drawn on this character's held document/scroll. */
  /** `hold`: how firmly both hands are on the sheet in front of the chest (absent = one hand holds it). */
  heldDoc?: { spec: DocRevealSpec; look: DocLook; tint: string; hold?: number };
  /** Hide the held prop (the document has left the hand for the read pose). */
  hideHeldProp?: boolean;
  /** Loose clothes and long hair: strength (style bible acting.cloth_sway) and whether the scene is out of the wind. */
  cloth?: { strength: number; indoors: boolean };
  /** Natural dimensions and chin/neck anchor ratio for `appearance.photoHead`. */
  photoHeadMeta?: PhotoHeadMeta;
  /** This character's side of a hand-over in the scene, and the gift being passed. */
  /** Footrest of the bike this character rides, from their feet in world units (rideFitFor). */
  ride?: RideFit;
  handover?: { pass: Pass; gift: NonNullable<CharacterSpec["holding"]> };
};

/** Native Three.js flat articulated 2D character rig with elbow joints, clean Z-layering, expressive face, upright props, and cast shadows. */
let silhouetteMaterial: THREE.MeshBasicMaterial | undefined;

/** Repaints every part under `root` with one flat ink material and hides translucent overlays (blush, lid shade). */
function paintSilhouette(root: THREE.Object3D) {
  silhouetteMaterial ??= new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide, toneMapped: false });
  root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh) || obj.material === silhouetteMaterial) return;
    if ((obj.material as THREE.Material).transparent) obj.visible = false;
    else obj.material = silhouetteMaterial;
  });
}

export const Character2D3D: React.FC<Character2D3DProps> = ({
  spec, actorId, gaze = "camera", lighting = "day", lieFlat = false, lieHeight = 0, frame, sceneFrame, durationFrames, fps, talking = false, mouthShape, reachDir = 1, clearance, emphasisPulse = 0, listenerEmphasisPulse = 0, social, resolvedState, heldDoc, hideHeldProp: propHidden = false, cloth, photoHeadMeta, handover, ride,
}) => {
  const shading = characterShading(lighting);
  const { camera } = useThree();
  // A sheet in both hands is drawn over the chest, not in the right hand.
  const sheetGrip = heldDoc?.hold;
  const hideHeldProp = propHidden || sheetGrip !== undefined;
  const state = resolvedState ?? evaluateActor3d(spec, sceneFrame, durationFrames, fps);
  const isDead = state.expression === "dead";
  const isLaughing = state.expression === "laughing" || state.action === "big_laugh" || state.action === "point_laugh" || state.action === "sit_laugh";
  const laughEyeGeo = useMemo(() => new THREE.ShapeGeometry(makeCurvedMouthShape(0.145, 0.065, 0.028)), []);
  /** Upward-arched lower-lid crease of the grin squint (unit width 0.15, scaled per eye). */
  const grinLidGeo = useMemo(() => new THREE.ShapeGeometry(makeCurvedMouthShape(0.15, 0.07, 0.02)), []);
  const tSec = isDead ? 0 : frame / Math.max(1, fps);
  const keyId = actorId ?? spec.id ?? spec.role;
  const ap = spec.appearance;
  const photoHeads = ap?.photoHead ? photoHeadPhotos(ap.photoHead, photoHeadMeta) : null;
  const photoHeadVariants = new Set<PhotoHeadVariant>(photoHeads ? [...photoHeads.keys()].filter(k => k !== "main") : []);
  const rigRef = useRef<THREE.Group>(null);
  // Runs after every commit so parts that mount mid-scene are repainted too.
  useLayoutEffect(() => {
    if (ap?.silhouette && rigRef.current) paintSilhouette(rigRef.current);
  });
  const weaponLeft = ap?.weaponHand === "left" && Boolean(ap?.weaponOrProp && ap.weaponOrProp.style !== "none");
  const rightPropStyle = !weaponLeft && ap?.weaponOrProp && ap.weaponOrProp.style !== "none" ? ap.weaponOrProp.style : spec.prop;
  const leftPropStyle = weaponLeft ? ap!.weaponOrProp!.style : ap?.offhand?.style;
  const { size: bodySize, height: bodyStretch } = bodyProportions(spec.build, keyId);
  const pose = evaluateActorPose(state, tSec, talking && !isDead, mouthShape, reachDir, clearance, {
    actorId: keyId,
    emphasisPulse: isDead ? 0 : emphasisPulse,
    listenerEmphasisPulse: isDead ? 0 : listenerEmphasisPulse,
    social: isDead ? undefined : social,
    rightProp: rightPropStyle,
    leftProp: leftPropStyle,
    ...(ride ? { ride: { foot: [ride.foot[0] / bodySize, ride.foot[1] / (bodySize * bodyStretch)], crank: ride.crank / bodySize, z: ride.z / bodySize } } : {}),
    ...(spec.motionSegments?.length || spec.handTargets?.length
      ? {
          scenePct: durationFrames <= 1 ? 0 : Math.max(0, Math.min(1, sceneFrame / (durationFrames - 1))),
          ...(spec.motionSegments?.length ? { motionSegments: spec.motionSegments } : {}),
          ...(spec.handTargets?.length ? { handTargets: spec.handTargets } : {}),
        }
      : {}),
  });
  // Arm stroke: an explicit inkPath wins ("two-bone" opts out); otherwise expressive motionSegments ease into a gentle curve.
  const armInk = (autoMix: number): InkPath | undefined =>
    spec.inkPath?.mode === "continuous"
      ? { mode: "continuous", sag: spec.inkPath.sag ?? AUTO_INK_SAG, mix: 1 }
      : spec.inkPath?.mode === "two-bone" || autoMix <= 0
        ? undefined
        : { mode: "continuous", sag: AUTO_INK_SAG, mix: autoMix };
  const leftArmInk = armInk(pose.armInkMixL);
  const rightArmInk = armInk(pose.armInkMixR);
  const base = ROLE_COLORS[spec.role];
  const baseSkin = ap?.facialFeatures?.skinTone ?? spec.palette?.skin ?? base.skin;
  const skin = state.fx === "rage_purple" ? "#8B3FBF" : baseSkin;
  const isMonkey = ap?.facialFeatures?.species === "monkey";
  const muzzleColor = ap?.facialFeatures?.muzzleColor ?? "#F4CFA0";
  const faceSkin = isMonkey ? muzzleColor : skin;
  const hairColor = ap?.hairStyle?.color ?? spec.palette?.hair ?? base.hair;
  const outfit = ap?.upperClothing?.color ?? spec.palette?.outfit ?? base.outfit;
  const isJacketUpper = Boolean(
    ap?.upperClothing &&
    ["blazer", "coat", "uniform-jacket", "doublet", "hoodie", "robe", "spacesuit", "exo-suit"].includes(ap.upperClothing.style)
  );
  const sleeveColor = ap?.upperClothing?.sleeves === "sleeveless"
    ? skin
    : isJacketUpper
      ? outfit
      : (ap?.upperClothing?.secondaryColor ?? outfit);
  const gloveAcc = ap?.accessories?.find(a => a.style === "gloves");
  const handColor = gloveAcc ? (gloveAcc.color ?? "#374151") : skin;
  const effectiveFacialHair = ap?.facialFeatures?.facialHair ?? spec.facialHair;
  const facialHairColor = ap?.facialFeatures?.facialHairColor ?? hairColor;
  const effectiveEyewear = ap?.facialFeatures?.eyewear ?? spec.eyewear;
  const effectiveAge = ap?.facialFeatures?.ageLines === "deep" ? "elder" : ap?.facialFeatures?.ageLines === "light" ? "middle" : spec.age;

  const eyesClosed = isDead || state.expression === "eyes_closed" || pose.eyeHeight <= 0.005;
  const blinkAmt = eyesClosed ? 1 : actorBlinkAmount(frame, keyId);
  const blink = !eyesClosed && blinkAmt > 0.72;
  const yaw = billboardYaw(
    [camera.position.x, camera.position.y, camera.position.z],
    [state.x, state.y, state.z],
  );
  const sway = cloth && !isDead && !lieFlat && state.action !== "lying" && state.action !== "sleeping"
    ? clothSway(spec, { frame: sceneFrame, durationFrames, fps, ...cloth, seed: keyId, yaw })
    : 0;
  // 8-way camera-relative profile layout (front, front-3/4, full side, back-3/4, back).
  const facingMode = spec.facingMode ?? "world";
  const profile =
    // Lying/sleeping always renders in right-side profile internally (back at -X -> -Y on mattress, face at +X -> +Y upward);
    // lyingLayout.mirrorX flips head/feet horizontally for left-facing while keeping face pointing upward.
    isLyingAction(state.action) && !lieFlat
      ? resolveCharacterProfileLayout("right", state.moveMode, state.action)
      : // Side-view work, manual-labor, and crawl actions only read clearly from the side.
        isSideViewAction(state.action) && state.facing === "front"
        ? resolveCharacterProfileLayout(reachDir === -1 ? "left" : "right", state.moveMode, state.action)
        : lieFlat
          ? resolveCharacterProfileLayout(state.facing, state.moveMode, state.action)
          : viewWhileTurning(state, yaw, facingMode);
  // Heads, torsos and clothes seen from an angle are drawn facing right, then mirrored for left.
  const flip = profile.dir === -1 ? -1 : 1;
  const hp =
    flip === -1
      ? {
          ...resolveCharacterProfileLayout(
            profile.isBackThreeQuarter ? "back-right" : "right",
            profile.isSide ? "walk" : "stand",
            state.action,
            Boolean(state.mounted),
            profile.isSide,
          ),
          faceShiftX: Math.abs(profile.faceShiftX),
          relYaw: profile.relYaw,
          farEyeScaleX: profile.farEyeScaleX,
          recedingEarScaleX: profile.recedingEarScaleX,
          farLimbShade: profile.farLimbShade,
        }
      : profile;
  const headMode = hp.isSide ? "side" : hp.isThreeQuarter ? "three-quarter" : hp.isBackThreeQuarter ? "back-three-quarter" : "front";
  const absYawRad = profile.relYaw !== undefined ? headYaw(headMode, Math.abs(profile.relYaw)) : undefined;
  const camHorizDist = Math.max(0.25, Math.hypot(camera.position.x - state.x, camera.position.z - state.z));
  const faceShiftY = cameraPitchParallaxY(Math.atan2(camera.position.y - (state.y + EYE_HEIGHT_2D), camHorizDist));
  const angled = profile.isSide || profile.isThreeQuarter || profile.isBackThreeQuarter;
  const monkey16 = isMonkey ? resolveMonkeyHead16Way(profile.view) : null;
  const headCover = ap?.headwear?.style ?? "none";
  const earHidden =
    ["hood", "headscarf", "hijab", "visor-helmet"].includes(headCover) ||
    hidesEar(ap?.hairStyle?.style ?? (ap?.headwear || !spec.hair ? "short" : LEGACY_SIDE_HAIR[spec.hair] ?? spec.hair));
  const handAt = (shoulder: number, upper: number, elbow: number): [number, number] =>
    limbEnd([shoulder, shoulderY], upper, elbow, 0.34, 0.38 - HAND_GRIP_OFFSET_Y);
  const holdsOwnProp = hideHeldProp || Boolean((rightPropStyle && rightPropStyle !== "none") || (leftPropStyle && leftPropStyle !== "none"));
  const turn = profile.isBack ? 0 : Math.max(-0.22, Math.min(0.22, pose.turn * 0.25));
  const facingSign = profile.dir === 0 ? 1 : profile.dir;
  const bodySX = profile.torsoScaleX;
  const faceShift = hp.isThreeQuarter ? Math.min(hp.faceShiftX, THREE_QUARTER_FACE.maxShiftX) : hp.faceShiftX;
  // Gaze in head space: rotate the world offset into the billboard's axes.
  const gazeLocal: [number, number, number] | "camera" =
    gaze === "camera"
      ? "camera"
      : (() => {
          const dx = gaze[0] - state.x;
          const dz = gaze[2] - state.z;
          return [dx * Math.cos(yaw) - dz * Math.sin(yaw), gaze[1] - EYE_HEIGHT_2D, 0];
        })();
  const isNervousGaze = state.expression === "scared" || state.expression === "terrified";
  const gaze2d = gazeOffset([0, 0, 0], gazeLocal, tSec, keyId, { nervous: isNervousGaze });
  const glance2d = eyeGlanceOffset(spec.eyeGlance, [state.x, state.y, state.z], yaw, frame, durationFrames, fps);
  const g = {
    x: Math.max(-0.036, Math.min(0.036, (gaze2d.x + glance2d.x) * flip)),
    y: Math.max(-0.026, Math.min(0.026, gaze2d.y + glance2d.y)),
  };
  const rim = rimLight(lighting, moodFor(lighting).keyPos[0], facingSign);
  // Rim edge: a mood-coloured copy of a silhouette, nudged sideways just behind the ink outline.
  const rimX = rim.side * rim.width;
  const hairStyle = spec.hair ?? (spec.costume === "papal_vestments" ? "papal_tiara" : spec.costume === "crown" || spec.costume === "royal_robe" ? "crown" : spec.costume === "helmet" ? "helmet" : "short");

  // Exclusive costume details (historically accurate attire per social status, office, and era).
  const hasDynamicUpper = Boolean(ap?.upperClothing);
  const isPapal = !hasDynamicUpper && spec.costume === "papal_vestments";
  const isClergy = !hasDynamicUpper && spec.costume === "clergy_robe";
  const isRoyal = !hasDynamicUpper && spec.costume === "royal_robe";
  const isPapWhite = !hasDynamicUpper && spec.costume === "pap_white";
  const isColonialPolice = !hasDynamicUpper && spec.costume === "colonial_police";
  const isTrench = !hasDynamicUpper && spec.costume === "trench";
  const isBarong = !hasDynamicUpper && spec.costume === "barong";
  const isUniform = !hasDynamicUpper && (spec.costume === "uniform" || isPapWhite || isColonialPolice);
  const isSuit = !hasDynamicUpper && (spec.costume === "suit" || (!spec.costume && (spec.role === "executive" || spec.role === "leader")));
  const isLabcoat = !hasDynamicUpper && spec.costume === "labcoat";
  const trouserColor =
    ap?.lowerClothing?.style === "bahag" || ap?.lowerClothing?.style === "shorts"
      ? skin
      : (ap?.lowerClothing?.color ?? (isPapal ? "#F5EFE0" : isClergy ? "#2B2623" : isRoyal ? "#3B1C32" : isPapWhite ? "#E2E8F0" : "#1F2937"));
  const fwStyle = ap?.footwear?.style ?? "shoes";
  const shoeColor = fwStyle === "barefoot" ? skin : (ap?.footwear?.color ?? (isPapal ? "#9E1B24" : isRoyal ? "#5C2A18" : "#111827"));
  const hideLegsForDynamicLower = Boolean(ap?.lowerClothing && (ap.lowerClothing.style === "hakama" || ap.lowerClothing.style === "robe-skirt" || ap.lowerClothing.style === "sarong"));
  const clothingView: ClothingView = profile.isBackThreeQuarter
    ? "back-three-quarter"
    : profile.isBack
      ? "back"
      : profile.isSide
        ? "side"
        : profile.isThreeQuarter
          ? "three-quarter"
          : "front";
  const upperFinish = ap?.upperClothing ? upperGarmentFinish(ap.upperClothing.style) : "fabric";
  const sleeveCfg = sleeveRenderConfig(ap?.upperClothing?.sleeves, sleeveColor, skin, shadeHex(sleeveColor, 0.84));
  const hemLayer = footwearHemLayer(fwStyle);
  const strideAmt = state.moveMode === "walk" || state.moveMode === "sprint" ? Math.sin(state.stridePhase) * (state.moveMode === "sprint" ? 0.38 : 0.24) : 0;
  const lowerScale = lowerGarmentScale(clothingView, bodySX, strideAmt);
  const limbScale = buildLimbScale(spec.build, Boolean(ap?.facialFeatures?.eyelashes || ap?.upperClothing?.style === "dress" || ap?.lowerClothing?.style === "skirt"));
  const scaleWidths = (w: RibbonWidth): RibbonWidth =>
    typeof w === "number" ? w * limbScale : [w[0] * limbScale, w[1] * limbScale, w[2] * limbScale];
  const armWidths = scaleWidths(sleeveCfg.widths);
  const armDistalW = typeof armWidths === "number" ? armWidths : armWidths[2];
  const handWristWidth = Math.min(armDistalW, 0.112 * limbScale);
  const bareWrist = (Boolean(sleeveCfg.split) || sleeveCfg.proximalColor === skin) && handColor === skin;
  const legWidths = scaleWidths(hemLayer.tucked ? [0.18, 0.145, 0.1] : [0.18, 0.145, 0.118]);
  const pelvisShape = useMemo(() => makePelvisBridgeShape(0.62 * bodySX), [bodySX]);

  // Line of action: shear the torso so its top (y ≈ 1.03) shifts by lineOfAction × 0.6; shoulders and head ride along.
  const shearK = (pose.lineOfAction * 0.6) / 1.03;
  const torsoShear = useMemo(() => new THREE.Matrix4().makeShear(0, 0, shearK, 0, 0, 0), [shearK]);
  const shoulderShift = shearK * 0.82;
  const body = bodyProportions(spec.build, actorId ?? spec.id ?? spec.role);
  const isFeminineTorso = Boolean(
    ap?.facialFeatures?.eyelashes ||
    ap?.upperClothing?.style === "dress" ||
    ap?.lowerClothing?.style === "skirt",
  );
  const torsoVariant: TorsoVariant = isFeminineTorso
    ? "feminine"
    : spec.build === "stocky"
      ? "stocky"
      : "athletic";
  const torsoFit = useMemo<TorsoFit | null>(
    () =>
      profile.isSide
        ? { mode: "side", pts: sideTorso(body.torsoW, torsoVariant), frontW: body.torsoW }
        : profile.isThreeQuarter
          ? { mode: "three-quarter", pts: makeTorsoShape(body.torsoW * bodySX, 1.06, torsoVariant).getPoints(10).map(p => [p.x, p.y]), frontW: body.torsoW }
          : profile.isBackThreeQuarter
            ? { mode: "back-three-quarter", pts: makeTorsoShape(body.torsoW * bodySX, 1.06, torsoVariant).getPoints(10).map(p => [p.x, p.y]), frontW: body.torsoW }
            : null,
    [profile.isSide, profile.isThreeQuarter, profile.isBackThreeQuarter, body.torsoW, bodySX, torsoVariant],
  );
  const shoulderEdge = torsoVariant === "feminine" ? 0.49 : torsoVariant === "stocky" ? 0.56 : 0.54;
  const shoulderX = (body.torsoW * shoulderEdge) * bodySX;
  const leftShoulderX = shoulderX * profile.leftShoulderXScale + shoulderShift;
  const rightShoulderX = shoulderX * profile.rightShoulderXScale + shoulderShift;
  const headShift = shearK * 1.1;

  const baseShoulderY = profileShoulderY(profile.isSide);
  const clapBlend = clapAmount(state);
  const clapState = clapBlend > 0 ? clapPulse(tSec) : null;
  const clapKin =
    clapState
      ? clapArmKinematics({
          strike: clapState.strike,
          leftShoulderX,
          rightShoulderX,
          shoulderY: baseShoulderY + pose.shoulderLift,
          facingDir: profile.dir === -1 ? -1 : profile.dir === 1 ? 1 : reachDir,
          isProfile: profile.isSide || profile.isThreeQuarter,
        })
      : null;
  // Hands on a held or passed thing, unless the character is down.
  const gift = handover?.gift ?? spec.holding;
  const carried = gift && !isDead ? carry(handover?.pass ?? null, GIFT_GRIP[gift.kind] * GIFT_DRAW_SCALE)
    : heldDoc && sheetGrip && !isDead ? carrySheet(heldWidth(heldDoc.spec.kind) / 2, HELD_SHEET_GRIP_Y, sheetGrip) : null;
  const hold = carried ? carryArms(carried, pose, { rightX: rightShoulderX - shoulderShift, leftX: leftShoulderX - shoulderShift, y: baseShoulderY + pose.shoulderLift }) : null;
  const gripping = { left: (carried?.left.weight ?? 0) > 0.5, right: (carried?.right.weight ?? 0) > 0.5 };
  const armLRot = hold ? hold.armLRot : clapKin ? pose.armLRot + (clapKin.armLRot - pose.armLRot) * clapBlend : pose.armLRot;
  const elbowLRot = hold ? hold.elbowLRot : clapKin ? pose.elbowLRot + (clapKin.elbowLRot - pose.elbowLRot) * clapBlend : pose.elbowLRot;
  const armRRot = hold ? hold.armRRot : clapKin ? pose.armRRot + (clapKin.armRRot - pose.armRRot) * clapBlend : pose.armRRot;
  const elbowRRot = hold ? hold.elbowRRot : clapKin ? pose.elbowRRot + (clapKin.elbowRRot - pose.elbowRRot) * clapBlend : pose.elbowRRot;
  const useClapHands = state.action === "clap" && clapBlend >= 0.4;
  // Angle clapping palms upright (fingers pointing up, flat palms facing each other like 👏)
  // rather than pointing horizontally fingertip-to-fingertip along the forearm.
  const clapStrike = clapState ? Math.max(0, clapState.strike) : 0;
  const clapLeftWristRot = useClapHands ? (Math.PI + 0.28 * (1 - clapStrike) - 0.08 * clapStrike) - (armLRot + elbowLRot) : 0;
  const clapRightWristRot = useClapHands ? (-Math.PI - 0.28 * (1 - clapStrike) + 0.08 * clapStrike) - (armRRot + elbowRRot) : 0;

  // Counter-rotate gravity-upright held items (documents, briefcases, scrolls, lanterns, tablets, vertical staffs/spears),
  // while letting swung tools & blades (swords, muskets, gavels, batons) swing naturally with the forearm at an ergonomic outward grip angle.
  const isThrusting = state.action === "charge" || state.action === "sword_swing" || state.action === "throw";
  const UPRIGHT_WEAPONS = new Set([
    "scroll", "document", "book", "lantern", "astrolabe", "briefcase", "smartphone", "tablet", "laptop", "hologram-pad",
    "crozier", "staff", "scepter", "cola-bottle",
    ...(isThrusting ? [] : ["spear", "pike", "halberd"]),
  ]);
  const UPRIGHT_LEGACY_PROPS = new Set([
    "briefcase", "money", "document", "chart", "chip", "sign", "scroll", "bandage", "crozier", "staff", "scepter",
  ]);
  const keepPropUpright = ap?.weaponOrProp
    ? UPRIGHT_WEAPONS.has(ap.weaponOrProp.style)
    : UPRIGHT_LEGACY_PROPS.has(spec.prop);
  const armRTotal = pose.torsoTiltZ + pose.armRRot + pose.elbowRRot;
  const armLTotal = pose.torsoTiltZ + pose.armLRot + pose.elbowLRot;
  const aimGun = aimGunPropTransform(rightPropStyle, state.action, armRTotal, reachDir);
  const rightGrip = aimGun.active
    ? { dx: aimGun.dx, dy: aimGun.dy, rotZ: 0, pinch: false, grip: "power" as const }
    : heldPropGripTransform(rightPropStyle, armRTotal, "right");
  const leftGrip = heldPropGripTransform(leftPropStyle, armLTotal, "left");
  const bladeClearance = aimGun.active ? 0 : propClearanceAngle(rightPropStyle, clearance?.gapR);
  // Dead/lying characters rest long weapons cleanly parallel to the ground instead of jutting upright in the air.
  const LONG_WEAPON_STYLES = new Set(["musket", "matchlock", "katana", "rapier", "kampilan", "kris", "spear", "pike", "halberd"]);
  const isLongWeapon = Boolean(rightPropStyle && LONG_WEAPON_STYLES.has(rightPropStyle));
  const isGunStyle = rightPropStyle === "musket" || rightPropStyle === "matchlock";
  const isDeadLongWeapon = isDead && isLongWeapon;
  // Ceremonial / surrender weapon safety:
  // - salute: hold rifle/sword cleanly vertical ("present arms") instead of slicing across the throat
  // - bow_respect: lower weapon respectfully downward at the side
  // - hand_over: present weapon flat/horizontally toward the recipient
  const ceremonialWeaponRot = !isLongWeapon || aimGun.active || isDead
    ? null
    : state.action === "salute"
      ? -armRTotal + (isGunStyle ? 0.55 : 0)
      : state.action === "bow_respect"
        ? -armRTotal + Math.PI + (isGunStyle ? 0.55 : 0)
        : state.action === "hand_over"
          ? -armRTotal + (reachDir >= 0 ? -(Math.PI / 2 - (isGunStyle ? 0.55 : 0)) : (Math.PI / 2 + (isGunStyle ? 0.55 : 0)))
          : null;
  // A bow being shot is held upright at arm's length, its belly toward the target (mirrored when aiming left).
  const isBowShot = !isDead && rightPropStyle === "bow" && (state.action === "draw_bow" || state.action === "loose_arrow" || state.action === "mounted_archery");
  // Guarding a cradled baby with a right-hand spear or sword: the point angles forward at the threat, not straight up.
  const isBabyGuard = !isDead && state.action === "cradle_baby_guard" && !weaponLeft && Boolean(rightPropStyle && LONG_WEAPON_STYLES.has(rightPropStyle));
  const propCounterRot = aimGun.active
    ? aimGun.rotZ
    : isBabyGuard
      ? -armRTotal - reachDir * 0.62
      : isBowShot
      ? -armRTotal
    : isDeadLongWeapon
      ? -armRTotal + 0.55
      : ceremonialWeaponRot !== null
        ? ceremonialWeaponRot
        : (keepPropUpright ? -armRTotal : 0) + rightGrip.rotZ + bladeClearance;
  const rightPropZ = heldPropLocalZ(rightPropStyle);
  const leftPropZ = heldPropLocalZ(leftPropStyle);
  const hasRightGrip = Boolean(!hideHeldProp && rightPropStyle && rightPropStyle !== "none" && rightPropZ < 0 && pose.handR !== "point" && pose.handR !== "thumbs_up" && pose.handR !== "thumbs_down");
  const hasLeftGrip = Boolean(leftPropStyle && leftPropStyle !== "none" && leftPropZ < 0);
  const rightWristRot = hasRightGrip
    ? handWristAlignRot(rightGrip.grip === "pinch" ? -armRTotal : propCounterRot + pose.propLagRot)
    : 0;
  const leftWristRot = hasLeftGrip
    ? handWristAlignRot(leftGrip.grip === "pinch" ? -armLTotal : -armLTotal + leftGrip.rotZ + pose.propLagRot * 0.85)
    : 0;
  const rightGripFrontShape: HandTexShape = rightGrip.grip === "pinch" ? "pinch-thumb" : rightGrip.grip === "top-carry" ? "top-carry" : "grip-front";
  const leftGripFrontShape: HandTexShape = leftGrip.grip === "pinch" ? "pinch-thumb" : leftGrip.grip === "top-carry" ? "top-carry" : "grip-front";

  const isCarried = state.action === "carried";
  const lying = isCarried ? 0 : lyingAmount(state);
  const isHorizontal = isCarried || lying > 0.5;
  // 0 standing … 1 in the chair / kneeling; dedicated layouts also draw the way down and back up.
  const sit = sitAmount(state);
  const kneel = kneelAmount(state);
  const useChairSeated = sit > 0 && sit >= kneel;
  const useSideSeatedLegs = useChairSeated && profile.isSide;
  const useFrontSeatedLegs = useChairSeated && !useSideSeatedLegs;
  const useFrontKneelLegs = !useChairSeated && kneel > 0 && (profile.mode === "front" || profile.isBack);
  const useSideKneelLegs = !useChairSeated && !useFrontKneelLegs && kneel > 0;
  const isSeated = useChairSeated ? sit >= 0.5 : isSeatedAction(state.action) && !isChairSeated(state.action);
  const seatedLegs = seatedLegLayout(pose.breathScaleY * body.height, state.action, sit);
  const sideSeatedDir: -1 | 1 = profile.dir === -1 ? -1 : profile.dir === 1 ? 1 : reachDir;
  const sideSeated = seatedSideLegs(pose.breathScaleY * body.height, sideSeatedDir, state.action, sit);
  const frontKneelLegs = kneelLegLayout(kneel);
  const sideKneelDir: -1 | 1 = profile.dir === -1 ? -1 : profile.dir === 1 ? 1 : reachDir;
  const sideKneel = kneelSideLegs(sideKneelDir, kneel);
  const frontOfFaceArm = FRONT_OF_FACE_ARM_ACTIONS.has(state.action);
  const leftArmRenderZ = resolveRenderArmZ(profile.leftArmZ, { frontOfFace: frontOfFaceArm, isRight: false, isFar: profile.dir === -1 });
  const rightArmRenderZ = resolveRenderArmZ(profile.rightArmZ, { frontOfFace: frontOfFaceArm, isRight: true, isFar: profile.dir === 1 });
  const holdZ = Math.max(leftArmRenderZ, rightArmRenderZ) + 0.02;
  const hipFloor = 0.64 + (KNEEL_HIP_Y - 0.64) * kneel;
  const hipY = Math.max(hipFloor, 0.92 + pose.bodyOffsetY);
  const lowerGarmentScaleY = kneelLowerGarmentScaleY(kneel);
  // Paper-cutout chair spin: the figure turns edge-on and flips through, ~1.3 turns per second.
  const spinScaleX = state.action === "spin_chair" ? (Math.abs(Math.cos((sceneFrame / Math.max(1, fps)) * 8.2)) < 0.12 ? 0.12 : Math.cos((sceneFrame / Math.max(1, fps)) * 8.2)) : 1;
  const baseElevation = spec.y ?? 0;
  const lyingSurfaceY = spec.y !== undefined ? spec.y : lieHeight;
  const lyingLayout = lyingBodyLayout({ facing: state.facing, bodyHeight: body.height, surfaceY: lyingSurfaceY, lying });
  const standingPoseY = useChairSeated
    ? baseElevation
    : isSeated
      ? baseElevation + 0.2
      : baseElevation + state.y;
  const poseY = lieFlat
    ? lieHeight + 0.06
    : isCarried
      ? baseElevation + 1.12
      : lying > 0
        ? standingPoseY + (lyingLayout.poseY - standingPoseY) * lying
        : standingPoseY;
  // Carried bodies render slightly forward (+Z) so they sit in the carriers' arms, never behind their chests
  const poseZOffset = isCarried ? 0.14 : 0;
  const lyingMirrorX = lying > 0 ? lyingLayout.mirrorX : 1;
  const rigScaleX = spinScaleX * lyingMirrorX * (1 + (body.height - 1) * lying);
  const rigScaleY = body.height + (1 - body.height) * lying;
  const breathLift = !isDead && !isHorizontal ? (pose.breathScaleY - 1) * 0.55 : 0;
  const torsoBreathY = !isDead && !isHorizontal ? pose.breathScaleY : 1;
  const torsoBreathX = 1 / Math.sqrt(Math.max(0.8, torsoBreathY));
  const farArmIsLeft = profile.isSide && profile.dir === -1;
  const farArmIsRight = profile.isSide && profile.dir === 1;
  const leftSleeveColor = farArmIsLeft ? shadeHex(sleeveCfg.proximalColor, 0.88) : sleeveCfg.proximalColor;
  const rightSleeveColor = farArmIsRight ? shadeHex(sleeveCfg.proximalColor, 0.88) : sleeveCfg.proximalColor;
  const leftHandColor = farArmIsLeft ? shadeHex(handColor, 0.9) : handColor;
  const rightHandColor = farArmIsRight ? shadeHex(handColor, 0.9) : handColor;
  const shoulderY = baseShoulderY + pose.shoulderLift + breathLift;
  // Long-term guard: an upright spear/staff held near the body's centre leans just past its holder's face instead of running through it.
  // String hand at full draw, as a point in the upright bow's frame (grip at the origin, root-aligned).
  const bowNock: [number, number] | undefined = (() => {
    if (!isBowShot || state.action === "loose_arrow") return undefined;
    const fore = armRRot + elbowRRot;
    const rh = limbEnd([rightShoulderX, shoulderY], armRRot, elbowRRot, 0.34, 0.38);
    const grip: [number, number] = [rh[0] - HAND_GRIP_OFFSET_Y * Math.sin(fore), rh[1] + HAND_GRIP_OFFSET_Y * Math.cos(fore)];
    const lh = limbEnd([leftShoulderX, shoulderY], armLRot, elbowLRot, 0.34, 0.38);
    const dx = lh[0] - grip[0];
    const dy = lh[1] - grip[1];
    const th = pose.torsoTiltZ;
    const lx = dx * Math.cos(th) - dy * Math.sin(th) - rightGrip.dx;
    const ly = dx * Math.sin(th) + dy * Math.cos(th) - rightGrip.dy;
    const aimSign = armRRot < 0 ? -1 : 1;
    return [lx * aimSign, ly];
  })();
  const bowMirror = isBowShot && armRRot < 0 ? -1 : 1;
  const staffLean = isBabyGuard || aimGun.active || isThrusting || isDead || isHorizontal
    ? 0
    : staffFaceClearance(
        rightPropStyle,
        limbEnd([rightShoulderX, shoulderY], armRRot, elbowRRot, 0.34, 0.38),
        armRRot + elbowRRot + propCounterRot + pose.propLagRot,
        { x: headShift + pose.headShakeX + pose.headDx, y: 1.1 + pose.headDy + breathLift, scale: body.headScale },
        rightShoulderX < 0 ? -1 : 1,
      );
  const leftStaffLean = !weaponLeft || isDead || isHorizontal
    ? 0
    : staffFaceClearance(
        leftPropStyle,
        limbEnd([leftShoulderX, shoulderY], armLRot, elbowLRot, 0.34, 0.38),
        0,
        { x: headShift + pose.headShakeX + pose.headDx, y: 1.1 + pose.headDy + breathLift, scale: body.headScale },
        leftShoulderX > 0 ? 1 : -1,
      );
  const innerPosX = isCarried ? 1.15 : lying > 0 ? lyingLayout.offsetX : 0;
  const innerPosY = isCarried ? 0 : pose.rootY * (1 - lying);
  const innerRotZ = isCarried ? Math.PI / 2 : lying > 0 ? lyingLayout.rotZ + pose.rootRotZ * (1 - lying) : pose.rootRotZ;

  const [depthDx, depthDz] = clearance?.depthNudge ?? [0, 0];

  return (
    <ShadingContext.Provider value={shading}>
    <group position={[state.x + depthDx, 0, state.z + depthDz]} userData={ILLUSTRATED}>
      {/* Subtle grounded shoe contact shadow — or animated surface water ripples when swimming */}
      {state.moveMode === "swim" || state.action === "swim_stroke" ? (
        <group position={[0, 0.04, 0]}>
          {[0, 1].map(ri => {
            const p = ((tSec * 0.9 + ri * 0.5) % 1);
            const rIn = 0.28 + p * 0.52;
            return (
              <mesh key={ri} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[rIn, rIn + 0.07, 22]} />
                <meshBasicMaterial color="#E0F2FE" transparent opacity={0.55 * (1 - p)} depthWrite={false} />
              </mesh>
            );
          })}
        </group>
      ) : lying > 0 ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[pose.hipShiftX, lyingLayout.shadowY, 0]} scale={[lyingLayout.shadowScaleX, lyingLayout.shadowScaleZ, 1]} receiveShadow>
          <circleGeometry args={[1, 24]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.14} depthWrite={false} />
        </mesh>
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[pose.hipShiftX, 0.012, 0]} receiveShadow>
          <circleGeometry args={[isCarried ? 0.85 : 0.42, 20]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={isCarried ? 0.09 : 0.14} depthWrite={false} />
        </mesh>
      )}

      {/* Y-axis billboarded 2D articulated rig — supports upright, seated_slumped, carried, and lying physical poses */}
      <group ref={rigRef} position={[pose.hipShiftX, poseY, poseZOffset]} rotation={lieFlat ? [-Math.PI / 2, 0, 0] : [0, yaw, 0]} scale={[rigScaleX * body.size, rigScaleY * body.size, body.size]}>
        <StoryGroundProps2D state={state} dir={reachDir} frame={frame} fps={fps} />
        {state.action === "throw" && spec.throwObject?.kind !== "none" && (() => {
          const d = isSideViewAction("throw") ? (profile.dir === -1 ? -1 : 1) : reachDir;
          const at = throwPose(THROW_RELEASE * THROW_CYCLE_SEC);
          const [hx, hy] = limbEnd([rightShoulderX, shoulderY], at.armR * d, at.elbowR * d, 0.34, 0.38);
          const tilt = at.tilt * d;
          const from: [number, number] = [hx * Math.cos(tilt) - hy * Math.sin(tilt), HIP_HEIGHT + hx * Math.sin(tilt) + hy * Math.cos(tilt)];
          const to: [number, number] = [from[0] + (d * (spec.throwObject?.distance ?? 2.4)) / body.size, 0.11];
          return throwObjects(state.actionElapsedSec).map((o, i) => {
            if (o.kind === "held") return null;
            const u = o.kind === "flying" ? o.u : 1;
            const [x, y] = throwArc(from, to, u, 0.55);
            return <ThrownObject2D key={i} kind={thrownKind(spec)} color={spec.throwObject?.color} position={[x, y, 0.2]} spin={-d * u * Math.PI * 2} />;
          });
        })()}
        <group position={[innerPosX, innerPosY, 0]} rotation={[0, 0, innerRotZ]}>
        {/* Legs — foreshortened legs when seated front/back or kneeling front/back, or articulated HoseLimb legs when standing/side-seated/side-kneeling */}
        <group
          position={[0, useChairSeated ? 0 : isSeated ? -0.12 : 0, useFrontSeatedLegs ? -0.06 * (1 - sit) : useSideSeatedLegs ? 0 : state.action === "seated_perch" ? seatedLegs.kneeZ : isSeated ? 0.05 : 0]}
          scale={[1, useChairSeated || kneel > 0 ? 1 : isSeated ? 0.9 : Math.max(0.7, 1 + Math.min(0, pose.bodyOffsetY) * 0.95), 1]}
        >
          {useFrontSeatedLegs ? (
            <>
              {!(isPapal || isClergy || isRoyal || hideLegsForDynamicLower) && (
                <>
                  {/* Seated pelvis resting on the chair seat (inside it from the front; the thighs carry the legs forward) */}
                  <Flat2DPart w={0.56 * bodySX} h={0.22} r={0.09} color={trouserColor} position={[0.04 * turn, 0.67 + (1 - sit) * 0.2, 0.01]} />
                  {([-1, 1] as const).map((side) => {
                    const kx = side * (0.2 + 0.04 * sit) * bodySX + 0.05 * turn;
                    const L = seatedLegs;
                    const shinH = L.shinTop - L.shinBottom;
                    const drop = L.thighY - L.kneeY;
                    const thighLen = Math.hypot(drop, L.kneeZ);
                    return (
                      <group key={side}>
                        {/* Thigh lying flat along the seat, hips → knee; its rounded front end is the knee */}
                        <group position={[kx, (L.thighY + L.kneeY) / 2, L.kneeZ / 2]} rotation={[-Math.atan2(L.kneeZ, drop), 0, 0]}>
                          <Flat2DPart w={L.thighW} h={thighLen + 0.04} r={0.07} color={trouserColor} castShadow={false} />
                        </group>
                        {/* Shin hanging from the knee in front of the seat edge down to the shoe */}
                        <Flat2DPart w={L.shinW} h={shinH} r={0.06} color={trouserColor} position={[kx, L.shinBottom + shinH / 2, L.kneeZ]} />
                        {/* Soft fold shade just under the knee (no ink line, so the knee never reads as a ball) */}
                        <Flat2DPart w={L.shinW - 0.03} h={0.05} r={0.025} color={shadeHex(trouserColor, 0.82)} outline={false} castShadow={false} position={[kx, L.shinTop - 0.06, L.kneeZ + 0.004]} />
                      </group>
                    );
                  })}
                </>
              )}
              {([-1, 1] as const).map((side) => {
                const fx = side * (0.2 + 0.055 * sit) * bodySX + 0.05 * turn;
                const fy = seatedLegs.shoeY;
                // Shoes sit under the knees; robed sitters (no drawn legs) keep them tucked at the hem.
                const shoeZ = isPapal || isClergy || isRoyal || hideLegsForDynamicLower ? 0.075 * sit : seatedLegs.shoeZ;
                const shoeFlipX = resolveFootwearFlipX(profile.footDir, side === -1 ? "L" : "R");
                return (
                  <group key={side} scale={[shoeFlipX, 1, 1]} position={[fx, fy, shoeZ]}>
                    <Footwear2D style={fwStyle} shoeColor={shoeColor} skin={skin} isBack={profile.isBack} isPapal={isPapal} />
                  </group>
                );
              })}
            </>
          ) : useFrontKneelLegs ? (
            <>
              {!(isPapal || isClergy || isRoyal || hideLegsForDynamicLower) && (() => {
                const L = frontKneelLegs;
                const lx = -0.2 * bodySX + 0.04 * turn;
                const rx = 0.2 * bodySX + 0.04 * turn;
                const frontShinH = L.frontShinTop - L.frontShinBottom;
                const frontDrop = L.hipY - L.frontKneeY;
                const frontThighLen = Math.hypot(frontDrop, L.frontKneeZ);
                const backDrop = L.hipY - L.backKneeY;
                const backThighLen = Math.hypot(backDrop, L.backKneeZ);
                const backShinDrop = L.backKneeY - L.backShinY;
                const backShinDz = L.backShoeZ - L.backKneeZ;
                const backShinLen = Math.hypot(backShinDrop, backShinDz);
                return (
                  <>
                    {/* Pelvis anchoring the kneeling hips */}
                    <Flat2DPart w={0.54 * bodySX} h={0.2} r={0.085} color={trouserColor} position={[0.04 * turn, L.hipY - 0.03, 0.01]} />
                    {/* Planted front leg (left): thigh angles forward in +Z to knee, shin drops straight down to grounded shoe */}
                    <group>
                      <group position={[lx, (L.hipY + L.frontKneeY) / 2, L.frontKneeZ / 2]} rotation={[-Math.atan2(L.frontKneeZ, frontDrop), 0, 0]}>
                        <Flat2DPart w={L.thighW} h={frontThighLen + 0.04} r={0.068} color={trouserColor} castShadow={false} />
                      </group>
                      <Flat2DPart w={L.shinW} h={frontShinH} r={0.06} color={trouserColor} position={[lx, L.frontShinBottom + frontShinH / 2, L.frontKneeZ]} />
                      <Flat2DPart w={L.shinW - 0.03} h={0.05} r={0.025} color={shadeHex(trouserColor, 0.82)} outline={false} castShadow={false} position={[lx, L.frontShinTop - 0.06, L.frontKneeZ + 0.004]} />
                    </group>
                    {/* Kneeling leg (right): thigh drops straight to grounded knee near y = 0, trailing shin recedes in -Z */}
                    <group>
                      <group position={[rx, (L.hipY + L.backKneeY) / 2, L.backKneeZ / 2]} rotation={[-Math.atan2(L.backKneeZ, backDrop), 0, 0]}>
                        <Flat2DPart w={L.thighW} h={backThighLen + 0.04} r={0.068} color={trouserColor} castShadow={false} />
                      </group>
                      <Flat2DPart w={L.shinW - 0.03} h={0.05} r={0.025} color={shadeHex(trouserColor, 0.82)} outline={false} castShadow={false} position={[rx, L.backKneeY + 0.02, L.backKneeZ + 0.005]} />
                      {backShinLen > 0.02 && (
                        <group position={[rx, (L.backKneeY + L.backShinY) / 2, (L.backKneeZ + L.backShoeZ) / 2]} rotation={[-Math.atan2(backShinDz, backShinDrop), 0, 0]}>
                          <Flat2DPart w={L.shinW * 0.92} h={backShinLen + 0.03} r={0.055} color={shadeHex(trouserColor, 0.9)} castShadow={false} />
                        </group>
                      )}
                    </group>
                  </>
                );
              })()}
              {([
                [-0.2 * bodySX + 0.04 * turn, frontKneelLegs.frontShoeY, isPapal || isClergy || isRoyal || hideLegsForDynamicLower ? 0.08 * kneel : frontKneelLegs.frontShoeZ, "front"],
                [0.2 * bodySX + 0.04 * turn, frontKneelLegs.backShoeY, isPapal || isClergy || isRoyal || hideLegsForDynamicLower ? -0.1 * kneel : frontKneelLegs.backShoeZ, "back"],
              ] as const).map(([fx, fy, fz, key]) => {
                const shoeFlipX = resolveFootwearFlipX(profile.footDir, key === "front" ? "L" : "R");
                const showBackShoe = profile.isBack || key === "back";
                return (
                  <group key={key} scale={[shoeFlipX, 1, 1]} position={[fx, fy, fz]}>
                    <Footwear2D style={fwStyle} shoeColor={shoeColor} skin={skin} isBack={showBackShoe} isPapal={isPapal} />
                  </group>
                );
              })}
            </>
          ) : (
          (useSideSeatedLegs
            ? ([
                [sideSeated.leftHipX, sideSeated.legLRot, sideSeated.kneeLRot, sideSeated.leftLegZ, "L"],
                [sideSeated.rightHipX, sideSeated.legRRot, sideSeated.kneeRRot, sideSeated.rightLegZ, "R"],
              ] as const)
            : ([
                [profile.leftLegX, pose.legLRot, pose.kneeLRot, profile.leftLegZ, "L"],
                [profile.rightLegX, pose.legRRot, pose.kneeRRot, profile.rightLegZ, "R"],
              ] as const)
          ).map(([hx, rot, knee, layoutLegZ, legKey]) => {
            // A bike set in front of or behind its rider keeps one leg on each side of it.
            const legZ = layoutLegZ + (state.action === "ride_moto" && ride ? ride.z / bodySize : 0);
            if (profile.hideFarLeg && kneel === 0 && !useSideSeatedLegs && ((profile.dir === -1 && legKey === "L") || (profile.dir === 1 && legKey === "R"))) {
              return null;
            }
            const legRootY = useSideSeatedLegs ? sideSeated.hipY : useSideKneelLegs ? sideKneel.hipY : 0.92;
            const legUpperLen = useSideSeatedLegs ? sideSeated.upperLen : 0.42;
            const legLowerLen = useSideSeatedLegs ? (legKey === "L" ? sideSeated.leftLowerLen : sideSeated.rightLowerLen) : 0.42;
            const foot = limbEnd([hx, legRootY], rot, knee, legUpperLen, legLowerLen);
            const isMountedChar = isStraddling(state.action, state.mounted);
            const hideLegsUnderRobe = !isMountedChar && (isPapal || isClergy || (isSeated && isRoyal) || hideLegsForDynamicLower);
            const shoeZ = isMountedChar ? legZ + 0.015 : useSideSeatedLegs ? legZ + hemLayer.shoeZDelta : isSeated ? 0.025 : hideLegsUnderRobe ? -0.045 : legZ + hemLayer.shoeZDelta;
            const isBackKneelShoe = useSideKneelLegs && legKey === sideKneel.backLeg;
            // Footwear2D pivots at its exact ankle joint (0, 0), so no manual footOffX hack is needed.
            const footOffX = isBackKneelShoe ? -sideKneelDir * 0.02 : 0;
            const shoeFlipX = resolveFootwearFlipX(profile.footDir, legKey);
            const baseShoeRotZ = legKey === "L" ? pose.shoeLRotZ : pose.shoeRRotZ;
            const shoeRotZ = isBackKneelShoe && !hideLegsUnderRobe
              ? sideKneel.backShoeRotZ
              : resolveFootwearRotZ(rot + knee, baseShoeRotZ, state.jumpPhase ?? 0);
            const shoePosX = hideLegsUnderRobe && useSideKneelLegs ? hx + (isBackKneelShoe ? -sideKneelDir * 0.14 : sideKneelDir * 0.16) : foot[0] + footOffX;
            const shoePosY = hideLegsUnderRobe && useSideKneelLegs ? 0.075 : foot[1] + (isBackKneelShoe ? 0.02 : 0);
            const farLimbK = profile.farLimbShade ?? (profile.isSide ? 0.9 : profile.isThreeQuarter || profile.isBackThreeQuarter ? 0.92 : 1);
            const isFarLeg = (profile.dir === 1 && legKey === "R") || (profile.dir === -1 && legKey === "L");
            return (
              <group key={legKey}>
                {!hideLegsUnderRobe && (
                  <HoseLimb
                    root={[hx, legRootY]}
                    upperRot={rot}
                    lowerRot={knee}
                    upperLen={legUpperLen}
                    lowerLen={legLowerLen + (trouserColor === skin ? 0 : hemLayer.legDrop)}
                    width={legWidths}
                    color={isFarLeg && farLimbK < 0.995 ? shadeHex(trouserColor, farLimbK) : trouserColor}
                    z={useSideSeatedLegs ? legZ : isSeated ? -0.02 : legZ}
                    cuffColor={trouserColor === skin || hemLayer.tucked ? undefined : shadeHex(trouserColor, 0.82)}
                    flatDistal
                    bendStyle={useSideSeatedLegs ? "jointed" : "hose"}
                  />
                )}
                {profile.isBack ? (
                  <group position={[foot[0], foot[1] + 0.02, shoeZ]}>
                    <Footwear2D style={fwStyle} shoeColor={shoeColor} skin={skin} isBack bareShin={trouserColor === skin} shaftRotZ={footwearShaftRotZ(rot + knee)} shaftWidthScale={limbScale} />
                  </group>
                ) : (
                  <group position={[shoePosX, shoePosY, shoeZ]} rotation={[0, 0, shoeRotZ]} scale={[shoeFlipX, 1, 1]}>
                    <Footwear2D style={fwStyle} shoeColor={shoeColor} skin={skin} isFront={profile.footDir === 0} bareShin={trouserColor === skin} isPapal={isPapal} shaftRotZ={hideLegsUnderRobe ? 0 : footwearShaftRotZ(rot + knee, shoeRotZ, shoeFlipX)} shaftWidthScale={limbScale} />
                  </group>
                )}
              </group>
            );
          })
          )}
          {ap?.lowerClothing && isSeated && (
            <DynamicLowerClothingLayer
              lower={ap.lowerClothing}
              torsoW={body.torsoW}
              isSeated={isSeated}
              sideDir={profile.isSide ? flip : 0}
              view={clothingView}
              widthScale={lowerScale.widthScale}
            />
          )}
          {/* Long white linen alb / clerical cassock / royal robe skirt (flared trapezoid silhouette) */}
          {(isPapal || isClergy || (isSeated && isRoyal)) && (
            <group position={[0, !isSeated && kneel > 0 ? hipY : 0, isSeated ? 0.0 : -0.012]} scale={[1, !isSeated && kneel > 0 ? lowerGarmentScaleY : 1, 1]}>
              <group position={[0, !isSeated && kneel > 0 ? -0.92 : 0, 0]}>
                <DynamicLowerClothingLayer
                  lower={{ style: "robe-skirt", color: isPapal ? "#F5EFE0" : outfit, trimColor: isPapal ? "#E6B84C" : "#1D1D1F" }}
                  torsoW={body.torsoW * (isSeated ? 1 : profile.isSide ? 0.64 : bodySX)}
                  isSeated={isSeated}
                  sway={sway}
                  legPose={isSeated ? undefined : {
                    leftHipX: profile.leftLegX,
                    rightHipX: profile.rightLegX,
                    leftLegRot: pose.legLRot,
                    rightLegRot: pose.legRRot,
                    leftKneeRot: pose.kneeLRot,
                    rightKneeRot: pose.kneeRRot,
                    leftLegZ: profile.leftLegZ,
                    rightLegZ: profile.rightLegZ,
                  }}
                />
                {isPapal && (
                  <group position={[0, 0.54, 0.014]}>
                    {/* Central crimson/gold chasuble front drop */}
                    <Flat2DPart w={body.torsoW * (isSeated ? 1 : bodySX) * 0.52} h={0.34} r={0.04} color={outfit} outline={false} position={[0, 0.12, 0]} />
                    <Flat2DPart w={0.08} h={0.34} r={0.015} color="#E6B84C" outline={false} position={[0, 0.12, 0.004]} />
                  </group>
                )}
              </group>
            </group>
          )}
        </group>

        {/* Standing/moving/kneeling lower garment anchored to the hip pivot so it tracks the waist and stays above y = 0 when kneeling */}
        {ap?.lowerClothing && !isSeated && !isStraddling(state.action, state.mounted) && (() => {
          const lowerLegPose: LowerLegPose = {
            leftHipX: profile.leftLegX,
            rightHipX: profile.rightLegX,
            leftLegRot: pose.legLRot,
            rightLegRot: pose.legRRot,
            leftKneeRot: pose.kneeLRot,
            rightKneeRot: pose.kneeRRot,
            leftLegZ: profile.leftLegZ,
            rightLegZ: profile.rightLegZ,
          };
          return (
            <group position={[0, hipY, 0]} scale={[1, lowerGarmentScaleY, 1]}>
              <group position={[0, -0.92, 0]}>
                <DynamicLowerClothingLayer
                  lower={ap.lowerClothing}
                  torsoW={body.torsoW}
                  isSeated={false}
                  sway={sway}
                  sideDir={profile.isSide ? flip : 0}
                  view={clothingView}
                  widthScale={lowerScale.widthScale}
                  strideFlare={lowerScale.strideFlare}
                  legPose={lowerLegPose}
                />
              </group>
            </group>
          );
        })()}

        {/* Contoured anatomical pelvis bridge joining lower torso smoothly to upper legs */}
        {!useChairSeated && !useFrontKneelLegs && !(isPapal || isClergy || isRoyal || hideLegsForDynamicLower) && (
          <group position={[0, hipY - 0.02, -0.014]}>
            <Shape2DPart shape={pelvisShape} color={trouserColor} finish="fabric" outline={false} castShadow={false} />
          </group>
        )}

        {/* Upper body pivoted at hips (sits cleanly behind forward seated knees at z=0.062 while arms sit in front of torso/belt) */}
        <group position={[0, hipY, useFrontSeatedLegs ? 0.035 * sit : useSideSeatedLegs ? 0.025 * sit : isSeated ? 0.125 : 0]} rotation={[0, 0, pose.torsoTiltZ]}>
          {/* Left arm — curved tapered sleeve + optional left-arm accents + hand + optional offhand shield/prop */}
          <HoseLimb
            root={[leftShoulderX, shoulderY]}
            upperRot={armLRot}
            lowerRot={elbowLRot}
            upperLen={0.34}
            lowerLen={0.38}
            width={armWidths}
            inkPath={leftArmInk}
            color={profile.dir === -1 && (profile.farLimbShade ?? 1) < 0.995 ? shadeHex(leftSleeveColor, profile.farLimbShade ?? 0.92) : leftSleeveColor}
            z={leftArmRenderZ}
            cuffColor={sleeveCfg.cuffColor}
            blendShoulder={sleeveCfg.blendShoulder && !profile.isSide}
            sleeveSplit={sleeveCfg.split}
            wristJoin
          />
          <group position={[leftShoulderX, shoulderY, leftArmRenderZ + 0.006]} rotation={[0, 0, armLRot]}>
            <DynamicArmTattooLayer tattoos={ap?.tattoos} side="left-arm" coverage={armTattooCoverage(ap?.upperClothing?.sleeves)} segment="upper" limbW={armDistalW} />
            <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="left-arm" z={0.004} />
          </group>
          <group position={[...limbEnd([leftShoulderX, shoulderY], armLRot, elbowLRot, 0.34, 0), leftArmRenderZ + 0.006]} rotation={[0, 0, armLRot + elbowLRot]}>
            <DynamicArmTattooLayer tattoos={ap?.tattoos} side="left-arm" coverage={armTattooCoverage(ap?.upperClothing?.sleeves)} segment="forearm" limbW={armDistalW} />
          </group>
          <group position={[...limbEnd([leftShoulderX, shoulderY], armLRot, elbowLRot, 0.34, 0.38), gripping.left ? holdZ + GRIP_HAND_LIFT : leftArmRenderZ + 0.01]} rotation={[0, 0, armLRot + elbowLRot]}>
            {hasLeftGrip ? (
              <CartoonHand2D shape="grip-back" color={leftHandColor} side="left" z={-0.01} rotationZ={leftWristRot} wristWidth={handWristWidth} bareWrist={bareWrist} />
            ) : (
              <CartoonHand2D
                shape={gripping.left || weaponLeft || (ap?.offhand && ap.offhand.style !== "none") ? "fist" : useClapHands ? "clap" : pose.handL.shape}
                color={leftHandColor}
                side="left"
                facing={resolveHandFacing(profile, pose.handL.facing, useClapHands)}
                sideDir={profile.dir === -1 ? -1 : 1}
                flipThumb={useClapHands ? false : pose.handL.flipThumb}
                rotationZ={useClapHands ? clapLeftWristRot : pose.wristLagL}
                wristWidth={handWristWidth}
                bareWrist={bareWrist}
                from={useClapHands ? undefined : changingFrom(pose.handsFrom, "left", Boolean(ap?.offhand && ap.offhand.style !== "none"))}
              />
            )}
            <group position={[0, HAND_GRIP_OFFSET_Y, leftPropZ]} rotation={[0, 0, -armLTotal + leftGrip.rotZ + pose.propLagRot * 0.85]}>
              <group position={[leftGrip.dx, leftGrip.dy, 0]}>
                {weaponLeft
                  ? <group rotation={[0, 0, leftStaffLean]}><DynamicWeaponLayer weapon={ap!.weaponOrProp!} isAiming={false} frame={frame} fps={fps} /></group>
                  : ap?.offhand && ap.offhand.style !== "none"
                  ? <DynamicOffhandLayer offhand={ap.offhand} />
                  : <ActionContextualProp2D action={state.action} side="left" actionElapsedSec={state.actionElapsedSec} hidden={hideHeldProp} />}
              </group>
              <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="left-hand" z={0.022} />
            </group>
            {hasLeftGrip && (
              <CartoonHand2D shape={leftGripFrontShape} color={handColor} side="left" z={0.006} rotationZ={leftWristRot} wristWidth={handWristWidth} />
            )}
          </group>

          {/* Torso (z = 0.0) — breathing isolated here so legs and head stay unstretched */}
          <group matrixAutoUpdate={false} matrix={torsoShear}>
          <group position={[0, 0.5, 0]} scale={[torsoBreathX, torsoBreathY, 1]}>
            <group scale={[flip, 1, 1]}>
            {profile.isSide ? (
              <SideTorsoPart torsoW={body.torsoW} variant={torsoVariant} color={outfit} rimColor={rim.color} rimX={rimX * flip} finish={upperFinish} />
            ) : (
              <Torso2DPart torsoW={body.torsoW * bodySX} h={1.06} variant={torsoVariant} color={outfit} rimColor={rim.color} rimX={rimX * flip} finish={upperFinish} armLiftL={armLRot} armLiftR={armRRot} />
            )}
            <FitContext.Provider value={torsoFit}>
            {profile.showFrontTorsoDetails && (
              <group>
            {isSuit && (
              <>
                <Flat2DPart w={0.24} h={0.44} r={0.04} color="#F7F4EC" outline={false} position={[0, 0.24, 0.012]} />
                <Flat2DPart w={0.09} h={0.44} r={0.02} color="#DC2626" outline={false} position={[0, 0.16, 0.018]} />
                {/* Suit lapel V-lines */}
                <Flat2DPart w={0.05} h={0.38} r={0.02} color={INK} outline={false} position={[-0.14, 0.25, 0.016]} rotationZ={0.22} />
                <Flat2DPart w={0.05} h={0.38} r={0.02} color={INK} outline={false} position={[0.14, 0.25, 0.016]} rotationZ={-0.22} />
              </>
            )}
            {isUniform && (
              <>
                {/* Colonial police / soldier diagonal Sam Browne strap & brass buttons; stark white PAP shirt for pap_white/leader */}
                {(isColonialPolice || (!isPapWhite && spec.role !== "leader")) && (
                  <>
                    <Flat2DPart w={0.11} h={0.92} r={0.02} color="#5C3A21" outline={false} position={[0.04, 0, 0.012]} rotationZ={-0.36} />
                    <Flat2DPart w={0.16} h={0.16} r={0.02} color="#D4A373" outline={false} position={[-0.22, 0.16, 0.014]} />
                  </>
                )}
                {/* Crisp shirt collar flaps */}
                <Flat2DPart w={0.18} h={0.09} r={0.02} color="#E2E8F0" outline={false} position={[-0.12, 0.43, 0.016]} rotationZ={-0.28} />
                <Flat2DPart w={0.18} h={0.09} r={0.02} color="#E2E8F0" outline={false} position={[0.12, 0.43, 0.016]} rotationZ={0.28} />
                {/* Subtle button placket */}
                <Flat2DPart w={0.035} h={0.78} r={0.01} color="#CBD5E1" outline={false} position={[0, 0.02, 0.013]} />
              </>
            )}
            {isTrench && (
              <>
                <Flat2DPart w={0.16} h={0.4} r={0.03} color="#1E293B" outline={false} position={[-0.14, 0.24, 0.014]} rotationZ={0.2} />
                <Flat2DPart w={0.16} h={0.4} r={0.03} color="#1E293B" outline={false} position={[0.14, 0.24, 0.014]} rotationZ={-0.2} />
              </>
            )}
            {isBarong && (
              <>
                <Flat2DPart w={0.26} h={0.68} r={0.03} color="#E7DFC6" outline={false} position={[0, 0.1, 0.013]} />
                <Flat2DPart w={0.04} h={0.62} r={0.01} color="#C4B58D" outline={false} position={[-0.08, 0.1, 0.016]} />
                <Flat2DPart w={0.04} h={0.62} r={0.01} color="#C4B58D" outline={false} position={[0.08, 0.1, 0.016]} />
              </>
            )}
            {isLabcoat && (
              <Flat2DPart w={0.24} h={0.9} r={0.04} color="#3B82F6" outline={false} position={[0, -0.02, 0.012]} />
            )}
            {isPapal && (
              <>
                {/* White linen alb under-collar + crimson & gold brocade cope/chasuble + pallium */}
                <Flat2DPart w={0.34} h={0.16} r={0.04} color="#F7F2E7" outline={false} position={[0, 0.42, 0.011]} />
                {/* Twin gold embroidered vertical orphrey bands */}
                <Flat2DPart w={0.075} h={0.96} r={0.015} color="#E6B84C" outline={false} position={[-0.2, -0.02, 0.013]} />
                <Flat2DPart w={0.075} h={0.96} r={0.015} color="#E6B84C" outline={false} position={[0.2, -0.02, 0.013]} />
                {/* White woolen papal pallium band with dark crosses */}
                <Flat2DPart w={0.58} h={0.095} r={0.04} color="#F7F2E7" outline={false} position={[0, 0.3, 0.016]} />
                <Flat2DPart w={0.11} h={0.62} r={0.02} color="#F7F2E7" outline={false} position={[0, 0.02, 0.018]} />
                {/* Ornate golden Christian cross emblem on chest + gold morse clasp */}
                <Flat2DPart w={0.05} h={0.22} r={0.01} color="#E6B84C" outline={false} position={[0, 0.08, 0.021]} />
                <Flat2DPart w={0.16} h={0.05} r={0.01} color="#E6B84C" outline={false} position={[0, 0.12, 0.023]} />
                <Flat2DPart w={0.14} h={0.11} r={0.04} color="#E6B84C" outline={false} position={[0, 0.31, 0.025]} />
                <Flat2DPart w={0.045} h={0.045} r={0.01} color="#1D1D1F" outline={false} position={[-0.2, 0.3, 0.021]} />
                <Flat2DPart w={0.045} h={0.045} r={0.01} color="#1D1D1F" outline={false} position={[0.2, 0.3, 0.021]} />
              </>
            )}
            {isClergy && (
              <>
                {/* Crisp white linen amice collar + liturgical gold-trimmed stole */}
                <Flat2DPart w={0.34} h={0.14} r={0.03} color="#F5EFE0" outline={false} position={[0, 0.43, 0.012]} />
                <Flat2DPart w={0.085} h={0.94} r={0.015} color="#D4A438" outline={false} position={[-0.14, -0.02, 0.015]} />
                <Flat2DPart w={0.085} h={0.94} r={0.015} color="#D4A438" outline={false} position={[0.14, -0.02, 0.015]} />
              </>
            )}
            {isRoyal && (
              <>
                {/* White ermine royal mantle collar + golden imperial clasp & sash */}
                <Flat2DPart w={body.torsoW * 0.96} h={0.22} r={0.06} color="#F7F2E7" outline={false} position={[0, 0.38, 0.014]} />
                <Flat2DPart w={0.045} h={0.045} r={0.02} color="#1D1D1F" outline={false} position={[-0.24, 0.38, 0.018]} />
                <Flat2DPart w={0.045} h={0.045} r={0.02} color="#1D1D1F" outline={false} position={[0.24, 0.38, 0.018]} />
                <Flat2DPart w={0.14} h={0.14} r={0.07} color="#E6B84C" outline={false} position={[0, 0.34, 0.02]} />
                <Flat2DPart w={0.1} h={0.86} r={0.02} color="#E6B84C" outline={false} position={[0.02, -0.04, 0.015]} rotationZ={-0.32} />
              </>
            )}
            {ap?.upperClothing && <DynamicUpperClothingLayer upper={ap.upperClothing} torsoW={body.torsoW} view={clothingView} skin={skin} />}
            {ap?.outerwear && (
              <group
                position={[0, pose.bodyLagY * 0.45, 0]}
                rotation={[0, 0, pose.headLagRot * 0.55 * (!profile.isSide && !profile.isBack ? 1 : flip)]}
                scale={[!profile.isSide && !profile.isBack ? flip * bodySX : 1, 1, 1]}
              >
                <DynamicOuterwearLayer outerwear={ap.outerwear} torsoW={body.torsoW} view={profile.view} sway={!profile.isSide && !profile.isBack ? sway : sway * flip} />
              </group>
            )}
            {ap?.accessories && (
              <group scale={[!profile.isSide && !profile.isBack ? flip : 1, 1, 1]}>
                <DynamicAccessoriesLayer accessories={ap.accessories} torsoW={body.torsoW} view={profile.view} sway={!profile.isSide && !profile.isBack ? sway : sway * flip} />
              </group>
            )}
              </group>
            )}
            {/* Back-of-garment upper clothing, outerwear & accessories when facing away from camera */}
            {profile.isBack && (
              <>
                {ap?.upperClothing ? (
                  <DynamicUpperClothingLayer upper={ap.upperClothing} torsoW={body.torsoW} view="back" skin={skin} />
                ) : (
                  <>
                    <Flat2DPart w={body.torsoW * 0.82} h={0.028} r={0.012} color={shadeHex(outfit, 0.72)} outline={false} castShadow={false} position={[0, 0.36, 0.014]} />
                    <Flat2DPart w={0.28} h={0.08} r={0.03} color={shadeHex(outfit, 0.84)} outline={false} castShadow={false} position={[0, 0.48, 0.026]} />
                  </>
                )}
                {ap?.outerwear && (
                  <group position={[0, pose.bodyLagY * 0.45, 0]} rotation={[0, 0, pose.headLagRot * 0.55]}>
                    <DynamicOuterwearLayer outerwear={ap.outerwear} torsoW={body.torsoW} view="back" sway={sway} />
                  </group>
                )}
                {ap?.accessories && <DynamicAccessoriesLayer accessories={ap.accessories} torsoW={body.torsoW} view="back" sway={sway} />}
              </>
            )}
            </FitContext.Provider>
            </group>
            <group scale={[bodySX, 1, 1]}>
            <DynamicTorsoTattooLayer tattoos={ap?.tattoos} isBack={profile.isBack} torsoW={body.torsoW} />
            <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="torso" zLayer="behind" z={-0.055} />
            <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="back" z={profile.isBack ? 0.028 : -0.065} />
            <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="waist" zLayer="behind" z={profile.isBack ? 0.052 : -0.055} />
            {profile.showFrontTorsoDetails && (
              <>
                <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="waist" zLayer="front" z={0.052} />
                <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="torso" zLayer="front" z={0.06} />
              </>
            )}
            </group>
            <group scale={[flip, 1, 1]}>
            <FitContext.Provider value={torsoFit}>
            {/* Waist belt + buckle (omitted on flowing papal/clergy vestments or when dynamic upperClothing supplies its own belt) */}
            {!isPapal && !isClergy && !ap?.upperClothing?.beltColor && (
              <>
                <Flat2DPart w={body.torsoW * 0.94} h={0.09} r={0.02} color="#1F2937" outline={false} position={[0, -0.43, 0.022]} />
                {!profile.isBack && (
                  <Flat2DPart w={0.12} h={0.07} r={0.015} color="#D4A373" outline={false} position={[0, -0.43, 0.026]} />
                )}
              </>
            )}
            </FitContext.Provider>
            {/* Neck + soft chin-cast shadow (slimmer & tucked when photoHead is active so top corners never peek out) */}
            {(() => {
              const hasPhotoHead = Boolean(ap?.photoHead && !hp.isBack);
              const neckW = hasPhotoHead
                ? (torsoVariant === "feminine" ? PHOTO_HEAD_NECK_W_FEMININE : PHOTO_HEAD_NECK_W)
                : (torsoVariant === "feminine" ? 0.2 : 0.23);
              const neckH = hasPhotoHead ? PHOTO_HEAD_NECK_H : 0.24;
              const neckY = hasPhotoHead ? PHOTO_HEAD_NECK_POS_Y : 0.56;
              const neckX = profile.isSide ? -0.04 : 0;
              return (
                <>
                  <Flat2DPart w={neckW} h={neckH} r={hasPhotoHead ? 0.05 : 0.07} color={skin} position={[neckX, neckY, 0.024]} />
                  {ap?.tattoos && (
                    <group position={[neckX, neckY, 0.0252]}>
                      <DynamicNeckTattooLayer tattoos={ap.tattoos} neckW={neckW} isSide={profile.isSide} isBack={profile.isBack} />
                    </group>
                  )}
                  <Flat2DPart
                    w={neckW * 0.86}
                    h={hasPhotoHead ? 0.045 : 0.065}
                    r={0.03}
                    color={shadeHex(skin, 0.82)}
                    outline={false}
                    castShadow={false}
                    position={[profile.isSide ? -0.03 : 0, hasPhotoHead ? neckY + neckH * 0.34 : 0.635, 0.026]}
                  />
                </>
              );
            })()}
            </group>
          </group>
          </group>

          {/* Right arm — curved tapered sleeve + optional right-arm accents + hand + upright held prop */}
          <HoseLimb
            root={[rightShoulderX, shoulderY]}
            upperRot={armRRot}
            lowerRot={elbowRRot}
            upperLen={0.34}
            lowerLen={0.38}
            width={armWidths}
            inkPath={rightArmInk}
            color={profile.dir === 1 && (profile.farLimbShade ?? 1) < 0.995 ? shadeHex(rightSleeveColor, profile.farLimbShade ?? 0.92) : rightSleeveColor}
            z={rightArmRenderZ}
            cuffColor={sleeveCfg.cuffColor}
            blendShoulder={sleeveCfg.blendShoulder && !profile.isSide}
            sleeveSplit={sleeveCfg.split}
            wristJoin
          />
          <group position={[rightShoulderX, shoulderY, rightArmRenderZ + 0.007]} rotation={[0, 0, armRRot]}>
            <DynamicArmTattooLayer tattoos={ap?.tattoos} side="right-arm" coverage={armTattooCoverage(ap?.upperClothing?.sleeves)} segment="upper" limbW={armDistalW} />
            <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="right-arm" z={0.004} />
          </group>
          <group position={[...limbEnd([rightShoulderX, shoulderY], armRRot, elbowRRot, 0.34, 0), rightArmRenderZ + 0.007]} rotation={[0, 0, armRRot + elbowRRot]}>
            <DynamicArmTattooLayer tattoos={ap?.tattoos} side="right-arm" coverage={armTattooCoverage(ap?.upperClothing?.sleeves)} segment="forearm" limbW={armDistalW} />
          </group>
          <group position={[...limbEnd([rightShoulderX, shoulderY], armRRot, elbowRRot, 0.34, 0.38), gripping.right ? holdZ + GRIP_HAND_LIFT : rightArmRenderZ + 0.015]} rotation={[0, 0, armRRot + elbowRRot]}>
            {hasRightGrip ? (
              <CartoonHand2D shape="grip-back" color={rightHandColor} side="right" z={-0.01} rotationZ={rightWristRot} wristWidth={handWristWidth} bareWrist={bareWrist} />
            ) : (
              <CartoonHand2D
                shape={
                  gripping.right || (!hideHeldProp && ((ap?.weaponOrProp && ap.weaponOrProp.style !== "none") || (spec.prop && spec.prop !== "none")))
                    ? "fist"
                    : useClapHands
                      ? "clap"
                      : pose.handRState.shape
                }
                color={rightHandColor}
                side="right"
                facing={resolveHandFacing(profile, pose.handRState.facing, useClapHands)}
                sideDir={profile.dir === -1 ? -1 : 1}
                flipThumb={useClapHands ? false : pose.handRState.flipThumb}
                rotationZ={useClapHands ? clapRightWristRot : pose.wristLagR}
                wristWidth={handWristWidth}
                bareWrist={bareWrist}
                from={useClapHands ? undefined : changingFrom(pose.handsFrom, "right", Boolean(rightPropStyle && rightPropStyle !== "none"))}
              />
            )}
            <group position={[0, HAND_GRIP_OFFSET_Y, aimGun.active ? -0.002 : rightPropZ]} rotation={[0, 0, propCounterRot + pose.propLagRot + staffLean]}>
              <group position={[rightGrip.dx, rightGrip.dy, 0]} scale={[aimGun.scaleX * bowMirror, 1, 1]}>
                {!weaponLeft && ap?.weaponOrProp && ap.weaponOrProp.style !== "none" && state.action !== "eat_fruit" && state.action !== "eat_kamayan" && state.action !== "sit_eat"
                  ? <DynamicWeaponLayer weapon={ap.weaponOrProp} isAiming={aimGun.active} frame={frame} fps={fps} {...(bowNock ? { bowNock } : {})} />
                  : spec.prop && spec.prop !== "none"
                    ? <HeldProp2D prop={spec.prop} {...(heldDoc ? { heldDoc } : {})} hidden={hideHeldProp} />
                    : <ActionContextualProp2D action={state.action} side="right" actionElapsedSec={state.actionElapsedSec} facingDir={facingSign} hidden={hideHeldProp} />}
              </group>
              <DynamicCustomAccentsLayer accents={ap?.customAccents} anchor="right-hand" z={0.02} />
            </group>
            {hasRightGrip && (
              <CartoonHand2D shape={rightGripFrontShape} color={handColor} side="right" z={0.006} rotationZ={rightWristRot} wristWidth={handWristWidth} />
            )}
          </group>

          {heldDoc && sheetGrip === 1 && !isDead && (
            <group position={[shoulderShift, HELD_SHEET_Y, holdZ]}>
              <HeldSheet doc={heldDoc} />
            </group>
          )}

          {carried?.gift && gift && <HeldGift2D kind={gift.kind} color={gift.color} scale={carried.scale} position={[carried.gift[0] + shoulderShift, carried.gift[1], holdZ]} />}

          {state.action === "throw" && spec.throwObject?.kind !== "none" && throwObjects(state.actionElapsedSec).some(o => o.kind === "held") && (() => {
            const [hx, hy] = limbEnd([rightShoulderX, shoulderY], armRRot, elbowRRot, 0.34, 0.38);
            return <ThrownObject2D kind={thrownKind(spec)} color={spec.throwObject?.color} position={[hx, hy, rightArmRenderZ + 0.03]} />;
          })()}

          <StoryHandProps2D
            state={state}
            dir={reachDir}
            left={handAt(leftShoulderX, armLRot, elbowLRot)}
            right={handAt(rightShoulderX, armRRot, elbowRRot)}
            torsoTilt={pose.torsoTiltZ}
            held={holdsOwnProp}
            weaponRight={Boolean(rightPropStyle && rightPropStyle !== "none")}
          />

          {/* Crisp comic clap-impact radial burst lines synchronized with palm contact and anchored to hand midpoint */}
          {state.action === "clap" && clapState && clapKin && (() => {
            const { impact } = clapState;
            if (impact <= 0.05) return null;
            const sc = 0.72 + impact * 0.45;
            const spread = 0.13 + impact * 0.08;
            return (
              <group position={[clapKin.impactX, clapKin.impactY + 0.04, profile.isBack ? -0.068 : 0.135]} scale={[sc, sc, 1]}>
                {([-0.95, -0.35, 0.35, 0.95] as const).map((ang, ci) => (
                  <Flat2DPart
                    key={ci}
                    w={0.032}
                    h={0.14}
                    r={0.014}
                    color={ci % 2 === 0 ? "#FFE14D" : INK}
                    outline={ci % 2 === 0}
                    castShadow={false}
                    position={[Math.sin(ang) * spread, Math.cos(ang) * spread + 0.05, ci * 0.001]}
                    rotationZ={-ang}
                  />
                ))}
              </group>
            );
          })()}

          {/* Head (z = +0.048) */}
          <group position={[headShift + pose.headShakeX + pose.headDx, 1.1 + pose.headDy + breathLift, 0.048]} rotation={[0, 0, pose.headTiltZ + pose.lineOfAction * 0.35]} scale={[body.headScale * pose.headPopScale, (body.headScale / body.height) * pose.headPopScale, 1]}>
            <StoryHeadProps2D state={state} />
            {ap?.photoHead && photoHeads && !hp.isBack ? (
              <group>
                <PhotoHead2D
                  photos={photoHeads}
                  pick={pickPhotoHead({
                    available: photoHeadVariants,
                    expression: state.expression,
                    prevExpression: state.prevExpression,
                    expressionHeadBlend: state.expressionHeadBlend,
                    turned: hp.isSide || hp.isThreeQuarter,
                    flip,
                  })}
                  outline={ap.photoHead.outline}
                />
                {ap.headwear && ap.headwear.style !== "none" && (
                  <group position={[0, 0.42, PHOTO_HEAD_HEADWEAR_Z]} scale={[flip, 1, 1]}>
                    <DynamicHeadwearLayer headwear={ap.headwear} fallbackColor={outfit} view={hp.isSide ? "right" : "front"} />
                  </group>
                )}
              </group>
            ) : (
            <group scale={[flip, 1, 1]}>
            <group>
            {angled && (
              <>
                <ProfileHead mode={hp.isSide ? "side" : hp.isBackThreeQuarter ? "back-three-quarter" : "three-quarter"} skin={skin} earShade={shadeHex(skin, 0.72)} rimColor={rim.color} rimX={rimX * flip} earHidden={earHidden || isMonkey} absYawRad={absYawRad} />
                {isMonkey && monkey16 && !earHidden && (
                  <>
                    {/* 16-way sculpted cupped monkey ear on near side */}
                    <group position={[monkey16.nearEar.x, monkey16.nearEar.y, monkey16.nearEar.z]} scale={[monkey16.nearEar.scaleX, 1, 1]} rotation={[0, 0, 0.08]}>
                      <Flat2DPart w={0.23} h={0.26} r={0.115} color={skin} outlinePad={0.016} castShadow={false} />
                      <Flat2DPart w={0.148} h={0.175} r={0.074} color={muzzleColor} outline={false} castShadow={false} position={[0.012, -0.004, 0.004]} />
                      <Flat2DPart w={0.082} h={0.095} r={0.041} color={shadeHex(muzzleColor, 0.76)} outline={false} castShadow={false} position={[0.018, -0.01, 0.006]} />
                    </group>
                    {/* 16-way far-side monkey ear peeking out smoothly across front/3/4/back octants */}
                    {monkey16.farEar.visible && (
                      <group position={[monkey16.farEar.x, monkey16.farEar.y, monkey16.farEar.z]} scale={[monkey16.farEar.scaleX, 1, 1]} rotation={[0, 0, -0.08]}>
                        <Flat2DPart w={0.22} h={0.25} r={0.11} color={skin} outlinePad={0.015} castShadow={false} />
                        <Flat2DPart w={0.135} h={0.16} r={0.068} color={muzzleColor} outline={false} castShadow={false} position={[-0.01, -0.004, 0.004]} />
                      </group>
                    )}
                    {/* 16-way curved simian cheek fur tufts */}
                    {monkey16.showNearTuft && (
                      <group scale={[monkey16.tuftScaleX, 1, 1]}>
                        <Shape2DPart shape={MONKEY_CHEEK_TUFT_L} color={skin} outlineScale={[1.08, 1.08]} castShadow={false} position={[0.02, 0, -0.004]} />
                      </group>
                    )}
                  </>
                )}
              </>
            )}
            {!angled && (
              <>
                {/* Anatomical contoured ears (or prominent rounded monkey ears when species === "monkey") */}
                {isMonkey ? (
                  ([-1, 1] as const).map(es => (
                    <group key={es} position={[es * 0.455, 0.435, -0.008]}>
                      <Flat2DPart w={0.24} h={0.26} r={0.12} color={skin} outlinePad={0.016} castShadow={false} />
                      <Flat2DPart w={0.15} h={0.17} r={0.075} color={muzzleColor} outline={false} castShadow={false} position={[-es * 0.01, -0.006, 0.004]} />
                      <Flat2DPart w={0.075} h={0.085} r={0.038} color={shadeHex(muzzleColor, 0.78)} outline={false} castShadow={false} position={[-es * 0.018, -0.008, 0.006]} />
                    </group>
                  ))
                ) : (() => {
                  const headPts = absYawRad !== undefined && absYawRad > 0.02 ? morphHeadOutline(absYawRad) : FRONT_HEAD_OUTLINE;
                  const frontEar = earPlacement("front", earHidden, headPts);
                  const earAbsX = Math.abs(frontEar.x);
                  const recScale = profile.recedingEarScaleX ?? 1;
                  const yawDir = profile.relYaw !== undefined && Math.abs(profile.relYaw) > 0.02 ? Math.sign(profile.relYaw) : 0;
                  return ([-1, 1] as const).map(es => {
                    const isReceding = yawDir !== 0 && es === yawDir;
                    const sx = isReceding ? recScale : 1;
                    if (sx <= 0.04) return null;
                    return (
                      <group key={es} position={[es * earAbsX, frontEar.y, frontEar.z]} scale={[sx, 1, 1]}>
                        <Shape2DPart shape={es < 0 ? FRONT_EAR_L : FRONT_EAR_R} color={skin} outlineScale={[1.18, 1.12]} castShadow={false} />
                        <Shape2DPart shape={es < 0 ? FRONT_CONCHA_L : FRONT_CONCHA_R} color={shadeHex(skin, 0.74)} outline={false} castShadow={false} position={[es * 0.012, 0, 0.005]} />
                      </group>
                    );
                  });
                })()}
                {/* Fluffy simian cheek fur tufts */}
                {isMonkey && (
                  <>
                    <Shape2DPart shape={MONKEY_CHEEK_TUFT_L} color={skin} outlineScale={[1.08, 1.08]} castShadow={false} position={[0, 0, -0.004]} />
                    <Shape2DPart shape={MONKEY_CHEEK_TUFT_R} color={skin} outlineScale={[1.08, 1.08]} castShadow={false} position={[0, 0, -0.004]} />
                  </>
                )}
                {/* Anatomical front head silhouette (tapered cheekbones, jawline & chin + rim edge + soft cel shadow) */}
                {(() => {
                  const frontPts = absYawRad !== undefined && absYawRad > 0.02 ? morphHeadOutline(absYawRad) : FRONT_HEAD_OUTLINE;
                  const faceShadowSide = rimX > 0 ? -1 : 1;
                  return (
                    <>
                      <OutlinePart pts={frontPts} color={rim.color} ink={0} position={[rimX, 0, -0.012]} />
                      <OutlinePart pts={frontPts} color={skin} castShadow />
                      {!isMonkey && !hp.isBack && (
                        <mesh geometry={FACE_CORE_SHADOW_GEO} position={[0, 0, 0.004]} scale={[faceShadowSide, 1, 1]} castShadow={false}>
                          <meshBasicMaterial color={shadeHex(skin, 0.65)} transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} />
                        </mesh>
                      )}
                    </>
                  );
                })()}
                <mesh position={[0.13, 0.21, 0.002]} rotation={[0, 0, -0.52]}>
                  <circleGeometry args={[0.21, 14, 0, Math.PI]} />
                  <meshBasicMaterial color="#1D1D1F" transparent opacity={0.075} depthWrite={false} />
                </mesh>
                {/* Soft forehead hairline cast shadow when character has hair */}
                {hairStyle !== "bald" && ap?.hairStyle?.style !== "bald" && (
                  <mesh position={[0, 0.69, 0.014]}>
                    <planeGeometry args={[0.66, 0.06]} />
                    <meshBasicMaterial color="#1D1D1F" transparent opacity={0.08} depthWrite={false} />
                  </mesh>
                )}
              </>
            )}
            {/* Contour-fitted 5-o'clock shadow stubble hugging the exact lower jawline inside the head outline */}
            {hp.isSide && effectiveFacialHair && effectiveFacialHair !== "none" && (
              <SideFacialHair style={effectiveFacialHair} color={facialHairColor} dark={shadeHex(facialHairColor, 0.8)} stubble={shadeHex(skin, 0.85)} />
            )}
            {!hp.isBack && !hp.isSide && effectiveFacialHair === "stubble" && (
              <group position={[0, 0, 0.006]}>
                <Shape2DPart shape={JAW_STUBBLE} color={shadeHex(skin, 0.85)} outline={false} castShadow={false} />
                {STUBBLE_DOTS.map(([dx, dy], si) => (
                  <Flat2DPart
                    key={si}
                    w={0.014}
                    h={0.014}
                    r={0.007}
                    color={shadeHex(skin, 0.56)}
                    outline={false}
                    castShadow={false}
                    position={[dx, dy, 0.002]}
                  />
                ))}
              </group>
            )}

            {/* Dynamic Hair & Headwear: full cloth enclosures hide hair; helmets and hats keep hair (especially long/flowing hair, braids, ponytails) visible beneath the rim */}
            {ap?.hairStyle || ap?.headwear ? (() => {
              const hairVis = resolveHairUnderHeadwear(ap.hairStyle?.style, ap.headwear?.style);
              return (
              <>
                <group position={[0, 0.42 + pose.bodyLagY * 0.35, 0]} rotation={[0, 0, pose.headLagRot * flip]}>
                  <group position={[0, -0.42, 0]}>
                    {ap.hairStyle && hairVis.renderHair && (
                      <DynamicHairLayer
                        hairStyle={ap.hairStyle}
                        fallbackColor={hairColor}
                        underHat={hairVis.underHat}
                        view={hp.isBack ? "back" : hp.isSide ? "right" : "front"}
                        threeQuarter={hp.isThreeQuarter}
                        absYawRad={absYawRad}
                        unflipX={!hp.isSide && !hp.isBack && flip === -1}
                        sway={!hp.isSide && !hp.isBack ? sway : sway * flip}
                      />
                    )}
                    {ap.headwear && <DynamicHeadwearLayer headwear={ap.headwear} fallbackColor={outfit} view={hp.isBack ? "back" : hp.isSide ? "right" : "front"} />}
                  </group>
                </group>
                <group position={[0, 0.42, 0]} scale={[flip, 1, 1]}>
                  <DynamicFaceTattooLayer tattoos={ap.tattoos} isBack={profile.isBack} />
                  <DynamicCustomAccentsLayer accents={ap.customAccents} anchor="head" zLayer="behind" z={-0.06} />
                  <DynamicCustomAccentsLayer accents={ap.customAccents} anchor="head" zLayer="front" z={0.052} />
                </group>
                {!profile.isBack && ap.accessories?.some(a => a.style === "face-mask") && (() => {
                  const fm = ap.accessories!.find(a => a.style === "face-mask")!;
                  return <group position={[hp.isSide ? 0 : hp.faceShiftX, 0, 0]}><DynamicFaceMaskLayer color={fm.color} strapColor={fm.accentColor} view={hp.isSide ? "right" : "front"} /></group>;
                })()}
                {ap.accessories?.some(a => a.style === "blindfold") && (() => {
                  const bf = ap.accessories!.find(a => a.style === "blindfold")!;
                  return <DynamicBlindfoldLayer color={bf.color} accentColor={bf.accentColor} view={hp.isBack ? "back" : hp.isSide ? "right" : "front"} />;
                })()}
              </>
              );
            })() : hairStyle !== "bald" && (
              profile.isBack ? (
                profile.isBackThreeQuarter ? (
                  <group position={[0, 0.78 + pose.bodyLagY * 0.35, 0.028]} rotation={[0, 0, pose.headLagRot * flip]}>
                    {hairStyle === "long" ? (
                      <Sway sway={sway * 0.8 * flip} pinY={0.06}>
                        <OutlinePart pts={BACK_THREE_QUARTER_HAIR_OUTLINES.longBack} color={hairColor} position={[0, 0, -0.02]} />
                        <OutlinePart pts={BACK_THREE_QUARTER_HAIR_OUTLINES.longCrown} color={hairColor} position={[0, 0.01, 0.004]} />
                      </Sway>
                    ) : hairStyle === "slick" ? (
                      <OutlinePart pts={BACK_THREE_QUARTER_HAIR_OUTLINES.slick} color={hairColor} position={[0, 0.02, 0]} />
                    ) : (
                      <OutlinePart pts={BACK_THREE_QUARTER_HAIR_OUTLINES.short} color={hairColor} position={[0, 0.01, 0]} />
                    )}
                  </group>
                ) : (
                  <group position={[0, 0.46 + pose.bodyLagY * 0.35, 0.028]} rotation={[0, 0, pose.headLagRot]}>
                    <Sway sway={hairStyle === "long" ? sway * 0.8 : 0} pinY={0.38}>
                      <Flat2DPart w={0.84} h={hairStyle === "long" ? 1.08 : hairStyle === "bob" ? 0.9 : 0.72} r={0.36} color={hairColor} position={[0, hairStyle === "long" ? -0.08 : 0.06, 0]} />
                    </Sway>
                    <Flat2DPart w={0.56} h={0.03} r={0.015} color={shadeHex(hairColor, 0.72)} outline={false} castShadow={false} position={[0, -0.18, 0.006]} />
                  </group>
                )
              ) : (
              <>
              {hp.isSide && (
                <group position={[0, pose.bodyLagY * 0.35, -0.006]} rotation={[0, 0, pose.headLagRot * flip]}>
                  <Sway sway={hairStyle === "long" ? sway * 0.8 * flip : 0} pinY={0.84}>
                    <SideHairPart style={LEGACY_SIDE_HAIR[hairStyle] ?? hairStyle} len={hairStyle === "crown" ? 0.5 : 1} color={hairColor} underHat={hairStyle in LEGACY_SIDE_HAIR} />
                  </Sway>
                </group>
              )}
              {(!hp.isSide || hairStyle in LEGACY_SIDE_HAIR) && (
              <group position={[0, 0.78 + pose.bodyLagY * 0.35, 0.028]} rotation={[0, 0, pose.headLagRot * flip]}>
                {hairStyle === "papal_tiara" ? (
                  <>
                    {/* Period clerical side hair framing temples under tiara */}
                    {!hp.isSide && <Flat2DPart w={0.14} h={0.28} r={0.05} color={hairColor} outline={false} position={[-0.36, -0.14, -0.014]} />}
                    {!hp.isSide && <Flat2DPart w={0.14} h={0.28} r={0.05} color={hairColor} outline={false} position={[0.36, -0.14, -0.014]} />}
                    {/* Elaborate medieval papal tiara (triregnum): white conical body + 3 stacked gold crowns + cross finial + lappets */}
                    <Flat2DPart w={0.1} h={0.42} r={0.02} color="#F7F2E7" position={[-0.36, -0.18, -0.02]} />
                    {!hp.isSide && <Flat2DPart w={0.1} h={0.42} r={0.02} color="#F7F2E7" position={[0.36, -0.18, -0.02]} />}
                    <Flat2DPart w={0.68} h={0.54} r={0.24} color="#F7F2E7" position={[0, 0.24, 0]} />
                    {/* 3 stacked golden crowns */}
                    <Flat2DPart w={0.76} h={0.1} r={0.025} color="#E6B84C" position={[0, 0.04, 0.012]} />
                    <Flat2DPart w={0.68} h={0.09} r={0.025} color="#E6B84C" position={[0, 0.2, 0.012]} />
                    <Flat2DPart w={0.56} h={0.085} r={0.025} color="#E6B84C" position={[0, 0.35, 0.012]} />
                    {/* Ruby accents on crowns */}
                    <Flat2DPart w={0.06} h={0.05} r={0.02} color="#C83E3B" outline={false} position={[0, 0.04, 0.018]} />
                    <Flat2DPart w={0.055} h={0.045} r={0.02} color="#C83E3B" outline={false} position={[0, 0.2, 0.018]} />
                    {/* Golden orb & cross finial at apex */}
                    <Flat2DPart w={0.12} h={0.12} r={0.06} color="#E6B84C" position={[0, 0.54, 0.01]} />
                    <Flat2DPart w={0.045} h={0.18} r={0.01} color="#E6B84C" position={[0, 0.66, 0.012]} />
                    <Flat2DPart w={0.13} h={0.045} r={0.01} color="#E6B84C" position={[0, 0.68, 0.014]} />
                  </>
                ) : hairStyle === "mitre" ? (
                  <>
                    {/* Period clerical side hair framing temples under mitre */}
                    {!hp.isSide && <Flat2DPart w={0.14} h={0.26} r={0.05} color={hairColor} outline={false} position={[-0.36, -0.14, -0.014]} />}
                    {!hp.isSide && <Flat2DPart w={0.14} h={0.26} r={0.05} color={hairColor} outline={false} position={[0.36, -0.14, -0.014]} />}
                    {/* Tall peaked medieval bishop's mitre with golden orphrey cross */}
                    <Flat2DPart w={0.62} h={0.5} r={0.18} color="#F5EFE0" position={[0, 0.22, 0]} />
                    <Flat2DPart w={0.66} h={0.09} r={0.02} color="#E6B84C" position={[0, 0.04, 0.012]} />
                    <Flat2DPart w={0.07} h={0.44} r={0.015} color="#E6B84C" outline={false} position={[0, 0.22, 0.012]} />
                    <Flat2DPart w={0.28} h={0.065} r={0.015} color="#E6B84C" outline={false} position={[0, 0.26, 0.014]} />
                  </>
                ) : hairStyle === "tonsure" ? (
                  <>
                    {/* Medieval Roman Catholic clerical tonsure: shaved crown encircled by a ring of hair */}
                    <Flat2DPart w={0.88} h={0.18} r={0.08} color={hairColor} position={[0, -0.06, -0.008]} />
                    {!hp.isSide && <Flat2DPart w={0.16} h={0.34} r={0.06} color={hairColor} outline={false} position={[-0.38, -0.18, -0.012]} />}
                    {!hp.isSide && <Flat2DPart w={0.16} h={0.34} r={0.06} color={hairColor} outline={false} position={[0.38, -0.18, -0.012]} />}
                  </>
                ) : hairStyle === "crown" ? (
                  <>
                    {/* Period medium/shoulder-length hair beneath the royal crown */}
                    {!hp.isSide && <Flat2DPart w={0.94} h={0.58} r={0.18} color={hairColor} position={[0, -0.24, -0.08]} />}
                    {!hp.isSide && <Flat2DPart w={0.15} h={0.3} r={0.05} color={hairColor} outline={false} position={[-0.38, -0.16, -0.012]} />}
                    {!hp.isSide && <Flat2DPart w={0.15} h={0.3} r={0.05} color={hairColor} outline={false} position={[0.38, -0.16, -0.012]} />}
                    <Crown view={hp.isBack ? "rear" : hp.isSide ? "side" : "front"} />
                  </>
                ) : hairStyle === "helmet" ? (
                  <Flat2DPart w={0.92} h={0.44} r={0.22} color="#64748B" position={[0, 0.04, 0]} />
                ) : hairStyle === "cap" ? (
                  <>
                    <Flat2DPart w={0.86} h={0.32} r={0.16} color={outfit} position={[0, 0.04, 0]} />
                    <Flat2DPart w={0.48} h={0.1} r={0.04} color={outfit} position={[0.32, -0.06, 0.016]} />
                  </>
                ) : hairStyle === "long" ? (
                  <Sway sway={sway * 0.8 * flip} pinY={0.06}>
                    <OutlinePart pts={(hp.isThreeQuarter ? THREE_QUARTER_HAIR_OUTLINES : FRONT_HAIR_OUTLINES).longBack} color={hairColor} position={[0, 0, -0.085]} />
                    <OutlinePart pts={(hp.isThreeQuarter ? THREE_QUARTER_HAIR_OUTLINES : FRONT_HAIR_OUTLINES).longCrown} color={hairColor} position={[0, 0.01, 0]} />
                    <Flat2DPart w={0.32} h={0.045} r={0.022} color={shadeHex(hairColor, 1.28)} outline={false} castShadow={false} position={[-0.08, 0.14, 0.008]} rotationZ={0.08} />
                  </Sway>
                ) : hairStyle === "slick" ? (
                  <>
                    {/* Organic swept-back statesman crown with integrated tapered sideburns */}
                    <OutlinePart pts={(hp.isThreeQuarter ? THREE_QUARTER_HAIR_OUTLINES : FRONT_HAIR_OUTLINES).slick} color={hairColor} position={[0, 0.02, 0]} />
                    <Flat2DPart w={0.34} h={0.04} r={0.02} color={shadeHex(hairColor, 1.28)} outline={false} castShadow={false} position={[-0.06, 0.14, 0.008]} rotationZ={0.06} />
                  </>
                ) : (
                  <>
                    {/* Organic contoured short layered hair with natural side-part hairline & integrated sideburns */}
                    <OutlinePart pts={(hp.isThreeQuarter ? THREE_QUARTER_HAIR_OUTLINES : FRONT_HAIR_OUTLINES).short} color={hairColor} position={[0, 0.01, 0]} />
                    <Flat2DPart w={0.3} h={0.042} r={0.02} color={shadeHex(hairColor, 1.28)} outline={false} castShadow={false} position={[-0.1, 0.15, 0.008]} rotationZ={0.1} />
                  </>
                )}
              </group>
              )}
              </>
              )
            )}

            </group>

            {!hp.isBack && (
            <group position={[faceShift + pose.faceYawX * (hp.isSide || profile.isBack ? 0 : hp.isThreeQuarter ? 0.6 : 1), faceShiftY + pose.facePitchY, 0]}>
            {/* 16-way monkey heart/widow's-peak face mask (strictly centered in faceShift space behind eyes/nose/mouth) */}
            {isMonkey && monkey16 && monkey16.showFaceMask && (
              <group position={[monkey16.maskOffsetX, 0, 0.008]} scale={[monkey16.maskScaleX, 1, 1]}>
                <Shape2DPart shape={MONKEY_FACE_MASK} color={muzzleColor} outlineScale={[1.045, 1.035]} castShadow={false} />
              </group>
            )}
            {/* Eyes + natural upper eyelids (X X when dead, ^ ^ arched happy eyes when laughing, cleanly shut line when eyes_closed) */}
            {([-body.eyeSpacing, body.eyeSpacing] as const).filter(rawEx => (rawEx < 0 ? hp.showLeftEye : hp.showRightEye)).map(rawEx => {
              const ex = hp.isSide ? 0 : rawEx;
              const isFarThreeQuarterEye = hp.isThreeQuarter && ((hp.dir === 1 && rawEx > 0) || (hp.dir === -1 && rawEx < 0));
              const eyePerspectiveX = isFarThreeQuarterEye ? Math.max(THREE_QUARTER_FACE.minFarEyeScaleX, profile.farEyeScaleX ?? 0.84) : 1;
              if (eyePerspectiveX <= 0.04) return null;
              if (isDead) {
                return (
                  <group key={ex} position={[ex, 0.46, 0.022]}>
                    <Flat2DPart w={0.185} h={0.042} r={0.02} color={INK} outline={false} castShadow={false} position={[0, 0, 0.008]} rotationZ={Math.PI / 4} />
                    <Flat2DPart w={0.185} h={0.042} r={0.02} color={INK} outline={false} castShadow={false} position={[0, 0, 0.012]} rotationZ={-Math.PI / 4} />
                  </group>
                );
              }
              if (isLaughing) {
                return (
                  <group key={ex} position={[ex, 0.445, 0.022]}>
                    <mesh geometry={laughEyeGeo}>
                      <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
                    </mesh>
                  </group>
                );
              }
              if (eyesClosed) {
                return (
                  <group key={ex} position={[ex, 0.455, 0.02]} scale={[eyePerspectiveX, 1, 1]}>
                    <Shape2DPart shape={BLINK_ARC_SHAPE} color={INK} outline={false} castShadow={false} />
                  </group>
                );
              }
              const eyeShape: EyeShapeKind = spec.appearance?.facialFeatures?.eyeShape ?? "round";
              const eyeSide: -1 | 1 = rawEx < 0 ? -1 : 1;
              const sclW = eyeShape === "almond" ? 0.152 : eyeShape === "hooded" || eyeShape === "wide" ? 0.14 : 0.132;
              const sclHScale = eyeShape === "almond" ? 0.84 : eyeShape === "hooded" ? 0.88 : eyeShape === "wide" ? 1.14 : 1.0;
              const lidBonus = eyeShape === "hooded" ? 0.14 : eyeShape === "almond" ? 0.06 : eyeShape === "wide" ? -0.08 : 0;
              const isTerrified = state.expression === "terrified";
              const isCrying = state.expression === "crying";
              const sclH = (pose.eyeHeight + 0.025) * sclHScale;
              const scleraShape = makeEyeScleraShape(sclW, sclH, eyeShape, eyeSide);
              const upperLashShape = makeUpperLashArcShape(sclW, sclH * (eyeShape === "hooded" ? 0.36 : 0.48), 0.015);
              const pupW = isTerrified ? 0.044 : 0.072;
              const pupH = isTerrified ? 0.044 : Math.max(0.04, pose.eyeHeight * 0.78 * Math.min(1, sclHScale));
              const wideEye = state.expression === "shocked" || state.expression === "surprised" || state.expression === "scared" || state.expression === "mind_blown" || isTerrified;
              const tremorX = isTerrified ? Math.sin(frame * 1.9 + ex * 5) * 0.008 : 0;
              const tremorY = isTerrified ? Math.cos(frame * 2.3 + ex * 3) * 0.006 : 0;
              const isHalfLidded = state.expression === "deadpan" || state.expression === "smug";
              // Grin: cheeks push the lower lids up into a happy squint (pupils still show).
              const grinSquint = state.expression === "grin" && !blink ? Math.min(1, state.expressionBlend * 1.4) : 0;
              const baseLidFrac = wideEye ? 0.05 : isHalfLidded ? 0.4 : grinSquint > 0 ? 0.12 : pose.browTilt > 0.1 ? 0.34 : 0.22;
              const restLidFrac = Math.max(0, Math.min(0.48, baseLidFrac + lidBonus));
              const lidFrac = Math.max(restLidFrac, blinkAmt);
              const lidH = sclH * lidFrac;
              const scleraTopFrac = eyeShape === "hooded" ? 0.39 : eyeShape === "wide" ? 0.54 : 0.49;
              const lidBottomY = sclH * (scleraTopFrac + 0.05) - lidH;
              const showUpperLid = blink || (lidH > 0.01 && lidBottomY < sclH * scleraTopFrac);
              const lidMaskH = Math.max(0.02, sclH * 0.72 - lidBottomY);
              const irisColor = isMonkey ? "#E9A825" : "#3B2F2F";
              const irisHighlight = isMonkey ? "#FDE68A" : "#6B564E";
              return (
                <group key={rawEx} position={[ex, 0.46, 0.018]} scale={[eyePerspectiveX, 1, 1]}>
                  <Shape2DPart shape={scleraShape} color="#FFFFFF" outlineScale={[1.15, 1.15]} castShadow={false} />
                  {/* Subtle inset upper-sclera shading (kept strictly inside curved eye contour) */}
                  {!showUpperLid && (
                    <Flat2DPart w={sclW * 0.52} h={sclH * 0.12} r={0.01} color="#D8DEE9" outline={false} castShadow={false} position={[0, sclH * 0.16, 0.002]} />
                  )}
                  {!blink && (
                    <>
                      {/* Subtle iris ring + lower iris highlight crescent + dark inner pupil */}
                      <Flat2DPart w={pupW * 1.18} h={pupH * 1.18} r={Math.min(pupW, pupH) * 0.59} color={irisColor} outline={false} castShadow={false} position={[g.x + tremorX, g.y + tremorY, 0.003]} />
                      <Flat2DPart w={pupW * 0.72} h={pupH * 0.32} r={Math.min(pupW, pupH) * 0.16} color={irisHighlight} outline={false} castShadow={false} position={[g.x + tremorX, g.y + tremorY - pupH * 0.32, 0.0038]} />
                      <Flat2DPart w={pupW * 0.84} h={pupH * 0.84} r={Math.min(pupW, pupH) * 0.42} color={INK} outline={false} castShadow={false} position={[g.x + tremorX, g.y + tremorY, 0.0045]} />
                    </>
                  )}
                  {/* Tapered curved upper lash line (only when flat upper eyelid is not overriding the top edge) */}
                  {!blink && !showUpperLid && (
                    <Shape2DPart shape={upperLashShape} color={INK} outline={false} castShadow={false} position={[0, 0.004, 0.009]} />
                  )}
                  {!blink && pose.eyeHeight >= 0.08 && (
                    <>
                      {/* Dual specular catchlights (primary + secondary) */}
                      <Flat2DPart w={isCrying ? 0.032 : 0.022} h={isCrying ? 0.032 : 0.022} r={isCrying ? 0.016 : 0.011} color="#FFFFFF" outline={false} castShadow={false} position={[g.x + tremorX + 0.017, g.y + tremorY + 0.017, 0.008]} />
                      <Flat2DPart w={0.01} h={0.01} r={0.005} color="#FFFFFF" outline={false} castShadow={false} position={[g.x + tremorX - 0.014, g.y + tremorY - 0.012, 0.008]} />
                    </>
                  )}
                  {isCrying && !blink && (
                    <Flat2DPart w={sclW * 0.85} h={0.028} r={0.014} color="#BAE6FD" outline={false} castShadow={false} position={[0, -sclH * 0.36, 0.009]} />
                  )}
                  {grinSquint > 0 && (() => {
                    // Warm Duchenne grin: raised cheek curves softly under the lower lid with a rosy cheek highlight.
                    const lowH = sclH * 0.3 * grinSquint;
                    const creaseW = sclW + 0.022;
                    const creaseY = -sclH / 2 + lowH;
                    const depth = lowH + 0.016;
                    return (
                      <>
                        <SkinPatch geometry={cheekGeometry(depth)} color={faceSkin} position={[0, creaseY, 0.01]} scale={[sclW + 0.028, 1, 1]} />
                        <mesh geometry={grinLidGeo} position={[0, creaseY, 0.012]} scale={[creaseW / 0.15, 1, 1]}>
                          <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
                        </mesh>
                        <mesh position={[Math.sign(ex) * 0.032, creaseY - 0.052, 0.011]}>
                          <circleGeometry args={[0.042 * grinSquint, 16]} />
                          <meshBasicMaterial color={CHEEK_BLUSH} transparent opacity={0.34 * grinSquint} depthWrite={false} />
                        </mesh>
                      </>
                    );
                  })()}
                  {showUpperLid && (
                    <>
                      <Flat2DPart w={sclW * 1.24} h={lidMaskH} r={0.01} color={faceSkin} outline={false} castShadow={false} position={[0, lidBottomY + lidMaskH / 2, 0.01]} />
                      <Flat2DPart w={sclW * 1.06} h={0.014} r={0.007} color={INK} outline={false} castShadow={false} position={[0, lidBottomY, 0.012]} />
                      {/* Anatomical upper-eyelid fold crease */}
                      {!blink && (
                        <Shape2DPart shape={EYELID_CREASE} color={shadeHex(faceSkin, 0.74)} outline={false} castShadow={false} position={[0, lidBottomY + sclH * 0.28, 0.013]} />
                      )}
                    </>
                  )}
                  {ap?.facialFeatures?.eyelashes && (() => {
                    const outer = ex < 0 ? -1 : 1;
                    if (blink) {
                      return (
                        <>
                          <Flat2DPart w={0.068} h={0.02} r={0.01} color={INK} outline={false} castShadow={false} position={[outer * (sclW * 0.62), -0.014, 0.018]} rotationZ={-outer * 0.25} />
                          <Flat2DPart w={0.056} h={0.018} r={0.009} color={INK} outline={false} castShadow={false} position={[outer * (sclW * 0.56), -0.032, 0.018]} rotationZ={-outer * 0.5} />
                        </>
                      );
                    }
                    const lashY = sclH / 2 - Math.max(0, lidH - 0.012);
                    return (
                      <>
                        {/* 3 fanned upturned bold-ink cartoon lashes clearly readable at phone size */}
                        <Flat2DPart w={0.08} h={0.022} r={0.011} color={INK} outline={false} castShadow={false} position={[outer * (sclW * 0.56), lashY + 0.026, 0.018]} rotationZ={outer * 0.68} />
                        <Flat2DPart w={0.078} h={0.021} r={0.01} color={INK} outline={false} castShadow={false} position={[outer * (sclW * 0.68), lashY + 0.006, 0.018]} rotationZ={outer * 0.34} />
                        <Flat2DPart w={0.064} h={0.019} r={0.009} color={INK} outline={false} castShadow={false} position={[outer * (sclW * 0.66), lashY - 0.018, 0.018]} rotationZ={outer * 0.04} />
                      </>
                    );
                  })()}
                </group>
              );
            })}

            {/* Sculpted front nose bridge + tip shadow (or 16-way upturned simian snout + almond nostrils when species === "monkey") */}
            {isMonkey && monkey16 ? (
              monkey16.noseMode !== "none" && (
                <group position={[monkey16.noseMode === "side" ? 0.08 : 0, 0.34, 0.016]}>
                  {monkey16.noseMode === "side" ? (
                    <>
                      {/* Side-profile upturned monkey nose pad + single side nostril */}
                      <Flat2DPart w={0.08} h={0.044} r={0.022} color={shadeHex(faceSkin, 0.84)} outline={false} castShadow={false} position={[0, 0, -0.001]} />
                      <Flat2DPart w={0.036} h={0.02} r={0.01} color={INK} outline={false} castShadow={false} position={[0.01, 0.002, 0.002]} rotationZ={-0.32} />
                    </>
                  ) : (
                    <>
                      {/* Front & 3/4 broad upturned simian snout bridge, twin angled almond nostrils & philtrum */}
                      <Flat2DPart w={0.13} h={0.052} r={0.026} color={shadeHex(faceSkin, 0.84)} outline={false} castShadow={false} position={[0, -0.002, -0.001]} />
                      <Flat2DPart w={0.042} h={0.022} r={0.011} color={INK} outline={false} castShadow={false} position={[-0.036, 0.004, 0.002]} rotationZ={0.44} />
                      <Flat2DPart w={0.042} h={0.022} r={0.011} color={INK} outline={false} castShadow={false} position={[0.036, 0.004, 0.002]} rotationZ={-0.44} />
                      <Flat2DPart w={0.012} h={0.036} r={0.006} color={shadeHex(faceSkin, 0.72)} outline={false} castShadow={false} position={[0, -0.034, 0.001]} />
                    </>
                  )}
                </group>
              )
            ) : (() => {
              const noseShape: NoseShapeKind = spec.appearance?.facialFeatures?.noseShape ?? "straight";
              const frontNose = FRONT_NOSE_SHAPES[noseShape];
              return (
                <>
                  {hp.isThreeQuarter && <ThreeQuarterNose absYawRad={absYawRad} noseShape={noseShape} />}
                  {!angled && (
                    <group position={[0, 0.345, 0.016]}>
                      <Shape2DPart shape={frontNose.bridge} color={shadeHex(skin, 0.78)} outline={false} castShadow={false} position={[0, 0, -0.001]} />
                      <Shape2DPart shape={frontNose.tipArc} color={INK} outline={false} castShadow={false} position={[0, 0, 0.001]} />
                      <Flat2DPart w={0.013} h={0.008} r={0.004} color={shadeHex(skin, 0.56)} outline={false} castShadow={false} position={[-frontNose.nostrilSpan, -0.028, 0.0015]} rotationZ={0.28} />
                      <Flat2DPart w={0.013} h={0.008} r={0.004} color={shadeHex(skin, 0.56)} outline={false} castShadow={false} position={[frontNose.nostrilSpan, -0.028, 0.0015]} rotationZ={-0.28} />
                    </group>
                  )}
                </>
              );
            })()}

            {/* Anatomically Tapered Expressive Brows (supports per-character brow style: normal | thick | arched | stern) */}
            {(() => {
              const browStyle = spec.appearance?.facialFeatures?.brows ?? "normal";
              const browW = (browStyle === "thick" ? 0.2 : browStyle === "stern" ? 0.195 : 0.185) * (hp.isSide ? 0.85 : 1);
              const browH = browStyle === "thick" ? 0.056 : browStyle === "stern" ? 0.048 : browStyle === "arched" ? 0.034 : 0.044;
              const browTiltOff = browStyle === "stern" ? 0.09 : browStyle === "arched" ? -0.06 : 0;
              const browLiftOff = browStyle === "arched" ? 0.02 : browStyle === "stern" ? -0.015 : 0;
              const browArch = browStyle === "stern" || pose.browTilt > 0.15 ? -0.016 : browStyle === "arched" || pose.browLiftY > 0.03 ? 0.028 : 0.016;
              const browShapeL = makeTaperedBrowShape(browW, browH, browArch, -1);
              const browShapeR = makeTaperedBrowShape(browW, browH, browArch, 1);
              return (
                <>
                  {hp.showLeftEye && (
                    <Shape2DPart
                      shape={browShapeL}
                      color={hairColor}
                      outline={false}
                      castShadow={false}
                      position={[hp.isSide ? 0 : -body.eyeSpacing, 0.6 + pose.browLiftY + browLiftOff - pose.browAsym * 0.022, 0.02]}
                      rotationZ={-(pose.browTilt + browTiltOff) + pose.browAsym * 0.14}
                    />
                  )}
                  {hp.showRightEye && (
                    <Shape2DPart
                      shape={browShapeR}
                      color={hairColor}
                      outline={false}
                      castShadow={false}
                      position={[hp.isSide ? 0 : body.eyeSpacing, 0.6 + pose.browLiftY + browLiftOff + pose.browAsym * 0.032, 0.02]}
                      rotationZ={pose.browTilt + browTiltOff + pose.browAsym * 0.18}
                    />
                  )}
                </>
              );
            })()}

            {/* Eyewear */}
            {effectiveEyewear && effectiveEyewear !== "none" && (
              <group position={[0, 0.46, 0.034]}>
                {hp.isSide ? (
                  <>
                    {/* Single side-profile lens + temple arm extending back to the ear */}
                    {effectiveEyewear === "sunglasses" ? (
                      <Flat2DPart w={0.2} h={0.17} r={0.03} color="#111827" castShadow={false} position={[0, 0, 0]} />
                    ) : effectiveEyewear === "cyber-visor" ? (
                      <Flat2DPart w={0.34} h={0.16} r={0.05} color="#38BDF8" castShadow={false} position={[-hp.dir * 0.04, 0, 0.004]} />
                    ) : (
                      <SpectacleLens2D w={0.2} h={0.17} r={effectiveEyewear === "round" || effectiveEyewear === "monocle" ? 0.085 : 0.03} position={[0, 0, 0]} />
                    )}
                    {effectiveEyewear !== "monocle" && (
                      <Flat2DPart w={0.28} h={0.028} r={0.01} color={INK} outline={false} castShadow={false} position={[-hp.dir * 0.21, 0.015, 0.004]} />
                    )}
                  </>
                ) : effectiveEyewear === "monocle" ? (
                  <SpectacleLens2D w={0.22} h={0.22} r={0.11} position={[0.17, 0, 0]} />
                ) : effectiveEyewear === "cyber-visor" ? (
                  <Flat2DPart w={0.78} h={0.18} r={0.06} color="#38BDF8" castShadow={false} position={[0, 0, 0.004]} />
                ) : effectiveEyewear === "sunglasses" ? (
                  <>
                    <Flat2DPart w={0.24} h={0.18} r={0.03} color="#111827" castShadow={false} position={[-0.17, 0, 0]} />
                    <Flat2DPart w={0.24} h={0.18} r={0.03} color="#111827" castShadow={false} position={[0.17, 0, 0]} />
                    <Flat2DPart w={0.12} h={0.04} r={0.01} color={INK} outline={false} castShadow={false} position={[0, 0.02, 0.01]} />
                  </>
                ) : (
                  <>
                    <SpectacleLens2D w={0.24} h={0.18} r={effectiveEyewear === "round" ? 0.09 : 0.03} position={[-0.17, 0, 0]} />
                    <SpectacleLens2D w={0.24} h={0.18} r={effectiveEyewear === "round" ? 0.09 : 0.03} position={[0.17, 0, 0]} />
                    <Flat2DPart w={0.12} h={0.036} r={0.012} color={INK} outline={false} castShadow={false} position={[0, 0.02, 0.004]} />
                  </>
                )}
              </group>
            )}

            {/* Illustrated Facial Hair (layered cleanly in front of skin age lines at z=0.011; behind CurvedMouth2D at z=0.024) */}
            {!hp.isSide && effectiveFacialHair && effectiveFacialHair !== "none" && effectiveFacialHair !== "stubble" && (() => {
              const tqMouthScaleX = hp.isThreeQuarter ? Math.max(0.76, Math.cos((absYawRad ?? Math.PI / 4) * 0.65)) : 1;
              const tqMouthShiftX = hp.isThreeQuarter ? (1 - tqMouthScaleX) * 0.045 : 0;
              const isBeardStyle =
                effectiveFacialHair === "beard" ||
                effectiveFacialHair === "full-beard" ||
                effectiveFacialHair === "long-beard" ||
                effectiveFacialHair === "goatee";
              const beardPos = isBeardStyle
                ? frontBeardPlacement(effectiveFacialHair, hp.isThreeQuarter, faceShift, tqMouthShiftX, tqMouthScaleX)
                : null;
              return (
              <group position={[0, FACIAL_HAIR_Y, 0.016]}>
                {effectiveFacialHair === "mustache" && (
                  <group position={[tqMouthShiftX, 0, 0]} scale={[tqMouthScaleX, 1, 1]}>
                    <Mustache2D color={facialHairColor} />
                  </group>
                )}
                {(effectiveFacialHair === "drooping-mustache" || effectiveFacialHair === "long-beard") && (
                  <group position={[tqMouthShiftX, 0, 0]} scale={[tqMouthScaleX, 1, 1]}>
                    {/* Historical downward-sweeping parted whiskers (bāzìhú 八字胡) framing the mouth */}
                    <Shape2DPart shape={DROOPING_WHISKER_L} color={facialHairColor} outlineScale={[1.09, 1.09]} castShadow={false} position={[0, 0, 0.011]} />
                    <Shape2DPart shape={DROOPING_WHISKER_R} color={facialHairColor} outlineScale={[1.09, 1.09]} castShadow={false} position={[0, 0, 0.011]} />
                  </group>
                )}
                {isBeardStyle && beardPos && (
                  <group position={[beardPos.x, 0, 0]} scale={[beardPos.scaleX, 1, 1]}>
                    <FrontBeard style={effectiveFacialHair} color={facialHairColor} />
                  </group>
                )}
                {/* Upper-lip mustache, raised above the beard and a shade darker so it reads against it */}
                {(effectiveFacialHair === "beard" || effectiveFacialHair === "full-beard") && (
                  <group position={[tqMouthShiftX, 0, 0]} scale={[tqMouthScaleX, 1, 1]}>
                    <Mustache2D color={shadeHex(facialHairColor, 0.86)} small z={0.009} />
                  </group>
                )}
                {effectiveFacialHair === "goatee" && (
                  <group position={[tqMouthShiftX, 0, 0]} scale={[tqMouthScaleX, 1, 1]}>
                    <Mustache2D color={facialHairColor} small z={0.009} />
                  </group>
                )}
              </group>
              );
            })()}

            {/* Subtle age cues (behind facial hair at z=0.011 so beards/stubble/mustaches are never overlaid by facial lines) */}
            {hp.isSide && (effectiveAge === "middle" || effectiveAge === "elder") && (
              <group position={[0, 0, 0.011]}>
                <Flat2DPart w={0.16} h={0.013} r={0.006} color={shadeHex(skin, 0.62)} outline={false} castShadow={false} position={[0.04, 0.685, 0]} />
                <Flat2DPart w={0.11} h={0.013} r={0.006} color={shadeHex(skin, 0.62)} outline={false} castShadow={false} position={[0, 0.365, 0]} />
                {effectiveAge === "elder" && <Flat2DPart w={0.05} h={0.011} r={0.005} color={shadeHex(skin, 0.62)} outline={false} castShadow={false} position={[-0.115, 0.455, 0]} rotationZ={0.22} />}
              </group>
            )}
            {!hp.isSide && (effectiveAge === "middle" || effectiveAge === "elder") && (() => {
              const crease = shadeHex(skin, 0.62);
              const isElder = effectiveAge === "elder";
              return (
                <group position={[0, 0, 0.011]}>
                  {/* Forehead crease(s) */}
                  <Flat2DPart w={isElder ? 0.28 : 0.22} h={0.013} r={0.006} color={crease} outline={false} castShadow={false} position={[0, 0.685, 0]} />
                  {isElder && (
                    <Flat2DPart w={0.2} h={0.012} r={0.006} color={crease} outline={false} castShadow={false} position={[0, 0.655, 0]} />
                  )}
                  {/* Subtle under-eye creases */}
                  <Flat2DPart w={isElder ? 0.13 : 0.105} h={0.013} r={0.006} color={crease} outline={false} castShadow={false} position={[-body.eyeSpacing, 0.365, 0]} />
                  <Flat2DPart w={isElder ? 0.13 : 0.105} h={0.013} r={0.006} color={crease} outline={false} castShadow={false} position={[body.eyeSpacing, 0.365, 0]} />
                  {/* Cheek / nasolabial creases only when completely clean-shaven */}
                  {(!effectiveFacialHair || effectiveFacialHair === "none") && (
                    <>
                      <Flat2DPart w={0.013} h={isElder ? 0.11 : 0.085} r={0.006} color={crease} outline={false} castShadow={false} position={[-0.22, 0.24, 0]} rotationZ={-0.18} />
                      <Flat2DPart w={0.013} h={isElder ? 0.11 : 0.085} r={0.006} color={crease} outline={false} castShadow={false} position={[0.22, 0.24, 0]} rotationZ={0.18} />
                    </>
                  )}
                  {/* Crow's-feet accents for elder characters */}
                  {isElder && (
                    <>
                      <Flat2DPart w={0.05} h={0.011} r={0.005} color={crease} outline={false} castShadow={false} position={[-(body.eyeSpacing + 0.105), 0.455, 0]} rotationZ={0.22} />
                      <Flat2DPart w={0.05} h={0.011} r={0.005} color={crease} outline={false} castShadow={false} position={[body.eyeSpacing + 0.105, 0.455, 0]} rotationZ={-0.22} />
                    </>
                  )}
                </group>
              );
            })()}

            {/* Expressive Curved / Rhubarb Mouth (uses skin tone over dark beards for clear readability) */}
            {(() => {
              const hasDarkBeard =
                (effectiveFacialHair === "beard" || effectiveFacialHair === "full-beard" || effectiveFacialHair === "goatee") &&
                hexLuminance(facialHairColor) < 0.25;
              const customLip = ap?.facialFeatures?.lipColor;
              const mouthW = hp.isSide ? Math.min(0.2, pose.mouthWidth * 0.72) : pose.mouthWidth;
              const sideOpenEdgePush = hp.isSide && (pose.mouthOpen || pose.mouthMood === "open") ? 0.014 : 0;
              const tqMouthScaleX = hp.isThreeQuarter ? Math.max(0.76, Math.cos((absYawRad ?? Math.PI / 4) * 0.65)) : 1;
              const tqMouthShiftX = hp.isThreeQuarter ? (1 - tqMouthScaleX) * 0.045 : 0;
              return (
                <group position={[hp.isSide ? sideMouthX(mouthW) + sideOpenEdgePush - faceShift : tqMouthShiftX, 0, 0]} scale={[tqMouthScaleX, 1, 1]}>
                <CurvedMouth2D
                  mood={pose.mouthMood}
                  w={mouthW}
                  h={pose.mouthHeight}
                  open={pose.mouthOpen}
                  visemeKind={pose.visemeKind}
                  cornerBias={pose.mouthCornerBias}
                  color={hasDarkBeard ? skin : customLip ?? INK}
                  lipColor={hasDarkBeard ? skin : customLip}
                  sculptedLips={Boolean(customLip && !hasDarkBeard)}
                  isSide={hp.isSide}
                />
                {/* Subtle curved lower-lip shadow crescent on closed unstyled mouths only */}
                {!pose.mouthOpen && pose.mouthMood !== "open" && !customLip && !isDead && (!effectiveFacialHair || effectiveFacialHair === "none" || effectiveFacialHair === "mustache") && (
                  <Shape2DPart shape={makeLowerLipShadowShape(mouthW)} color={shadeHex(skin, 0.8)} outline={false} castShadow={false} position={[0, 0.168, 0.014]} />
                )}
                </group>
              );
            })()}
            </group>
            )}
            </group>
            )}
            {/* Soft rounded pale-blue dread wash on skin behind eyes/brows when terrified */}
            {state.expression === "terrified" && !(ap?.photoHead && !hp.isBack) && (
              <mesh position={[0, 0.46, 0.011]}>
                <planeGeometry args={[0.92, 0.92]} />
                <meshBasicMaterial
                  map={softFaceOverlayTexture("#60A5FA", "dread")}
                  transparent
                  opacity={0.42}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}
            <FaceFx3D
              fx={
                state.fx ??
                (state.expression === "crying"
                  ? "tears"
                  : state.action === "sleeping" || state.action === "sleep_desk" || state.action === "sit_sleep"
                    ? "zzz"
                    : undefined)
              }
              frame={frame}
              faceShiftX={profile.faceShiftX}
              eyeSpacing={body.eyeSpacing}
              isSide={profile.isSide}
              isBack={profile.isBack}
              showLeftEye={profile.showLeftEye}
              showRightEye={profile.showRightEye}
            />
          </group>
        </group>
        </group>
      </group>
    </group>
    </ShadingContext.Provider>
  );
};
