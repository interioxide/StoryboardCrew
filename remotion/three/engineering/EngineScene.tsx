import React from "react";
import { withJoined } from "../../lib/engineering/parts";
import { DEFAULT_STYLE_BIBLE } from "../../lib/styleBible";
import type { MachineData, MachineSpec } from "../../../src/script/scriptJson";
import type { Scene3DProps } from "../Scene3D";
import { useCarEngineSubject } from "./carEngineSubject";
import { useEngineSubject } from "./engineSubject";
import { SubjectScene } from "./SubjectScene";

export { GRID_MM } from "./engineSubject";

type Props = Scene3DProps & { machine: MachineSpec & { data: MachineData } };

const Single: React.FC<Props> = ({ machine, ...props }) => {
  const subject = useEngineSubject(machine, props.engineering ?? DEFAULT_STYLE_BIBLE.engineering, props.scene3d.camera);
  // The crankcase and head cover open with what they are bolted to.
  const { cut, seeThrough } = machine;
  const spec = {
    ...machine,
    ...(cut ? { cut: { ...cut, parts: withJoined(cut.parts) } } : {}),
    ...(seeThrough ? { seeThrough: { ...seeThrough, parts: withJoined(seeThrough.parts) } } : {}),
  };
  return <SubjectScene {...props} subject={subject} spec={spec} />;
};

const Car: React.FC<Props> = ({ machine, ...props }) => {
  const subject = useCarEngineSubject(machine, props.engineering ?? DEFAULT_STYLE_BIBLE.engineering);
  // Seen from the side, so the row of cylinders shows.
  return <SubjectScene {...props} subject={subject} spec={{ ...machine, azimuth: machine.azimuth ?? 58 }} />;
};

/** A machine on the engineering stage. */
export const EngineScene: React.FC<Scene3DProps> = props => {
  const machine = props.scene3d.machine as MachineSpec & { data: MachineData };
  return machine.data.car ? <Car {...props} machine={machine} /> : <Single {...props} machine={machine} />;
};
