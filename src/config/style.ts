import { z } from "zod";

export const DEFAULT_STYLE = {
  palette: ["#FFD84D", "#7FD1FF", "#FF9EC7", "#9EE493", "#FFB86B", "#C7A6FF"],
  mascotColor: "#FF6B4A",
  textColor: "#FFFFFF",
  textOutline: "#1D1D1F",
  musicVolume: 0.12,
  sfxVolume: 0.5,
};

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a hex color like #FFD84D");
const volume = z.number().min(0).max(1);

export const StyleSchema = z.object({
  palette: z.array(hex).min(1).default(DEFAULT_STYLE.palette),
  mascotColor: hex.default(DEFAULT_STYLE.mascotColor),
  textColor: hex.default(DEFAULT_STYLE.textColor),
  textOutline: hex.default(DEFAULT_STYLE.textOutline),
  musicVolume: volume.default(DEFAULT_STYLE.musicVolume),
  sfxVolume: volume.default(DEFAULT_STYLE.sfxVolume),
});

export type Style = z.infer<typeof StyleSchema>;
