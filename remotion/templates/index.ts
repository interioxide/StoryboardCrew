import type React from "react";
import type { TemplateProps } from "./common";
import { TitleCard } from "./TitleCard";
import { CharacterBullets } from "./CharacterBullets";
import { ComparisonSplit, ThenVsNow } from "./Split";
import { StatPop } from "./StatPop";
import { DataChart } from "./DataChart";
import { CallToAction } from "./CallToAction";
import { Shoutout } from "./Shoutout";
import { Timeline } from "./Timeline";
import { MapPin } from "./MapPin";
import { DidYouKnow } from "./DidYouKnow";
import { WhiteboardSketch } from "./WhiteboardSketch";
import {
  FullCutaway,
  HostPlusMap,
  HostPlusSplit,
  HostPlusTimeline,
  MythVsFact,
  SizeComparison,
} from "./StudioTemplates";

export const TEMPLATES: Record<string, React.FC<TemplateProps>> = {
  "title-card": TitleCard,
  "character-bullets": CharacterBullets,
  "comparison-split": ComparisonSplit,
  "stat-pop": StatPop,
  "data-chart": DataChart,
  "call-to-action": CallToAction,
  timeline: Timeline,
  "map-pin": MapPin,
  "did-you-know": DidYouKnow,
  "then-vs-now": ThenVsNow,
  host_plus_map: HostPlusMap,
  host_plus_split: HostPlusSplit,
  host_plus_timeline: HostPlusTimeline,
  full_cutaway: FullCutaway,
  size_comparison: SizeComparison,
  myth_vs_fact: MythVsFact,
  "whiteboard-sketch": WhiteboardSketch,
  shoutout: Shoutout,
};
