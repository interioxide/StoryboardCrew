# Thumbnail Guide

A thumbnail has **under 1 second** to earn a click, usually at tiny phone size. Use this guide for every Short cover and every long-form thumbnail.

---

## The 6 Golden Rules

1. **2–5 words max.** If you need more, it's too long (enforced by `npm run validate`).
2. **Don't repeat the title.** The thumbnail text and title should complement each other, not say the same thing.
3. **Big and bold.** Thick fonts, readable on a phone.
4. **High contrast.** White or yellow text with a thick black outline or drop shadow.
5. **One focal point.** Expressive character/host reaction + one clear object + the text. Nothing else.
6. **Clear emotion.** Shocked, confused, or amazed beats neutral every time.

---

## Thumbnail + Title Work Together

The thumbnail **teases** the idea. The title **explains** it. Together they create the curiosity gap.

| Topic | Thumbnail Text | Title |
|---|---|---|
| Voyager 1 | **1 DAY AWAY** | A Message to Voyager 1 Now Takes a Full Day |
| Black Friday | **NOT ABOUT MONEY** | Why Is It Called Black Friday? |
| Venus | **DAY > YEAR?!** | On Venus, a Day Lasts Longer Than a Year |
| Macy's balloons | **THEY LET IT GO?!** | Macy's Used to Release Its Balloons Into the Sky |
| Four-color map | **ONLY 4 COLORS** | It Took 124 Years to Prove This Map Trick |
| Cleopatra | **WAIT, WHAT?!** | Cleopatra Lived Closer to Us Than the Pyramids |

---

## Thumbnail Text Formulas

| Formula | Examples |
|---|---|
| **Shock reaction** | "WAIT, WHAT?!" · "NO WAY" |
| **Big number** | "49 YEARS" · "124 YEARS" · "3 HEARTS" |
| **Myth-bust** | "IT'S A LIE" · "NOT PUMPKIN" |
| **Mystery** | "NOBODY KNEW" · "THE REAL REASON" |
| **Comparison** | "DAY > YEAR" · "OLDER THAN AZTECS" |
| **Question** | "WHY YELLOW?" · "WHO NAMED IT?" |

---

## Layout

```
┌─────────────────────────┐
│                         │
│     BIG TEXT (2–5)      │  ← upper third
│                         │
│   ┌─────┐               │
│   │REACT│     [OBJECT]  │  ← middle: character/host reacting + one subject
│   │     │               │
│   └─────┘               │
│                         │
│   (keep bottom clear)   │  ← YouTube buttons and title cover this area
└─────────────────────────┘
```

- **Text:** upper third, centered or slightly to one side
- **Character / Host (when present):** large, about 30–40% of the frame, facing toward the subject
- **Subject:** one clear object (a planet, a balloon, a map)
- **Safe zones:** keep text out of the corners and the bottom 20%. Timestamps, buttons, and captions cover those areas.

---

## Sizes

| Format | Aspect Ratio | Size |
|---|---|---|
| **Shorts cover** | 9:16 (vertical, `"short-9x16"`) | 1080 × 1920 px (`Thumbnail` composition — main `thumbnail.png` for 9:16) |
| **Long-form thumbnail** | 16:9 (horizontal, `"landscape-16x9"`) | 1280 × 720 px (`ThumbnailWide` composition — main `thumbnail.png` for 16:9; min. 640 px wide, under 2 MB, JPG or PNG) |

> **Tip:** Design long-form thumbnails so key elements still read clearly when shrunk to ~160 px wide.

---

## Fonts (Free, Google Fonts)

| Font | Style | Best For |
|---|---|---|
| **Anton** | Tall, condensed, heavy | Short punchy text |
| **Bebas Neue** | Clean, all caps | Numbers and labels |
| **Montserrat Black** | Wide, very bold | General use (default in `channels/<id>/style_bible.yaml`) |
| **Luckiest Guy** | Playful, cartoon | Fun or comedic topics |

Pick **1–2 fonts** and use them consistently across every thumbnail so the channel looks recognizable.

---

## Colors

Use the channel's locked brand colors from `channels/<id>/style_bible.yaml` / `channels/<id>/channel.json` with high-contrast text:

| Element | Suggested Color |
|---|---|
| Main text | Warm white (`#F7F4EC`) or yellow/gold |
| Text outline | Thick dark ink (`6–10 px+`) + drop shadow |
| Highlight word | Gold or bright yellow (`#FFE14D`) |
| Background | Deep navy, dark purple, or a simple low-clutter gradient |
| Accent | Red arrow or circle (use sparingly) |

> **Contrast check:** View the thumbnail in grayscale. If the text still stands out immediately, contrast is good.

---

## Shorts vs. Long-Form

### Shorts
- In the Shorts feed, viewers mostly see the **video**, not the thumbnail.
- The cover matters on your **channel page**, in **search**, and in **suggestions**.
- Pick a cover frame (`heroSceneId`) with **one clear focal subject/reaction + clean upper third**.
- Put matching 3–6 word hook text on screen in the **first frame**, so it doubles as hook text (see `docs/HOOK_FORMULA.md`).

### Long-Form
- The thumbnail matters **far more**—it's the primary driver of clicks.
- Always design a **custom thumbnail**, never an auto-generated frame.
- Test it small. If you can't read it at phone size, simplify it.

---

## Copyright Rules

- **No official logos or game, movie, or brand art** (for example, the Grand Theft Auto logo).
- **No photos of celebrities or real people** you don't have rights to.
- **Draw your own original vector/3D versions** and add your own typography.
- **NASA images** are generally free to use with credit (`"Image: NASA/JPL-Caltech"`).
- **Use CC0 or public-domain images** from trusted sources, logged in `assets/LICENSES.csv`.

---

## Mistakes to Avoid

- More than 5 words
- Repeating the video title verbatim
- Thin fonts or low-contrast colors
- Text in the corners or bottom 20%
- Too many objects or faces
- Clickbait the video doesn't deliver
- A different style on every video—keep a consistent channel look

---

## Thumbnail Checklist (use for every video)

- [ ] 2–5 words (hard validator limit: ≤ 5 words)
- [ ] Doesn't repeat the title
- [ ] Bold font with a thick dark outline
- [ ] High contrast (passes the grayscale test)
- [ ] Clear emotion on any featured character/host
- [ ] One subject, no clutter
- [ ] Nothing important in the corners or bottom 20%
- [ ] Readable at phone size (~160 px wide)
- [ ] No copyrighted logos or brand art
- [ ] Matches the channel's brand colors and fonts

---

## Measure It

In **YouTube Studio → Analytics → Reach**, check **Impressions click-through rate (CTR)** for long-form videos.

- **4–10%** → healthy
- **Under 3%** → test a new thumbnail (YouTube lets you replace thumbnails on published videos)

> Shorts CTR is less meaningful because most views come from the Shorts feed. For Shorts, focus on **"Viewed vs. swiped away"** instead (see `docs/HOOK_FORMULA.md`).
