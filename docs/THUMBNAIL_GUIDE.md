# Thumbnail & Title Guide

A thumbnail + title pair has **under 1 second** to earn a click, usually at tiny phone size (~160 px wide). Use this guide for every Short cover (`9:16`) and every long-form thumbnail (`16:9`).

---

## The 6 Golden Rules

1. **2–4 short words, ≤ 20 characters target** (hard validator limit: **≤ 5 words**; `npm run validate` warns above **22 characters** because long words shrink the font in `Thumbnail.tsx`).
2. **Never use generic clichés.** Ban topic-blind filler like `"WAIT, WHAT?!"`, `"NO WAY"`, `"IT'S A LIE"`, `"NOBODY KNEW"`, or `"THE REAL REASON"`. Every cover headline must contain **one concrete story anchor** (a specific contrast, number, place, or twist).
3. **Open a curiosity gap — don't spoil the payoff.** Neither the title nor the thumbnail should give away the full twist; together they create tension that only watching resolves.
4. **Front-load the title (first 40–45 characters).** Mobile feeds truncate long titles with `...` — put the strongest hook, conflict, or number at the very start.
5. **One clear focal moment at Frame 30 (1.0 s).** `remotion/Thumbnail.tsx` snapshots `heroSceneId` at **frame 30 (1.0 s)** in `staticMode` and tightens `WIDE` shots to `MS`. Pick a scene whose key emotion and hero prop are **already visible at 1.0 s** (not hidden behind a late `revealAtPct` or late `atWord` reaction).
6. **High contrast & clean safe zones.** Warm off-white (`#F7F4EC`) + yellow/gold (`#FFE14D`) punch word with thick dark outline (`#1D1D1F`) over a calm upper third. Check in grayscale at phone size (~160 px wide).

---

## Title + Thumbnail Synergy (No Spoilers)

The **title** frames the stakes or mystery (without giving away the twist). The **thumbnail** delivers the visual/emotional double-take using a **concrete story anchor** — never repeating the title verbatim.

### English Examples
| Topic | Thumbnail Text (≤ 20 chars) | Title (Curiosity Gap, Front-Loaded) |
|---|---|---|
| Christmas Truce 1914 | **SOCCER IN WAR?!** | Why 100,000 Enemies Stopped Fighting on Christmas |
| Black Friday | **NOT ABOUT SHOPPING** | The Dark Origin Behind "Black Friday" |
| Voyager 1 | **1 DAY PER SIGNAL** | Why Talking to Voyager 1 Now Takes 24 Hours |
| Macy's Balloons | **LET THEM FLY?!** | Why Macy's Stopped Releasing Its Parade Balloons |
| Four-Color Map | **ONLY 4 COLORS?!** | The Map Puzzle That Stumped Math for 124 Years |
| Cleopatra | **CLOSER TO IPHONES** | Why Cleopatra's Timeline Breaks Your Brain |

### Tagalog / Taglish Examples *(keep words short so fonts stay huge!)*
| Topic | Thumbnail Text (≤ 20 chars) | Title (Curiosity Gap, Front-Loaded) |
|---|---|---|
| Christmas Truce 1914 | **PASKO SA GYERA?!** | Paano Pinatigil ng Pasko ang Digmaan Noong 1914? |
| Christmas Truce 1914 | **SUWAY SA HENERAL** | 100,000 Sundalo ang Tumigil sa Gyera Noong Pasko |
| Historical Myth | **HINDI TOTOO 'TO?!** | Ang Pinakamalaking Mito Tungkol sa [Paksa] |
| Big Number | **124 TAON BAGO ALAM** | Bakit 124 Taon Bago Nasagot ang Simpleng Tanong? |

> **Tagalog tip:** Tagalog words are longer on average than English words (`pakikipagkaibigan`, `nagkamayan`, `magkaaway`). Prefer punchy 2–3 word phrases (`PASKO SA GYERA?!`, `SUWAY SA HENERAL`, `TUMIGIL ANG BARIL`) so the font stays massive at phone size.

---

## Story-Specific Thumbnail Formulas

Always plug in a **concrete detail from the video** — never generic filler:

| Formula | Good (Story-Specific) | Bad (Generic Filler — Avoid) |
|---|---|---|
| **Visual paradox** | `PASKO SA GYERA?!` · `SOCCER IN WAR?!` | `WAIT, WHAT?!` · `NO WAY!` |
| **Impossible number** | `100,000 SUWAY` · `124 YEARS` · `3 HEARTS` | `SO MANY!` · `CRAZY NUMBER` |
| **Specific myth-bust** | `HINDI LANG FOOTBALL` · `NOT ABOUT MONEY` | `IT'S A LIE` · `FAKE NEWS` |
| **Shocking contrast** | `DAY > YEAR?!` · `CLOSER TO IPHONES` | `MIND BLOWN` · `UNBELIEVABLE` |
| **Defiance / stakes** | `SUWAY SA HENERAL` · `BANNED IN 1915` | `NOBODY KNEW` · `THE REAL REASON` |
| **Focused question** | `BAKIT TUMIGIL?` · `WHY YELLOW?` | `DID YOU KNOW?` · `GUESS WHY?` |

---

## Layouts & Safe Zones

### `9:16` Vertical Shorts Cover (`1080 × 1920`, `Thumbnail` composition)
```
┌─────────────────────────┐
│   (top 8% clear)        │
│    BIG TEXT (2–4 w)     │  ← upper third (y ≈ 175–505), ≤ 20 chars
│                         │
│   [FOCAL SUBJECT /      │  ← middle: clear emotion + hero prop
│    REACTING CHARACTER]  │    (already visible at frame 30 / 1.0 s)
│                         │
│   (keep bottom 20%      │  ← Shorts UI buttons, channel handle & title
│    and right 12% clear) │
└─────────────────────────┘
```

### `16:9` Landscape Long-Form (`1280 × 720`, `ThumbnailWide` composition)
```
┌───────────────────────────────────────────┐
│         BIG TEXT (2–4 words, ≤ 20 ch)     │  ← top band (y ≈ 42–262)
│                                           │
│    [REACTING CHARACTER]     [HERO PROP]   │  ← center-left / center-right
│                                           │
│                                  [12:34]  │  ← keep bottom-right clear
└───────────────────────────────────────────┘    for YouTube's duration badge
```

---

## Rendering & Typography (Automatic in `remotion/Thumbnail.tsx`)

- **Typography:** Rendered automatically using the channel's locked display font (`FONT` in `remotion/theme.ts`, bold weight `900`), uppercase, auto-split into 1–2 balanced lines.
- **Colors:** Warm off-white (`#F7F4EC`) with thick dark ink stroke (`#1D1D1F`) + drop shadow; the punch word or number is automatically highlighted in bright yellow/gold (`#FFE14D`).
- **Hero Frame:** Captured from `heroSceneId` at **frame 30 (1.0 s)** with subtle contrast/saturation lift (`contrast(1.09) saturate(1.18)`). `WIDE` shots with characters automatically tighten to `MS`.
- **Contrast check:** View the rendered `thumbnail.png` in grayscale at ~160 px width. If the headline and focal silhouette don't pop immediately, shorten the text or pick a cleaner `heroSceneId`.

---

## Shorts vs. Long-Form

### Shorts (`9:16`)
- In the Shorts feed, viewers mostly see the **first frame of the video** (`s1`), while `thumbnail.png` is used on your **channel page**, in **search**, and in **suggestions**.
- Pick a `heroSceneId` with **one unmistakable focal subject/reaction + calm upper third** and **no late-revealing props** (everything visible by 1.0 s).
- Keep on-screen hook text on `s1` short (2–4 words) so the first frame also works as a scroll-stopping cover.

### Long-Form (`16:9`)
- The thumbnail is the **#1 driver of clicks** (Impressions CTR).
- Keep the bottom-right corner completely clear for YouTube's duration timestamp badge.
- Test at ~160 px wide before publishing.

---

## Copyright Rules

- **No official logos, game/movie/brand art, or unlicensed celebrity photos.**
- **100% original 3D/2D studio art** rendered by our Three.js / GeoMap pipeline, or verified CC0/public-domain assets logged in `assets/LICENSES.csv`.

---

## Thumbnail Checklist (use for every video)

- [ ] **2–4 short words, ≤ 20 characters** (hard validator limit: ≤ 5 words; warning > 22 chars)
- [ ] **Concrete story anchor** — zero generic filler (`WAIT, WHAT?!`, `NO WAY`, `NOBODY KNEW`, `IT'S A LIE`)
- [ ] **Curiosity gap without spoilers** — title and thumbnail complement each other without repeating verbatim
- [ ] **Title front-loaded** — strongest hook in the first 40–45 characters
- [ ] **Hero frame ready at 1.0 s** — `heroSceneId` shows peak emotion + key prop at frame 30
- [ ] **Clear safe zones** — nothing vital in top 8% / bottom 20% (`9:16`) or bottom-right duration badge (`16:9`)
- [ ] **Readable in grayscale at ~160 px wide**
- [ ] **No copyrighted logos or unlicensed imagery**

---

## Measure It

In **YouTube Studio → Analytics → Reach**, check **Impressions click-through rate (CTR)** for long-form videos:
- **4–10%** → healthy
- **Under 3%** → swap the thumbnail or tighten the title hook

> For Shorts, focus on **"Viewed vs. swiped away"** in the first 3 seconds (see `docs/HOOK_FORMULA.md`).
