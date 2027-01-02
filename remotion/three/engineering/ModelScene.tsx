import React from "react";
import { DEFAULT_STYLE_BIBLE } from "../../lib/styleBible";
import type { ModelSpec } from "../../../src/script/scriptJson";
import type { Scene3DProps } from "../Scene3D";
import { useModelSubject } from "./modelSubject";
import { SubjectScene } from "./SubjectScene";

/** A model from model.json on the engineering stage. */
export const ModelScene: React.FC<Scene3DProps> = props => {
  const spec = props.scene3d.model as ModelSpec & { data: NonNullable<ModelSpec["data"]> };
  const subject = useModelSubject(spec, props.engineering ?? DEFAULT_STYLE_BIBLE.engineering);
  return <SubjectScene {...props} subject={subject} spec={spec} />;
};
