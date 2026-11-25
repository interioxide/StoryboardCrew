import type React from "react";
import type { TemplateProps } from "./common";
import { TitleCard } from "./TitleCard";
import { CharacterBullets } from "./CharacterBullets";
import { ComparisonSplit, ThenVsNow } from "./Split";
import { StatPop } from "./StatPop";
import { CallToAction } from "./CallToAction";
import { Timeline } from "./Timeline";
import { MapPin } from "./MapPin";
import { DidYouKnow } from "./DidYouKnow";

export const TEMPLATES: Record<string, React.FC<TemplateProps>> = {
  "title-card": TitleCard,
  "character-bullets": CharacterBullets,
  "comparison-split": ComparisonSplit,
  "stat-pop": StatPop,
  "call-to-action": CallToAction,
  timeline: Timeline,
  "map-pin": MapPin,
  "did-you-know": DidYouKnow,
  "then-vs-now": ThenVsNow,
};
