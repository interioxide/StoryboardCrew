import React, { useMemo } from "react";
import { SCREEN } from "../finish/lights";
import { Box, Cyl, Sph, Cone, type KindProps } from "./prims";
import { getScreenTexture } from "../screenTextures";

const WOOD = "#8B5A2B";
const DARK = "#2B2D34";

export const Sofa: React.FC<KindProps> = ({ color = "#C0392B" }) => (
  <group>
    <Box s={[3.2, 0.5, 1.3]} p={[0, 0.45, 0]} c={color} kind="fabric" />
    <Box s={[3.2, 0.8, 0.35]} p={[0, 1.0, -0.48]} c={color} kind="fabric" />
    <Box s={[0.35, 0.75, 1.3]} p={[-1.42, 0.75, 0]} c={color} kind="fabric" />
    <Box s={[0.35, 0.75, 1.3]} p={[1.42, 0.75, 0]} c={color} kind="fabric" />
    <Box s={[1.25, 0.22, 1.0]} p={[-0.64, 0.8, 0.08]} c={color} kind="fabric" />
    <Box s={[1.25, 0.22, 1.0]} p={[0.64, 0.8, 0.08]} c={color} kind="fabric" />
    {[-1.4, 1.4].map(x => <Box key={x} s={[0.14, 0.2, 0.14]} p={[x, 0.1, 0.5]} c={DARK} kind="wood" />)}
  </group>
);

export const Armchair: React.FC<KindProps> = ({ color = "#C0392B" }) => (
  <group>
    <Box s={[1.3, 0.5, 1.2]} p={[0, 0.45, 0]} c={color} kind="fabric" />
    <Box s={[1.3, 0.8, 0.3]} p={[0, 1.0, -0.45]} c={color} kind="fabric" />
    <Box s={[0.28, 0.7, 1.2]} p={[-0.55, 0.75, 0]} c={color} kind="fabric" />
    <Box s={[0.28, 0.7, 1.2]} p={[0.55, 0.75, 0]} c={color} kind="fabric" />
  </group>
);

export const Lamp: React.FC<KindProps> = ({ color = "#F1E3C6" }) => (
  <group>
    <Cyl rt={0.18} rb={0.22} h={0.06} p={[0, 0.03, 0]} c={DARK} kind="metal" />
    <Cyl rt={0.04} h={0.4} p={[0, 0.26, 0]} c={DARK} kind="metal" />
    <Cone rad={0.3} h={0.42} p={[0, 0.66, 0]} c={color} kind="fabric" seg={20} open emissive="#FFD9A0" />
  </group>
);

export const FloorLamp: React.FC<KindProps> = ({ color = "#F1E3C6" }) => (
  <group>
    <Cyl rt={0.26} rb={0.3} h={0.06} p={[0, 0.03, 0]} c={DARK} kind="metal" />
    <Cyl rt={0.04} h={2.1} p={[0, 1.1, 0]} c={DARK} kind="metal" />
    <Cyl rt={0.22} rb={0.36} h={0.5} p={[0, 2.3, 0]} c={color} kind="fabric" seg={20} />
  </group>
);

export const Plant: React.FC<KindProps> = ({ color = "#2E8B57" }) => (
  <group>
    {/* Terracotta pot + rim + soil */}
    <Cyl rt={0.36} rb={0.25} h={0.52} p={[0, 0.26, 0]} c="#B5651D" />
    <Cyl rt={0.4} rb={0.38} h={0.09} p={[0, 0.54, 0]} c="#C87528" />
    <Cyl rt={0.33} rb={0.33} h={0.04} p={[0, 0.57, 0]} c="#4A321F" />
    {/* Fanned arching botanical leaves radiating from the pot */}
    {[
      { p: [0, 0.98, 0] as [number, number, number], r: [0, 0, 0] as [number, number, number], sc: [0.16, 0.58, 0.05] as [number, number, number], c: color },
      { p: [-0.22, 0.9, 0.06] as [number, number, number], r: [0.1, 0.2, 0.45] as [number, number, number], sc: [0.15, 0.52, 0.05] as [number, number, number], c: color },
      { p: [0.22, 0.92, -0.04] as [number, number, number], r: [-0.1, -0.2, -0.42] as [number, number, number], sc: [0.15, 0.54, 0.05] as [number, number, number], c: color },
      { p: [-0.32, 0.78, -0.08] as [number, number, number], r: [-0.2, 0.3, 0.78] as [number, number, number], sc: [0.14, 0.44, 0.05] as [number, number, number], c: "#247347" },
      { p: [0.32, 0.78, 0.08] as [number, number, number], r: [0.2, -0.3, -0.76] as [number, number, number], sc: [0.14, 0.44, 0.05] as [number, number, number], c: "#247347" },
      { p: [-0.1, 0.86, 0.22] as [number, number, number], r: [0.55, 0.1, 0.18] as [number, number, number], sc: [0.14, 0.46, 0.05] as [number, number, number], c: "#3BA368" },
      { p: [0.1, 0.86, -0.22] as [number, number, number], r: [-0.55, -0.1, -0.18] as [number, number, number], sc: [0.14, 0.46, 0.05] as [number, number, number], c: "#247347" },
    ].map((leaf, i) => (
      <group key={i} position={leaf.p} rotation={leaf.r}>
        <Sph rad={0.68} p={[0, 0, 0]} c={leaf.c} sc={leaf.sc} seg={10} />
      </group>
    ))}
  </group>
);

export const Fridge: React.FC<KindProps> = ({ color = "#BFE3E8" }) => (
  <group>
    <Box s={[1.1, 2.7, 1.0]} p={[0, 1.35, 0]} c={color} kind="ceramic" />
    <Box s={[1.04, 0.04, 0.02]} p={[0, 1.8, 0.51]} c={DARK} kind="metal" />
    <Box s={[0.07, 0.5, 0.08]} p={[0.42, 2.2, 0.53]} c="#94A3B8" kind="metal" />
    <Box s={[0.07, 0.7, 0.08]} p={[0.42, 1.25, 0.53]} c="#94A3B8" kind="metal" />
  </group>
);

export const Counter: React.FC<KindProps> = ({ color = "#3FB6A8" }) => (
  <group>
    <Box s={[2.4, 1.3, 0.95]} p={[0, 0.65, 0]} c={color} kind="wood" />
    <Box s={[2.5, 0.1, 1.05]} p={[0, 1.35, 0]} c="#F7F4EC" kind="ceramic" />
    {[-0.6, 0.6].map(x => <Box key={x} s={[1.0, 0.9, 0.02]} p={[x, 0.6, 0.48]} c={color} kind="wood" />)}
  </group>
);

export const Bed: React.FC<KindProps> = ({ color = "#F7C6A5" }) => (
  <group>
    <Box s={[2.4, 0.5, 3.2]} p={[0, 0.25, 0]} c={WOOD} kind="wood" />
    <Box s={[2.3, 0.3, 3.0]} p={[0, 0.65, 0.05]} c="#F7F4EC" kind="fabric" />
    <Box s={[2.32, 0.12, 2.0]} p={[0, 0.82, 0.55]} c={color} kind="fabric" />
    <Box s={[0.9, 0.2, 0.55]} p={[-0.55, 0.88, -1.1]} c="#FFFFFF" kind="fabric" />
    <Box s={[0.9, 0.2, 0.55]} p={[0.55, 0.88, -1.1]} c="#FFFFFF" kind="fabric" />
    <Box s={[2.4, 1.2, 0.15]} p={[0, 0.9, -1.6]} c={WOOD} kind="wood" />
  </group>
);

export const Nightstand: React.FC<KindProps> = ({ color = WOOD }) => (
  <group>
    <Box s={[0.8, 0.85, 0.7]} p={[0, 0.43, 0]} c={color} kind="wood" />
    <Box s={[0.6, 0.02, 0.02]} p={[0, 0.55, 0.36]} c={DARK} kind="metal" />
  </group>
);

export const Desk: React.FC<KindProps> = ({ color = WOOD }) => (
  <group>
    {/* Beveled overhang tabletop + recessed under-apron (top surface flush at y = 1.16) */}
    <Box s={[2.4, 0.09, 1.1]} p={[0, 1.115, 0]} c={color} kind="wood" />
    <Box s={[2.28, 0.06, 0.98]} p={[0, 1.04, 0]} c="#7A4E26" kind="wood" />
    {/* Subtle writing blotter pad on tabletop */}
    <Box s={[0.92, 0.012, 0.56]} p={[-0.24, 1.165, 0.08]} c="#2B3442" kind="fabric" />
    {/* Left framed trestle legs + lower stretcher rail */}
    <Box s={[0.09, 1.02, 0.09]} p={[-1.08, 0.51, 0.42]} c={DARK} kind="metal" />
    <Box s={[0.09, 1.02, 0.09]} p={[-1.08, 0.51, -0.42]} c={DARK} kind="metal" />
    <Box s={[0.07, 0.07, 0.84]} p={[-1.08, 0.22, 0]} c={DARK} kind="metal" />
    {/* Back modesty panel */}
    <Box s={[1.56, 0.52, 0.06]} p={[-0.3, 0.78, -0.42]} c="#7A4E26" kind="wood" />
    {/* Right 3-drawer cabinet pedestal with recessed drawer fronts & metallic pulls */}
    <Box s={[0.68, 0.96, 0.96]} p={[0.78, 0.56, 0]} c={color} kind="wood" />
    <Box s={[0.62, 0.08, 0.88]} p={[0.78, 0.04, 0]} c={DARK} kind="wood" />
    {[0.26, 0.56, 0.86].map((dy, i) => (
      <group key={i} position={[0.78, dy, 0]}>
        <Box s={[0.58, 0.24, 0.04]} p={[0, 0, 0.49]} c="#B8834F" kind="wood" />
        <Box s={[0.18, 0.032, 0.04]} p={[0, 0.015, 0.52]} c="#CBD5E1" />
      </group>
    ))}
  </group>
);

export const Chair: React.FC<KindProps> = ({ color = WOOD }) => (
  <group>
    <Box s={[0.8, 0.1, 0.8]} p={[0, 0.7, 0]} c={color} />
    <Box s={[0.8, 0.7, 0.08]} p={[0, 1.05, -0.36]} c={color} />
    {[[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]].map(([x, z]) => (
      <Box key={`${x}${z}`} s={[0.08, 0.66, 0.08]} p={[x!, 0.33, z!]} c={color} />
    ))}
  </group>
);

export const Bookshelf: React.FC<KindProps> = ({ color = WOOD }) => {
  const books = ["#C0392B", "#2E86C1", "#F4B942", "#27AE60", "#8E44AD"];
  return (
    <group>
      <Box s={[1.6, 2.7, 0.5]} p={[0, 1.35, -0.02]} c={color} />
      {[0.55, 1.25, 1.95].map((y, row) => (
        <group key={y}>
          <Box s={[1.5, 0.05, 0.46]} p={[0, y - 0.32, 0.03]} c={DARK} />
          {books.map((b, i) => <Box key={i} s={[0.2, 0.5 - ((i + row) % 3) * 0.06, 0.36]} p={[-0.55 + i * 0.26, y - 0.05, 0.08]} c={b} />)}
        </group>
      ))}
    </group>
  );
};

/** The picture alone, facing the front round its own middle. */
export const TvScreen: React.FC<KindProps & { size: [number, number] }> = ({
  size,
  text,
  screenMotif = "tv-news",
  screenSubject = "auto",
  screenLines,
  screenAccent = "#DC2626",
}) => {
  const linesKey = screenLines?.join("||") ?? "";
  const screenTex = useMemo(
    () =>
      getScreenTexture(
        screenMotif,
        "#132232",
        screenAccent,
        text ?? "NEWS",
        screenLines?.length ? screenLines : ["SPECIAL REPORT"],
        1.45 / 0.8,
        screenSubject,
      ),
    [screenMotif, screenSubject, screenAccent, text, linesKey],
  );
  return (
    <mesh userData={SCREEN}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={screenTex} toneMapped={false} />
    </mesh>
  );
};
export const Tv: React.FC<KindProps> = ({ color = DARK, ...screen }) => (
  <group>
    <Box s={[1.6, 0.95, 0.12]} p={[0, 0.48, 0]} c={color} />
    <group position={[0, 0.48, 0.068]}>
      <TvScreen {...screen} size={[1.45, 0.8]} />
    </group>
  </group>
);

export const Rug: React.FC<KindProps> = ({ color = "#E9D8B4" }) => (
  <group>
    <Box s={[3.0, 0.02, 2.0]} p={[0, 0.011, 0]} c="#B5512D" />
    <Box s={[2.7, 0.022, 1.7]} p={[0, 0.012, 0]} c={color} />
  </group>
);
