import React from "react";
import { Composition, Still, type CalculateMetadataFunction } from "remotion";
import type { RenderPlan } from "../src/render/types.js";
import { Short } from "./Short";
import { Thumbnail } from "./Thumbnail";
import { SAMPLE_PLAN } from "./sample";
import { galleryPlan } from "./infographicGallery";

const GALLERY = galleryPlan("short-9x16");
const GALLERY_WIDE = galleryPlan("landscape-16x9");
import { FontGate } from "./FontGate";

const GatedShort: React.FC<RenderPlan> = p => <FontGate><Short {...p} /></FontGate>;
const GatedThumbnail: React.FC<RenderPlan> = p => <FontGate><Thumbnail {...p} /></FontGate>;

const metadata: CalculateMetadataFunction<RenderPlan> = ({ props }) => ({
  durationInFrames: props.durationFrames, width: props.width, height: props.height, fps: props.fps,
});
/** The vertical Thumbnail still takes the plan's frame size (ThumbnailWide stays 1280×720). */
const stillMetadata: CalculateMetadataFunction<RenderPlan> = ({ props }) => ({ width: props.width, height: props.height });

export const Root: React.FC = () => (
  <>
    <Composition id="Short" component={GatedShort} defaultProps={SAMPLE_PLAN} calculateMetadata={metadata}
      durationInFrames={SAMPLE_PLAN.durationFrames} fps={30} width={SAMPLE_PLAN.width} height={SAMPLE_PLAN.height} />
    <Still id="Thumbnail" component={GatedThumbnail} defaultProps={SAMPLE_PLAN} calculateMetadata={stillMetadata}
      width={SAMPLE_PLAN.width} height={SAMPLE_PLAN.height} />
    <Still id="ThumbnailWide" component={GatedThumbnail} defaultProps={SAMPLE_PLAN} width={1280} height={720} />
    <Composition id="InfographicGallery" component={GatedShort} defaultProps={GALLERY}
      durationInFrames={GALLERY.durationFrames} fps={30} width={GALLERY.width} height={GALLERY.height} />
    <Composition id="InfographicGalleryWide" component={GatedShort} defaultProps={GALLERY_WIDE}
      durationInFrames={GALLERY_WIDE.durationFrames} fps={30} width={GALLERY_WIDE.width} height={GALLERY_WIDE.height} />
  </>
);
