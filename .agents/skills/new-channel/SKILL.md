---
name: new-channel
description: Create a new, fully independent channel folder (channels/<id>/) with its own channel.json, logo, style bible, pronunciation list and host look, then validate it. Use when the owner asks to add, set up or create a channel (e.g. a new language or brand).
---

# new-channel

Works the same in Claude Code, Codex and Antigravity. The input is an optional channel id.

**Asking the owner:** use the interactive multiple-choice prompt your tool has (`AskUserQuestion` in Claude Code, `ask_question` in Antigravity/Codex when available); if there is none, ask one short plain-text question at a time. Always offer sensible options plus a free-text answer.

Create one new, fully independent channel in `channels/<id>/`. Nothing is shared with other channels except the animation engine in `config/` (`rig.json`, `expressions.yaml`, `poses.yaml`, `templates.json`).

1. **Ask the owner** (one round per group):
   - **Id:** lowercase kebab-case matching `^[a-z0-9][a-z0-9-]*$` (e.g. `history-tl`). Use the id the owner passed, if any. It must not already exist under `channels/`.
   - **Identity:** channel name, tagline, audience, language (`en` English or `tl` Tagalog), outro line, always-on hashtags (each starts with `#`). For a `tl` channel, write the tagline, outro line and follow label in correct Tagalog per `docs/TAGALOG_GUIDE.md`, with hyphenated affixes on English verbs (e.g. outro line `I-like, i-share at i-follow para sa iba pang kuwento.`, never a bare `Like, Share and Follow`).
   - **Calls to action** (written to `channel.json` as `cta`): whether long-form videos get a mid-video follow beat (`midrollSubscribe`, default yes, placed at `midrollAtPct`, default `[55, 75]`) and a comment question (`commentPrompt`, default yes), and the words on the comment card in the channel's language (`commentLabel`, e.g. `Comment below`, `I-comment mo sa baba`). Shorts never get the mid-video follow beat.
   - **Source credits** (written to `channel.json` as `sourceCredit`): on by default; ask only for the label word in the channel's language (default `Source`), e.g. `"sourceCredit": { "enabled": true, "label": "Source" }`.
   - **Audience lens** (whose everyday life the stories are told through; written to `channel.json` as `audienceLens`): the audience's home country or region (e.g. `Philippines`), its currency as an ISO code and symbol (e.g. `PHP` / `₱`, `USD` / `$`), and 3–5 everyday things to compare big numbers against, in the channel's language (e.g. `isang kilong bigas`, `pamasahe sa jeep`; `a cup of coffee`, `a month's rent`). Suggest values from the language and audience; the researcher looks up current prices per video, so never write prices here.
   - **Mascot:** name, personality, speaking style, `narration` (`in-character` or `narrator`), catchphrases, things to avoid. Keep `poses` as in the default channel unless the owner asks otherwise.
   - **Voice engine** (ask first, then the voice for that engine). Speed defaults to `1.0`.
     - **Kokoro** — `engine: "kokoro"`. Free, runs offline on this machine. **English only** (e.g. `am_fenrir`, `af_heart`). Recommended for `en`.
     - **Edge TTS** — `engine: "edge-tts"`. Free Microsoft neural voices, including Filipino (e.g. `fil-PH-AngeloNeural`, `fil-PH-BlessicaNeural`). **Needs an internet connection at render time.** Recommended for `tl`.
     - **ElevenLabs** — `engine: "elevenlabs"`. **Paid** service; needs an ElevenLabs account, an internet connection at render time, and `ELEVENLABS_API_KEY` set in `.env` (see `.env.example`). Ask for:
       - the voice id (copy it from the ElevenLabs voice library; it looks like `21m00Tcm4TlvDq8ikWAM`),
       - the model: `modelId` defaults to `eleven_multilingual_v2` (speaks English and Filipino); offer `eleven_turbo_v2_5` for faster, cheaper renders,
       - optional `stability` (0–1, default 0.5) and `similarityBoost` (0–1, default 0.75); leave them out to use the defaults.
       Write e.g. `"voice": { "engine": "elevenlabs", "id": "<voice id>", "speed": 1.0, "modelId": "eleven_multilingual_v2" }`. **Never write the API key into `channel.json`** or any committed file; it belongs only in `.env`. Check that `.env` has an `ELEVENLABS_API_KEY=` line without printing its value, and if it's missing tell the owner to add it before the first render.
   - **Other voices (optional):** extra voices `make-video` should offer for this channel besides the default. Each one has the same shape as `voice` and goes in a `voiceOptions` array in `channel.json` (e.g. a female and a male voice). The default `voice` is always offered first as Recommended.
   - **Logo:** path to a PNG file (square, ideally 512 px or larger). Optional: without it the video has no corner watermark.
   - **Host look:** costume (one of the `CharacterSpec` costumes: `none`, `casual`, `tunic`, `toga`, `suit`, `labcoat`, `armor`, `helmet`, `crown`, `explorer_hat`) and skin, hair and outfit colors as `#RRGGBB` (never pure `#000000` or `#FFFFFF`). Label defaults to the mascot name.
   - **Outro style** (the closing scene's look), written to `channel.json` as `"outro": { "style": "<style>", "followLabel": "<word>" }`:
     - `"pill"` (default) — big pulsing "+ FOLLOW" button with the channel name under it.
     - `"logo"` — the channel's `logo.png` pops in on a card, then the name, tagline and a smaller follow button. Needs a logo; without one it falls back to `"pill"`.
     - `"host"` — the channel's host (its `host.json` look) celebrates next to a speech bubble with the outro line, plus the follow button.
     - `followLabel`: the follow button's word in the channel's language (default `"Follow"`; e.g. `"I-follow"` for Tagalog). It is also used on the small follow badge of looping videos.
   - **Default:** should this become the default channel?
2. **Write the folder:**
   - Copy `style_bible.yaml` and `pronunciation.yaml` from the current default channel (`channels/index.json` → `channels/<default>/`) as a starting point. Ask whether to change the host palette (`character.palette`) to match the new brand.
   - Write `channels/<id>/channel.json` with the same shape as the default channel's `channel.json` (copy its `limits` and `style` unless the owner changes them), with the owner's `cta` (`"cta": { "midrollSubscribe": true, "midrollAtPct": [55, 75], "commentPrompt": true, "commentLabel": "…" }`) and `audienceLens`: `"audienceLens": { "region": "…", "currency": { "code": "PHP", "symbol": "₱" }, "everydayComparisons": ["…"] }`. The copied `style_bible.yaml` already carries the long-form pacing (`pacing.long_form_from_s`, `pacing.rehook_every_s`).
   - Write `channels/<id>/host.json`: `{ "label": "<mascot name>", "costume": "<costume>", "palette": { "skin": "#…", "hair": "#…", "outfit": "#…" } }`.
   - Copy the logo to `channels/<id>/logo.png`. If it is an imported asset (not the owner's own artwork), log it with `npm run add-asset` so `assets/LICENSES.csv` has its license.
   - If it should be the default, set `channels/index.json` to `{ "default": "<id>" }`.
3. **Check it:** run `npm run validate-channel -- <id>`, then `npm run validate-channel` (all channels and the default). Fix any error it prints and run it again until it says `OK <id>`.
4. Tell the owner in one line: the id, the name, the language and voice, and whether it is the default. New videos pick it with `make-video "<topic>" --channel <id>` (`/make-video` in Claude Code and Antigravity) or from the channel question.
