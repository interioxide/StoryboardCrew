import React from "react";
import type { DressingItemSpec, DressingKind } from "../../../src/script/scriptJson.js";
import { DRESSING_FOOTPRINT, WALL_DRESSING } from "../../lib/dressing";
import { ContactShadow } from "../ContactShadow";
import { Inked } from "../Inked";
import type { KindProps } from "./prims";
import { Armchair, Bed, Bookshelf, Chair, Counter, Desk, FloorLamp, Fridge, Lamp, Nightstand, Plant, Rug, Sofa, Tv } from "./furniture";
import { Calendar, Clock, Poster, StickyNote, WallPhone, Window } from "./wall";
import { Crate, Mug, Pumpkin, Sign, TrashCan } from "./small";
import { Bush, Car, Door, Fence, Flowers, Motorcycle, Streetlight, StreetlightLightEffect } from "./outdoor";
import { ElectricFan } from "./ElectricFan";

export const DRESSING_COMPONENTS: Record<DressingKind, React.FC<KindProps>> = {
  sofa: Sofa, armchair: Armchair, lamp: Lamp, "floor-lamp": FloorLamp, plant: Plant,
  poster: Poster, calendar: Calendar, "wall-phone": WallPhone, fridge: Fridge, counter: Counter,
  bed: Bed, nightstand: Nightstand, clock: Clock, rug: Rug, window: Window,
  door: Door, desk: Desk, chair: Chair, bookshelf: Bookshelf, tv: Tv,
  mug: Mug, pumpkin: Pumpkin, "sticky-note": StickyNote, sign: Sign, fence: Fence,
  bush: Bush, flowers: Flowers, car: Car, motorcycle: Motorcycle, streetlight: Streetlight, "trash-can": TrashCan, crate: Crate,
  "electric-fan": ElectricFan,
};

/** Story set dressing: each item ink-outlined and toon-shaded at character scale. */
export const Dressing: React.FC<{
  items: DressingItemSpec[];
  hiddenIndices?: ReadonlySet<number>;
  frame?: number;
  fps?: number;
}> = ({ items, hiddenIndices, frame, fps }) => (
  <>
    {items.map((d, i) => {
      if (hiddenIndices?.has(i)) return null;
      const K = DRESSING_COMPONENTS[d.kind];
      const sc = d.scale ?? 1;
      const thin = d.kind === "rug" || d.kind === "sticky-note" || d.kind === "mug" || d.kind === "electric-fan" || d.kind === "flowers";
      const fp = DRESSING_FOOTPRINT[d.kind] ?? [1.0, 1.0];
      const grounded = !WALL_DRESSING.has(d.kind) && d.kind !== "rug" && d.kind !== "sticky-note";
      return (
        <group key={`${d.kind}-${i}`} position={d.pos} rotation={[0, d.rotY ?? 0, 0]} scale={[sc, sc, sc]}>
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
          {grounded && <ContactShadow width={fp[0]} depth={fp[1]} opacity={d.pos[1] > 0.2 ? 0.34 : 0.42} />}
          {d.kind === "streetlight" && <StreetlightLightEffect />}
        </group>
      );
    })}
  </>
);
