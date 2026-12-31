import React from "react";
import type { DressingItemSpec, DressingKind, Scene3dSpec } from "../../../src/script/scriptJson.js";
import { DRESSING_FOOTPRINT, repeats, WALL_DRESSING } from "../../lib/dressing";
import { resolveCatalogModelForKind, type CatalogEntryInfo } from "../../lib/modelMatch";
import { ContactShadow } from "../ContactShadow";
import { Inked } from "../Inked";
import { useRenderStyle } from "../RenderStyleContext";
import { buildFurniture, FURNITURE_COLOR, isFurniture, LAMP_HEIGHT } from "../../lib/realisticFurniture";
import { hangFrom, isFixture } from "../../lib/realisticFixtures";
import { RealisticFixture } from "../realistic/Fixtures";
import { RealisticFurniture } from "../realistic/Furniture";
import { canCopy } from "../../lib/realisticHouse";
import { BuiltCopies } from "../realistic/House";
import { isSmall } from "../../lib/realisticSmall";
import { RealisticSmall } from "../realistic/Small";
import { GlbModelProp } from "../Props3D";
import type { KindProps } from "./prims";
import { Armchair, Bed, Bookshelf, Chair, Counter, Desk, FloorLamp, Fridge, Lamp, Nightstand, Plant, Rug, Sofa, Tv } from "./furniture";
import { Calendar, Clock, Poster, StickyNote, WallPhone, Window } from "./wall";
import { Crate, Mug, Pumpkin, Sign, TrashCan } from "./small";
import { Bush, Car, Door, Fence, Flowers, Motorcycle, Streetlight, StreetlightLightEffect } from "./outdoor";
import { ElectricFan } from "./ElectricFan";
import { Chandelier } from "./Chandelier";

const RECT_SHADOW_KINDS = new Set<DressingKind>([
  "sofa", "armchair", "fridge", "counter", "bed", "nightstand", "desk", "chair", "bookshelf", "tv", "crate", "car",
]);

export const DRESSING_COMPONENTS: Record<DressingKind, React.FC<KindProps>> = {
  sofa: Sofa, armchair: Armchair, lamp: Lamp, "floor-lamp": FloorLamp, plant: Plant,
  poster: Poster, calendar: Calendar, "wall-phone": WallPhone, fridge: Fridge, counter: Counter,
  bed: Bed, nightstand: Nightstand, clock: Clock, rug: Rug, window: Window,
  door: Door, desk: Desk, chair: Chair, bookshelf: Bookshelf, tv: Tv,
  mug: Mug, pumpkin: Pumpkin, "sticky-note": StickyNote, sign: Sign, fence: Fence,
  bush: Bush, flowers: Flowers, car: Car, motorcycle: Motorcycle, streetlight: Streetlight, "trash-can": TrashCan, crate: Crate,
  "electric-fan": ElectricFan,
  chandelier: Chandelier,
};

/** Story set dressing: upgrades to matching catalog .glb models when available, falling back to procedural geometry. */
export const Dressing: React.FC<{
  items: DressingItemSpec[];
  hiddenIndices?: ReadonlySet<number>;
  frame?: number;
  fps?: number;
  modelCatalog?: Record<string, CatalogEntryInfo>;
  lighting?: Scene3dSpec["lighting"];
  /** Height of the room's ceiling, which a chandelier hangs from in the realistic look. */
  ceiling?: number | undefined;
}> = ({ items, hiddenIndices, frame, fps, modelCatalog, lighting = "day", ceiling }) => {
  const { look, finish } = useRenderStyle(), realistic = look === "realistic";
  const hidden = hiddenIndices ? [...hiddenIndices].join() : "";
  /** With the cinematic finish, sixteen of the same chair are one chair drawn in sixteen places. */
  const together = React.useMemo(() => {
    if (!finish || !realistic) return [];
    return repeats(items, hiddenIndices, i => {
      const { kind, color } = items[i]!;
      if (!isFurniture(kind) || kind === "poster" || kind === "window" || LAMP_HEIGHT[kind] !== undefined || resolveCatalogModelForKind(kind, modelCatalog, { hasCustomOverrides: Boolean(color) })) return null;
      return canCopy(buildFurniture(kind, color, i % 4)) ? String(i % 4) : null;
    }).map(own => {
      const { kind, color } = items[own[0]!]!;
      return { own, built: buildFurniture(kind as Exclude<typeof kind & keyof typeof FURNITURE_COLOR, "poster">, color, own[0]! % 4), places: own.map(i => ({ at: items[i]!.pos, turn: items[i]!.rotY ?? 0, scale: items[i]!.scale ?? 1, seed: i })) };
    });
  }, [items, hidden, finish, realistic, modelCatalog]); // eslint-disable-line react-hooks/exhaustive-deps
  const shared = new Set(together.flatMap(g => g.own));
  return (
  <>
    {together.map(g => <BuiltCopies key={g.own.join()} built={g.built} places={g.places} indoors />)}
    {items.map((d, i) => {
      if (hiddenIndices?.has(i)) return null;
      const K = DRESSING_COMPONENTS[d.kind];
      const sc = d.scale ?? 1;
      const thin = d.kind === "rug" || d.kind === "sticky-note" || d.kind === "mug" || d.kind === "electric-fan" || d.kind === "flowers";
      const fp = DRESSING_FOOTPRINT[d.kind] ?? [1.0, 1.0];
      const grounded = !WALL_DRESSING.has(d.kind) && d.kind !== "rug" && d.kind !== "sticky-note";
      const glbMatch = resolveCatalogModelForKind(d.kind, modelCatalog, {
        hasCustomOverrides: Boolean(d.color || d.text || d.screenMotif || d.screenLines?.length),
      });
      return (
        <group key={`${d.kind}-${i}`} position={realistic && d.kind === "chandelier" ? [d.pos[0], hangFrom(d.pos[1], ceiling, sc).y, d.pos[2]] : d.pos} rotation={[0, d.rotY ?? 0, 0]} scale={[sc, sc, sc]}>
          {shared.has(i) ? null : glbMatch ? (
            <GlbModelProp modelId={glbMatch.modelId} targetHeightM={glbMatch.targetHeightM} />
          ) : realistic && isFurniture(d.kind) ? (
            <RealisticFurniture item={{ ...d, kind: d.kind }} seed={i} lighting={lighting}>
              {d.kind === "poster" && <K color={d.color} text={d.text} />}
            </RealisticFurniture>
          ) : realistic && isFixture(d.kind) ? (
            <RealisticFixture item={{ ...d, kind: d.kind }} lighting={lighting} frame={frame} fps={fps} ceiling={ceiling} />
          ) : realistic && isSmall(d.kind) ? (
            <RealisticSmall item={{ ...d, kind: d.kind }} seed={i} lighting={lighting} indoors={ceiling !== undefined} frame={frame} fps={fps} />
          ) : (
            <Inked thickness={thin ? 0.015 : 0.03}>
              <K
                color={d.color}
                text={d.text}
                frame={frame}
                fps={fps}
                screenMotif={d.screenMotif}
                screenSubject={d.screenSubject}
                screenLines={d.screenLines}
                screenAccent={d.screenAccent}
              />
            </Inked>
          )}
          {grounded && (
            <ContactShadow
              width={fp[0]}
              depth={fp[1]}
              opacity={d.pos[1] > 0.2 ? 0.34 : 0.42}
              shape={RECT_SHADOW_KINDS.has(d.kind) ? "rect" : "round"}
            />
          )}
          {d.kind === "streetlight" && !realistic && <StreetlightLightEffect />}
        </group>
      );
    })}
  </>
  );
};
