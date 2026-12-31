import { made } from "./realistic/made";
import React, { useMemo } from "react";
import * as THREE from "three";
import type { Scene3dSpec, SceneEra } from "../../src/script/scriptJson.js";
import { getStainedGlassTexture, getWindowPaneTexture } from "./textures";
import { SurfaceMaterial } from "./materials";

export type InteriorWindowStyle = NonNullable<NonNullable<Scene3dSpec["enclosure"]>["windows"]>;

interface InteriorWindowsProps {
  style: Exclude<InteriorWindowStyle, "none">;
  lighting: Scene3dSpec["lighting"];
  era?: SceneEra;
  archStyle?: "none" | "roman" | "gothic" | "columns";
  backdrop?: string;
  weather?: string;
  wallTrim: string;
  accentColor?: string;
  skyTop?: string;
  skyBottom?: string;
}

const IRON = "#1F242D";
const SILL_HIGHLIGHT = "#E2E8F0";

/** Simple crisp toon box for architectural frames, sills, mullions, shutters, and drapes. */
const FrameBox: React.FC<{
  size: [number, number, number];
  position: [number, number, number];
  rotation?: [number, number, number];
  color: string;
}> = ({ size, position, rotation, color }) => (
  <mesh position={position} rotation={rotation} receiveShadow>
    <boxGeometry args={size} />
    <SurfaceMaterial kind="wood" color={color} />
  </mesh>
);

/** Deep 4-sided recessed casing + protruding sill & header molding. */
const WindowCasing: React.FC<{
  w: number;
  h: number;
  frameThick?: number;
  depth?: number;
  color: string;
  sillColor?: string;
  pediment?: boolean;
}> = ({ w, h, frameThick = 0.14, depth = 0.18, color, sillColor, pediment = false }) => {
  const sill = sillColor ?? color;
  return (
    <group>
      {/* Top header jamb */}
      <FrameBox size={[w + frameThick * 2, frameThick, depth]} position={[0, h / 2 + frameThick / 2, depth / 2]} color={color} />
      {/* Bottom sill ledge (protrudes further into the room for architectural depth) */}
      <FrameBox size={[w + frameThick * 2 + 0.24, frameThick * 1.15, depth + 0.14]} position={[0, -h / 2 - frameThick * 0.55, (depth + 0.14) / 2]} color={sill} />
      {/* Subtle lower apron trim under sill */}
      <FrameBox size={[w + frameThick * 1.6, frameThick * 0.55, depth * 0.65]} position={[0, -h / 2 - frameThick * 1.35, (depth * 0.65) / 2]} color={color} />
      {/* Left & right vertical jambs */}
      <FrameBox size={[frameThick, h, depth]} position={[-w / 2 - frameThick / 2, 0, depth / 2]} color={color} />
      <FrameBox size={[frameThick, h, depth]} position={[w / 2 + frameThick / 2, 0, depth / 2]} color={color} />
      {/* Optional classical header cornice/pediment */}
      {pediment && (
        <FrameBox size={[w + frameThick * 2 + 0.28, frameThick * 0.9, depth + 0.1]} position={[0, h / 2 + frameThick * 1.35, (depth + 0.1) / 2]} color={sill} />
      )}
    </group>
  );
};

/** Subtle angled daylight/moonlight spill halo just in front of the window glass. */
const WindowLightSpill: React.FC<{
  w: number;
  h: number;
  lighting: InteriorWindowsProps["lighting"];
  stained?: boolean;
}> = ({ w, h, lighting, stained = false }) => {
  if (lighting === "night" || lighting === "noir") return null;
  const col = stained
    ? (lighting === "golden" ? "#FDE68A" : "#93C5FD")
    : lighting === "golden"
      ? "#FDE68A"
      : lighting === "dramatic"
        ? "#FDBA74"
        : "#E0F2FE";
  const opacity = lighting === "golden" ? 0.14 : stained ? 0.12 : 0.08;
  return (
    <mesh position={[0, -h * 0.22, 0.52]} rotation={[0.38, 0, 0]}>
      <planeGeometry args={[w * 0.92, h * 0.85]} />
      <meshBasicMaterial color={col} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
};

/**
 * Renders distinct, era-aware, richly illustrated 3D interior windows on a room's back wall.
 * Replaces the generic 5-flat-rectangle placeholder with 8 tailored architectural styles
 * and canvas-illustrated exterior views (sky, clouds, stars, moon, skyline, mountains, town, forest, weather).
 */
export const InteriorWindows3D: React.FC<InteriorWindowsProps> = ({
  style,
  lighting,
  era,
  archStyle = "none",
  backdrop = "none",
  weather = "none",
  wallTrim,
  accentColor,
  skyTop,
  skyBottom,
}) => {
  const isPreModern = era === "ancient" || era === "medieval" || era === "renaissance" || era === "early-modern";
  const isModern = era === "modern" || era === "futuristic";
  const hasColonade = archStyle !== "none";

  // Panoramic modern windows default to a subtle city skyline silhouette if backdrop is "none"
  const effectiveBackdrop =
    backdrop !== "none"
      ? backdrop
      : style === "panoramic" && (isModern || era === "vintage")
        ? "skyline"
        : style === "shuttered" && isPreModern
          ? "town"
          : "none";

  // Adaptive bay positions so not every indoor room looks like a 5-window cathedral
  const bayXs = useMemo(() => {
    if (style === "panoramic") return [-6.5, 0, 6.5];
    if (style === "industrial") return [-6.2, 0, 6.2];
    if (style === "curtained" || style === "blinds" || style === "shuttered" || style === "lattice") {
      return hasColonade ? [-6.0, -3.0, 0, 3.0, 6.0] : [-5.5, 0, 5.5];
    }
    // "tall", "stained-glass", "arched" align with Roman/Gothic/column bays
    return hasColonade ? [-6.0, -3.0, 0, 3.0, 6.0] : [-5.8, -1.95, 1.95, 5.8];
  }, [style, hasColonade]);

  // Pre-build cached illustrated textures per bay variant
  const textures = useMemo(() => {
    return bayXs.map((_, i) =>
      style === "stained-glass"
        ? getStainedGlassTexture(lighting, i)
        : getWindowPaneTexture({
            lighting,
            backdrop: effectiveBackdrop,
            weather,
            skyTop,
            skyBottom,
            variant: i,
          }),
    );
  }, [bayXs, style, lighting, effectiveBackdrop, weather, skyTop, skyBottom]);

  // Pick a tasteful curtain fabric color from scene accentColor (fallback to warm slate/terracotta/linen)
  const drapeColor = accentColor ?? (lighting === "night" || lighting === "noir" ? "#334155" : "#B45309");
  const slatColor = lighting === "noir" ? "#CBD5E1" : "#F1F5F9";

  return (
    <group>
      {bayXs.map((wx, i) => {
        const tex = textures[i]!;

        if (style === "lattice") {
          // Traditional East Asian hanji/shoji translucent paper-and-wood lattice screens (no Western glass)
          const w = 2.35;
          const h = 4.2;
          const paperCol =
            lighting === "night" || lighting === "noir"
              ? "#B8A682"
              : lighting === "sunset" || lighting === "golden" || lighting === "dramatic"
                ? "#F2DEC0"
                : "#EFE6D2";
          const timber = "#4E3422";
          return (
            <group key={i} position={[wx, 3.6, 0.27]}>
              {/* Translucent rice-paper backing panel */}
              <mesh position={[0, 0, 0.04]}>
                <planeGeometry args={[w, h]} />
                <meshStandardMaterial {...made("paper")} color={paperCol} emissive={paperCol} emissiveIntensity={lighting === "night" ? 0.14 : 0.28} roughness={0.92} />
              </mesh>
              {/* Outer dark-timber screen frame */}
              <FrameBox size={[w + 0.18, 0.14, 0.14]} position={[0, h / 2 + 0.05, 0.07]} color={timber} />
              <FrameBox size={[w + 0.18, 0.14, 0.14]} position={[0, -h / 2 - 0.05, 0.07]} color={timber} />
              <FrameBox size={[0.14, h + 0.18, 0.14]} position={[-w / 2 - 0.05, 0, 0.07]} color={timber} />
              <FrameBox size={[0.14, h + 0.18, 0.14]} position={[w / 2 + 0.05, 0, 0.07]} color={timber} />
              {/* Lower wooden kickboard (gungpan) */}
              <FrameBox size={[w, 0.85, 0.09]} position={[0, -h / 2 + 0.42, 0.07]} color={wallTrim} />
              {/* Fine wooden lattice grid (salmun) */}
              {[-0.78, -0.26, 0.26, 0.78].map((lx, li) => (
                <FrameBox key={`lv-${li}`} size={[0.045, h - 0.85, 0.08]} position={[lx, 0.42, 0.08]} color={timber} />
              ))}
              {[-0.95, -0.35, 0.25, 0.85, 1.45].map((ly, li) => (
                <FrameBox key={`lh-${li}`} size={[w, 0.045, 0.08]} position={[0, ly, 0.08]} color={timber} />
              ))}
            </group>
          );
        }

        if (style === "panoramic") {
          // Wide modern floor-to-ceiling / corporate office curtain-wall bays
          const w = 5.6;
          const h = 4.6;
          const mullionColor = isModern ? IRON : wallTrim;
          return (
            <group key={i} position={[wx, 4.45, 0.28]}>
              <mesh position={[0, 0, 0.04]}>
                <planeGeometry args={[w, h]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              <WindowCasing w={w} h={h} frameThick={0.12} depth={0.16} color={mullionColor} sillColor={mullionColor} />
              {/* Vertical structural mullions dividing each wide bay into 3 tall panes */}
              <FrameBox size={[0.07, h, 0.14]} position={[-w / 6, 0, 0.09]} color={mullionColor} />
              <FrameBox size={[0.07, h, 0.14]} position={[w / 6, 0, 0.09]} color={mullionColor} />
              {/* High architectural transom bar */}
              <FrameBox size={[w, 0.08, 0.14]} position={[0, h * 0.26, 0.09]} color={mullionColor} />
              {/* Subtle rolled-up roller-shade valance at the top */}
              <FrameBox size={[w - 0.08, 0.16, 0.14]} position={[0, h / 2 - 0.12, 0.14]} color={SILL_HIGHLIGHT} />
              <WindowLightSpill w={w} h={h} lighting={lighting} />
            </group>
          );
        }

        if (style === "industrial") {
          // Factory / warehouse / loft black-steel multi-pane grid windows
          const w = 4.2;
          const h = 3.5;
          return (
            <group key={i} position={[wx, 4.65, 0.28]}>
              <mesh position={[0, 0, 0.04]}>
                <planeGeometry args={[w, h]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              <WindowCasing w={w} h={h} frameThick={0.16} depth={0.22} color={IRON} sillColor={wallTrim} />
              {/* 4x3 black steel muntin grid */}
              {[-w / 4, 0, w / 4].map((mx, mi) => (
                <FrameBox key={`iv-${mi}`} size={[0.055, h, 0.1]} position={[mx, 0, 0.08]} color={IRON} />
              ))}
              {[-h / 6, h / 6].map((my, mi) => (
                <FrameBox key={`ih-${mi}`} size={[w, 0.055, 0.1]} position={[0, my, 0.08]} color={IRON} />
              ))}
              <WindowLightSpill w={w} h={h} lighting={lighting} />
            </group>
          );
        }

        if (style === "stained-glass") {
          // Gothic / cathedral / historic hall jewel-toned leaded stained glass
          const w = 1.45;
          const h = 3.1;
          return (
            <group key={i} position={[wx, 4.85, 0.28]}>
              {/* Rectangular lower stained-glass lancet */}
              <mesh position={[0, -0.2, 0.04]}>
                <planeGeometry args={[w, h]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              {/* Pointed/arched stained-glass crown */}
              <mesh position={[0, h / 2 - 0.2, 0.04]}>
                <circleGeometry args={[w / 2, 20, 0, Math.PI]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              {/* Deep stone surround & pointed arch hood molding */}
              <FrameBox size={[0.18, h, 0.24]} position={[-w / 2 - 0.09, -0.2, 0.12]} color={wallTrim} />
              <FrameBox size={[0.18, h, 0.24]} position={[w / 2 + 0.09, -0.2, 0.12]} color={wallTrim} />
              <FrameBox size={[w + 0.52, 0.2, 0.34]} position={[0, -h / 2 - 0.3, 0.17]} color={wallTrim} />
              <mesh position={[0, h / 2 - 0.2, 0.12]}>
                <torusGeometry args={[w / 2 + 0.09, 0.11, 8, 20, Math.PI]} />
                <SurfaceMaterial kind="wood" color={wallTrim} />
              </mesh>
              {/* Wrought-iron horizontal saddle bars + center mullion */}
              <FrameBox size={[0.05, h + w * 0.45, 0.08]} position={[0, 0.02, 0.08]} color={IRON} />
              {[-0.95, 0.05, 1.05].map((sy, si) => (
                <FrameBox key={`sb-${si}`} size={[w, 0.045, 0.08]} position={[0, sy, 0.08]} color={IRON} />
              ))}
              <WindowLightSpill w={w} h={h} lighting={lighting} stained />
            </group>
          );
        }

        if (style === "arched") {
          // Grand Romanesque / classical / Spanish-colonial arched window with fanlight
          const w = 1.65;
          const h = 2.6;
          const r = w / 2;
          return (
            <group key={i} position={[wx, 4.75, 0.28]}>
              <mesh position={[0, -0.25, 0.04]}>
                <planeGeometry args={[w, h]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              <mesh position={[0, h / 2 - 0.25, 0.04]}>
                <circleGeometry args={[r, 24, 0, Math.PI]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              {/* Jambs, sill & semicircular arch trim with keystone */}
              <FrameBox size={[0.16, h, 0.2]} color={wallTrim} position={[-r - 0.08, -0.25, 0.1]} />
              <FrameBox size={[0.16, h, 0.2]} color={wallTrim} position={[r + 0.08, -0.25, 0.1]} />
              <FrameBox size={[w + 0.48, 0.18, 0.32]} color={wallTrim} position={[0, -h / 2 - 0.34, 0.16]} />
              <mesh position={[0, h / 2 - 0.25, 0.11]}>
                <torusGeometry args={[r + 0.08, 0.1, 8, 24, Math.PI]} />
                <SurfaceMaterial kind="wood" color={wallTrim} />
              </mesh>
              {/* Keystone at arch apex */}
              <FrameBox size={[0.22, 0.28, 0.26]} position={[0, h / 2 - 0.25 + r + 0.08, 0.13]} color={wallTrim} />
              {/* Transom bar + casement mullions + radial fanlight spokes */}
              <FrameBox size={[w, 0.08, 0.12]} position={[0, h / 2 - 0.25, 0.09]} color={wallTrim} />
              <FrameBox size={[0.06, h, 0.1]} position={[0, -0.25, 0.09]} color={wallTrim} />
              <FrameBox size={[w, 0.05, 0.1]} position={[0, -0.25, 0.09]} color={wallTrim} />
              {[-0.55, 0, 0.55].map((ang, ai) => (
                <FrameBox
                  key={`fan-${ai}`}
                  size={[0.045, r, 0.08]}
                  position={[Math.sin(ang) * (r * 0.5), h / 2 - 0.25 + Math.cos(ang) * (r * 0.5), 0.08]}
                  rotation={[0, 0, -ang]}
                  color={wallTrim}
                />
              ))}
              <WindowLightSpill w={w} h={h} lighting={lighting} />
            </group>
          );
        }

        if (style === "shuttered") {
          // Warm casement window with flanking 3D louvered wooden shutters & iron hinges
          const w = 1.65;
          const h = 2.35;
          const shutterW = 0.72;
          return (
            <group key={i} position={[wx, 4.6, 0.28]}>
              <mesh position={[0, 0, 0.04]}>
                <planeGeometry args={[w, h]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              <WindowCasing w={w} h={h} frameThick={0.13} depth={0.18} color={wallTrim} />
              {/* Casement cross mullions */}
              <FrameBox size={[0.065, h, 0.1]} position={[0, 0, 0.08]} color={wallTrim} />
              <FrameBox size={[w, 0.06, 0.1]} position={[0, 0.15, 0.08]} color={wallTrim} />
              <FrameBox size={[w, 0.05, 0.09]} position={[0, -0.55, 0.08]} color={wallTrim} />

              {/* Left & Right 3D angled louvered shutters */}
              {([-1, 1] as const).map(side => (
                <group
                  key={side}
                  position={[side * (w / 2 + 0.13), 0, 0.16]}
                  rotation={[0, -side * 0.24, 0]}
                >
                  {/* Shutter outer panel */}
                  <FrameBox size={[shutterW, h + 0.12, 0.07]} position={[side * (shutterW / 2), 0, 0]} color={wallTrim} />
                  {/* Horizontal louver slats */}
                  {Array.from({ length: 7 }, (_, si) => {
                    const sy = -h * 0.38 + (si / 6) * (h * 0.76);
                    return (
                      <FrameBox
                        key={si}
                        size={[shutterW - 0.16, 0.045, 0.09]}
                        position={[side * (shutterW / 2), sy, 0.015]}
                        rotation={[0.35, 0, 0]}
                        color={IRON}
                      />
                    );
                  })}
                  {/* Top & bottom wrought-iron strap hinges */}
                  <FrameBox size={[0.26, 0.07, 0.09]} position={[side * 0.14, h * 0.34, 0.02]} color={IRON} />
                  <FrameBox size={[0.26, 0.07, 0.09]} position={[side * 0.14, -h * 0.34, 0.02]} color={IRON} />
                </group>
              ))}
              <WindowLightSpill w={w} h={h} lighting={lighting} />
            </group>
          );
        }

        if (style === "curtained") {
          // Cozy residential / parlor / bedroom window with curtain rod, finials & pleated drapes
          const w = 1.9;
          const h = 2.55;
          return (
            <group key={i} position={[wx, 4.6, 0.28]}>
              <mesh position={[0, 0, 0.04]}>
                <planeGeometry args={[w, h]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              <WindowCasing w={w} h={h} frameThick={0.12} depth={0.16} color={wallTrim} />
              {/* Double-hung sash crossbars */}
              <FrameBox size={[w, 0.075, 0.1]} position={[0, 0.06, 0.08]} color={wallTrim} />
              <FrameBox size={[0.05, h, 0.09]} position={[0, 0, 0.08]} color={wallTrim} />
              {/* Curtain rod + spherical finials */}
              <mesh position={[0, h / 2 + 0.3, 0.26]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.035, 0.035, w + 1.35, 10]} />
                <SurfaceMaterial kind="metal" color={IRON} />
              </mesh>
              {([-1, 1] as const).map(side => (
                <group key={side}>
                  <mesh position={[side * (w / 2 + 0.7), h / 2 + 0.3, 0.26]}>
                    <sphereGeometry args={[0.075, 10, 8]} />
                    <SurfaceMaterial kind="metal" color={IRON} />
                  </mesh>
                  {/* 3 layered pleated drape folds */}
                  {[0, 1, 2].map(fold => (
                    <FrameBox
                      key={fold}
                      size={[0.2, h + 0.55, 0.12 + (fold % 2) * 0.05]}
                      position={[side * (w / 2 + 0.08 + fold * 0.17), -0.02, 0.24 + (fold % 2) * 0.03]}
                      color={drapeColor}
                    />
                  ))}
                  {/* Tie-back band */}
                  <FrameBox
                    size={[0.56, 0.09, 0.2]}
                    position={[side * (w / 2 + 0.26), -0.45, 0.27]}
                    color={wallTrim}
                  />
                </group>
              ))}
              <WindowLightSpill w={w} h={h} lighting={lighting} />
            </group>
          );
        }

        if (style === "blinds") {
          // Office / noir / apartment Venetian-blind windows
          const w = 2.15;
          const h = 2.55;
          return (
            <group key={i} position={[wx, 4.6, 0.28]}>
              <mesh position={[0, 0, 0.04]}>
                <planeGeometry args={[w, h]} />
                <meshBasicMaterial map={tex} />
              </mesh>
              <WindowCasing w={w} h={h} frameThick={0.12} depth={0.18} color={wallTrim} />
              {/* Center vertical sash */}
              <FrameBox size={[0.055, h, 0.09]} position={[0, 0, 0.07]} color={wallTrim} />
              {/* Top blind headrail valance */}
              <FrameBox size={[w - 0.04, 0.14, 0.15]} position={[0, h / 2 - 0.06, 0.14]} color={slatColor} />
              {/* Angled horizontal Venetian blind slats covering upper ~62% of the glass */}
              {Array.from({ length: 10 }, (_, si) => {
                const sy = h / 2 - 0.24 - si * 0.155;
                return (
                  <FrameBox
                    key={si}
                    size={[w - 0.08, 0.045, 0.08]}
                    position={[0, sy, 0.13]}
                    rotation={[0.42, 0, 0]}
                    color={slatColor}
                  />
                );
              })}
              {/* Pull cord on right side */}
              <FrameBox size={[0.02, 1.3, 0.02]} position={[w / 2 - 0.14, 0.2, 0.17]} color={slatColor} />
              <WindowLightSpill w={w} h={h} lighting={lighting} />
            </group>
          );
        }

        // Default: "tall" — Era-aware tall windows (sleek modern vs classic vintage sash vs stone pre-modern lancet)
        const w = isModern ? 1.7 : 1.45;
        const h = 3.25;
        const frameColor = isModern ? IRON : wallTrim;
        return (
          <group key={i} position={[wx, 4.75, 0.28]}>
            <mesh position={[0, 0, 0.04]}>
              <planeGeometry args={[w, h]} />
              <meshBasicMaterial map={tex} />
            </mesh>
            <WindowCasing
              w={w}
              h={h}
              frameThick={isModern ? 0.1 : 0.15}
              depth={isModern ? 0.15 : 0.22}
              color={frameColor}
              sillColor={wallTrim}
              pediment={!isModern}
            />
            {isModern ? (
              <>
                {/* Modern architectural transom + slim center mullion */}
                <FrameBox size={[w, 0.065, 0.1]} position={[0, h * 0.24, 0.08]} color={frameColor} />
                <FrameBox size={[0.055, h, 0.1]} position={[0, 0, 0.08]} color={frameColor} />
              </>
            ) : isPreModern ? (
              <>
                {/* Pre-modern wrought-iron leaded crossbars */}
                <FrameBox size={[0.06, h, 0.09]} position={[0, 0, 0.08]} color={IRON} />
                {[-0.85, 0, 0.85].map((my, mi) => (
                  <FrameBox key={mi} size={[w, 0.055, 0.09]} position={[0, my, 0.08]} color={IRON} />
                ))}
              </>
            ) : (
              <>
                {/* Classic early-modern / vintage 6-over-6 double-hung sash */}
                <FrameBox size={[w, 0.09, 0.12]} position={[0, 0.08, 0.09]} color={wallTrim} />
                <FrameBox size={[0.045, h, 0.08]} position={[0, 0, 0.08]} color={wallTrim} />
                <FrameBox size={[w, 0.045, 0.08]} position={[0, 0.86, 0.08]} color={wallTrim} />
                <FrameBox size={[w, 0.045, 0.08]} position={[0, -0.78, 0.08]} color={wallTrim} />
              </>
            )}
            <WindowLightSpill w={w} h={h} lighting={lighting} />
          </group>
        );
      })}
    </group>
  );
};
