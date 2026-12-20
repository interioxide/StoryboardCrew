# Thumbnail & Title Guide

A thumbnail + title pair has **under 1 second** to earn a click, usually at tiny phone size (~160 px wide). Use this guide for every Short cover (`9:16`) and every long-form thumbnail (`16:9`).

---

## The 6 Golden Rules

1. **2–5 ultra-punchy words (≤ 35–42 chars target; giant 1–2 lines)** — hard validator limit is **≤ 10 words** and warning > **60 chars**, but the highest-CTR mobile covers read like a billboard punchline, never a prose sentence (e.g. `333 NA TAON, WALANG ESPANYOL?!`, `BINAWAL NG PRAYLE?!`, `CLEOPATRA CLOSER TO iPHONE`). You can include a single `\n` break (`"333 NA TAON SA ESPANYA\nWALANG ESPANYOL?!"`) to pair a crisp two-tier setup line above a giant hero punchline over the dark top backdrop. Every word must earn its pixels.
2. **Zero filler, throat-clearing, or vague pronouns.** Ban both generic clichés (`"WAIT, WHAT?!"`, `"NO WAY"`, `"IT'S A LIE"`, `"NOBODY KNEW"`, `"THE REAL REASON"`, `"GRABE"`) AND throat-clearing lead-ins (`"Did you know…"`, `"Here's why…"`, `"The story of…"`, `"Alam mo ba…"`, `"Ito ang dahilan…"`, `"Hindi mo aakalain…"`). Replace vague pronouns (`"They"`, `"Sila"`, `"This"`, `"Ito"`) with the concrete actor, object, place, or number from the story so a viewer immediately knows what the video is about.
3. **Open a curiosity gap — don't spoil the payoff.** Neither the title nor the thumbnail should give away the full twist; together they create tension that only watching resolves.
4. **Front-load the title (first 40–45 characters).** Mobile feeds truncate long titles with `...` — put the strongest hook, conflict, or number at the very start.
5. **One clear focal moment at Frame 30 (1.0 s).** `remotion/Thumbnail.tsx` snapshots `heroSceneId` at **frame 30 (1.0 s)** in `staticMode` and tightens `WIDE` shots to `MS`. Pick a scene whose key emotion and hero prop are **already visible at 1.0 s** (not hidden behind a late `revealAtPct` or late `atWord` reaction).
6. **High contrast & clean safe zones.** Warm off-white (`#F7F4EC`) + yellow/gold (`#FFE14D`) punch word with thick dark outline (`#1D1D1F`) over a calm upper third. Check in grayscale at phone size (~160 px wide).

---

## Title + Thumbnail Synergy (No Spoilers)

The **title** frames the stakes or mystery (without giving away the twist). The **thumbnail** delivers the visual/emotional double-take using a **concrete story anchor** — never repeating the title verbatim.

### English Examples
| Topic | Thumbnail Hook Text (5–10 words, ≤ 60 chars) | Title (Curiosity Gap, Front-Loaded) |
|---|---|---|
| Christmas Truce 1914 | **100,000 Enemies Dropped Their Guns for Christmas** | Why Soldiers Stopped Fighting on Christmas Eve 1914 |
| Black Friday | **Black Friday Was Never Named After Holiday Shopping** | The Dark Origin Behind "Black Friday" |
| Voyager 1 | **One Message to This Probe Takes 24 Hours** | Why Talking to Voyager 1 Now Takes a Full Day |
| Macy's Balloons | **Why Macy's Used to Let Giant Balloons Fly Away** | The Wild Reason Macy's Stopped Releasing Parade Balloons |
| Four-Color Map | **It Took 124 Years to Prove You Need 4 Colors** | The Simple Map Puzzle That Stumped Math for a Century |
| Cleopatra | **Cleopatra Lived Closer to iPhones Than the Pyramids** | Why Cleopatra's Timeline Breaks Your Brain |

### Tagalog / Taglish Examples *(2–5 ultra-punchy words, ≤ 35–42 chars target)*
| Topic | Thumbnail Hook Text (2–5 words, giant billboard) | Title (Curiosity Gap, Front-Loaded) |
|---|---|---|
| Spanish Language in PH | **333 na Taon, Walang Espanyol?!** | Bakit Hindi Nag-Espanyol ang Pilipinas sa 333 na Taon? |
| Spanish Language in PH | **Binawal ng Prayle?!** | Ang Utos ng Hari na Sinuway Laban sa Wikang Kastila |
| Christmas Truce 1914 | **Nag-Soccer sa Gitna ng Gyera** | Paano Pinatigil ng Pasko ang Digmaan Noong 1914? |
| Historical Myth | **Hindi Galing sa Sale?!** | Ang Madilim na Pinagmulan ng "Black Friday" |
| Big Number | **124 Taon Para sa 1 Puzzle?!** | Bakit 124 Taon Bago Nasagot ang Simpleng Tanong na Ito? |

> **Tagalog tip:** Skip long prose sentences (`"Sinuway ng mga Prayle ang Utos ng Hari"` shrinks on phones). Use a 2–5 word billboard contrast, number, or shock question (`"333 na Taon, Walang Espanyol?!"`) so `Thumbnail.tsx` can render bold two-tier gold/white typography over the deep dark top scrim that's effortless to read at 160 px.

---

## Story-Specific Thumbnail Hook Formulas (5–10 Words)

Pull the **exact strange act, turning point, human defiance, or surprising number** straight from `script.md` — never generic filler:

| Formula | Good (Story-Anchored, 5–10 Words) | Bad (Generic Filler — Avoid) |
|---|---|---|
| **The Strange Act** | `He Drilled 82 Holes Through a Wooden Cart` · `Binaril Niya ng Ginto ang Pader ng Minahan` | `WAIT, WHAT?!` · `NO WAY!` |
| **Visual paradox** | `100,000 Enemies Dropped Their Guns for Christmas` · `Naglaro ng Soccer ang Magkaaway sa Gyera` | `YOU WON'T BELIEVE THIS` |
| **Impossible number** | `It Took 124 Years to Solve a 4-Color Map` · `124 Taon Bago Nasagot ang Simpleng Puzzle` | `SO MANY!` · `CRAZY NUMBER` |
| **Specific myth-bust** | `Black Friday Was Never Named After Holiday Shopping` · `Hindi Totoong Galing sa Sale ang Black Friday` | `IT'S A LIE` · `FAKE NEWS` |
| **Shocking contrast** | `Cleopatra Lived Closer to iPhones Than the Pyramids` · `Mas Malapit si Cleopatra sa iPhone Kaysa Pyramids` | `MIND BLOWN` · `UNBELIEVABLE` |
| **Defiance / stakes** | `They Disobeyed Their Generals to Play Soccer in War` · `Sinuway ng mga Sundalo ang Heneral Noong Pasko` | `NOBODY KNEW` · `THE REAL REASON` |
| **Focused story question** | `Why Did Macy's Let Giant Balloons Fly Away?` · `Bakit Pinapalaya Dati ng Macy's ang Higanteng Lobo?` | `DID YOU KNOW?` · `GUESS WHY?` |

---

## Layouts & Safe Zones

### `9:16` Vertical Shorts Cover (`1080 × 1920`, `Thumbnail` composition)
```
┌─────────────────────────┐
│   (top 8% clear)        │
│    BIG TEXT (5–10 w)    │  ← upper third (y ≈ 175–505), 2–3 lines, ≤ 60 chars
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
│       BIG TEXT (5–10 words, ≤ 60 ch)      │  ← top band (y ≈ 42–262), 2–3 lines
│                                           │
│    [REACTING CHARACTER]     [HERO PROP]   │  ← center-left / center-right
│                                           │
│                                  [12:34]  │  ← keep bottom-right clear
└───────────────────────────────────────────┘    for YouTube's duration badge
```

---

## Rendering & Typography (Automatic in `remotion/Thumbnail.tsx`)

- **Typography:** Rendered automatically using **Oswald Bold** (`THUMBNAIL_FONT` in `remotion/theme.ts`, weight `700`), uppercase, auto-split into 1–3 balanced lines (supports an optional `\n` break for deliberate kicker/punchline splits) with a two-tier size hierarchy over a deepened upper backdrop scrim.
- **Colors:** Warm off-white (`#F7F4EC`) with 3D extruded ink shadow + thick stroke (`#1D1D1F`); up to 2 punch words/numbers highlight together in high-pop warm gold (`#FFE84D`).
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

- [ ] **5–10 punchy story words, ≤ 60 characters** (hard validator limit: ≤ 10 words; warning > 60 chars)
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
