# Tagalog writing guide

For every channel whose `channel.json` has `"language": "tl"`. It applies to narration (`script.md`), on-screen text (`script.json` `onScreenText`), and upload text (`metadata`: title, description, thumbnail text, hashtags). The goal is natural, correct spoken Tagalog/Taglish of the kind a Filipino creator would say on camera, not English translated word for word.

## 1. Markers: ang / ng / sa
- **ang** (`si` for names) marks the topic, i.e. what the sentence is about. **ng** (`ni` for names) marks the actor or object of a non-focused verb, and the owner. **sa** (`kay` for names) marks place, direction, or the receiver.
- The verb's focus must match the `ang` phrase:
  - object focus: *Itinatag **ni** Bonifacio **ang** Katipunan.*
  - actor focus: *Nagtatag **si** Bonifacio **ng** Katipunan.*
  - wrong: *Itinatag **si** Bonifacio **ang** Katipunan.*
- Plural is `mga`: *ang **mga** Espanyol*. Don't use it after a number or with `ilan`: *tatlong barko* (not *tatlong mga barko*).

## 2. ng vs nang
- **ng** is a marker: possession or object, as in *kasaysayan **ng** Tondo* and *bumili **ng** barko*.
- **nang** has four uses:
  - "when": ***Nang** dumating ang mga Espanyol…*
  - "so that": *…**nang** maintindihan mo*
  - manner, before an adverb: *tumakbo **nang** mabilis*, *matagal **nang** patay*
  - between a repeated verb: *lakad **nang** lakad*
- `na` + `ng` used as "already" is also spelled **nang**: *may sarili **nang** pamahalaan*.

## 3. rin/din, raw/daw, rito/dito, roon/doon, rine/dine
- Use the **r** form after a vowel or after **w / y**: *Tondo **rin***, *ikaw **raw***, *bahay **rito***.
- Use the **d** form after any other consonant: *Bonifacio at Rizal* → *Rizal **din***, *Maynila* → *sa Maynila **rin***.

## 4. Particles (enclitics) go right after the first word or phrase
- Put *na, pa, nga, ba, din/rin, daw/raw, lang, naman, pala* after the first full word or phrase, never at the start:
  - right: *Totoo **ba** ito?* and *Hindi **lang** dito nagsimula.*
  - wrong: *Ba totoo ito?*
- Short pronouns come before the particles: *Hindi **ko pa** alam.* and *Alam **mo ba**?*

## 5. Natural word order (don't calque English)
- In spoken narration, put the predicate first: ***Itinatag** ni Bonifacio ang Katipunan noong 1892.*
- Use the `ay` inversion (*Ang Tondo **ay**…*) sparingly. It sounds formal or written, which is fine for a solemn line and stiff everywhere else.
- To emphasise *who* or *where*, put that phrase in front with `ang`:
  - not *Sa Leyte at Samar unang ipinangalan ng Espanya ang Pilipinas* (this mirrors English)
  - but ***Ang Leyte at Samar** ang unang pinangalanang "Felipinas" ng mga Espanyol noong 1543.*
- Keep one idea per sentence. Avoid long chains of `sa … sa … sa …`: two `sa` phrases in a row usually means the sentence should be split.

## 6. Prepositions that change meaning
- *sa Tsina* means **in / to China**.
  - Trade **with** China is *pakikipagkalakalan **sa mga Tsino*** or *kalakalan **kasama ang** Tsina*.
  - Trade **on** the river is *sa **Ilog** Pasig* or *sa **may** Ilog Pasig*.
- *mula* is "from (a starting point)": *mula **pa noong** taong 900*, *mula Maynila hanggang Cebu*.

## 7. Linkers (-ng / na)
- After a vowel, add **-ng**: *malaya**ng** lungsod*. After **n**, add **-g**: *baya**ng** malaya*.
- After any other consonant, use the separate word **na**: *lungsod **na** malaya*.
- **Numbers + Tagalog nouns:** Always put **na** after a figure/digit before a Tagalog noun it counts: *182 **na** bansa*, *25 **na** pulis*. In narration, 1 to 10 are words that carry their own linker: *tatlong pulis*, *apat **na** pulis* (§10). Never drop the linker (*182 bansa* sounds stiff in spoken Tagalog). English unit words (*84 points*, *100 km*) stay as-is. Counted time above 10 is in English (*42 days*, not *42 na araw*; see §10).
- Never use both: *malayang **na** lungsod* is wrong.

## 8. may vs mayroon
- **may** goes directly before a noun, verb or adjective: ***May** pamahalaan ang Butuan.*
- **mayroon** stands alone, or comes before a particle or pronoun: ***Mayroon** na silang pamahalaan.* and *Mayroon ba?*

## 9. Verb aspect
- History is told in the **completed** aspect: *nagtatag, itinatag, dumating, sinakop, pinangalanan*.
- Don't mix it with the contemplated aspect (*magtatatag*) unless the event is still in the future.
- Present facts use the incomplete aspect or a verbless sentence: *Hawak nito…*, *Ito ang pinakamatandang kasulatan…*

## 10. Taglish rules
- An English verb takes Tagalog affixes with a **hyphen** when it is a prefix: ***i-**follow*, ***i-**share*, ***i-**like*, ***nag-**viral*, ***mag-**comment*, ***na-**shock*.
- When the affix is an infix or suffix, there is no hyphen and the word is spelled as it is said: *pinost*, *ni-like*, *sinearch*.
- Keep English for terms people actually say in English (*corruption*, *Senate hearing*, *viral*, *fact-check*, *points*). Don't mix entire English clauses into a Tagalog sentence, and prefer natural actor-verb-object phrasing (*Paano nalinis **ng** Singapore **ang** corruption?*) over awkward adjective-stacked translations (*Paano nalinis ang korap na Singapore?*).
- **Dates & months in English (cardinal day numbers):** Always write and pronounce calendar dates and month names in **English** (*July 30, 1907*, *September 2026*, *January* through *December*) in both narration and on-screen text—never Tagalog/Spanish month names (*Enero, Pebrero, Marso, Abril, Mayo, Hunyo, Hulyo, Agosto, Setyembre, Oktubre, Nobyembre, Disyembre*). Pronounce calendar day numbers as English **cardinals**, not ordinals (*December 1* → *"December one"*, *January 1, 1845* → *"January one, eighteen forty five"*, *December 31* → *"December thirty one"*, never *"first"* or *"thirty first"*). This matches natural spoken Filipino Taglish and keeps TTS pronunciation consistent with English years/numbers.
- **1 to 10 in Tagalog words:** In narration, write every count from 1 to 10 as a Tagalog word, never a figure or an English word, so the voice and the captions both say it in Tagalog. This includes counted time.

  | | Alone | Before a noun | | Alone | Before a noun |
  |---|---|---|---|---|---|
  | 1 | *isa* | *isang bahay* | 6 | *anim* | *anim na bahay* |
  | 2 | *dalawa* | *dalawang bahay* | 7 | *pito* | *pitong bahay* |
  | 3 | *tatlo* | *tatlong taon* | 8 | *walo* | *walong araw* |
  | 4 | *apat* | *apat na araw* | 9 | *siyam* | *siyam na beses* |
  | 5 | *lima* | *limang minuto* | 10 | *sampu* | *sampung pulis* |

  These stay figures: dates (*March 5*), money (*₱5*, *$5 million*), percentages (*5%*), decimals (*1.5*), big scales (*5 million*), measurements (*5 km*), clock times (*10 PM*), ages (*5 anyos*) and names (*Apollo 8*). On-screen labels, title cards and titles may use figures.
- **Counted time above 10 in English:** Write and say more than 10 seconds, minutes, hours, days, weeks, months or years in **English**: *42 days*, *12 months*, *29 years*, never *42 na araw* or *12 na buwan*. From 1 to 10 it is Tagalog: *tatlong taon*, not *3 years*. Uncounted everyday phrases stay in Tagalog: *isang araw* (one day, once), *araw-araw*, *makalipas ang ilang taon*. *taong 900* is a year, not a count, and stays too.
- **Ages with *anyos*:** Write the age as a figure plus **anyos**: *14 anyos*, *wala pang 20 anyos*, not *14 taong gulang* or *katorse anyos*. The caption keeps the figure and the voice says it in Filipino on its own: *"katorse anyos"*, *"bente anyos"*.
- Calls to action are Tagalog-affixed: ***I-like, i-share at i-follow** para sa iba pang kuwento.* Never use a bare *Like, Share and Follow*.

## 11. Spelling (KWF *Ortograpiyang Pambansa*)
- Follow the Komisyon sa Wikang Filipino spelling: *kuwento*, *siyudad*, *Tsina*, *Espanyol*, *kasaysayan*, *pamahalaan*.
- Proper names keep their own spelling: *Andrés Bonifacio*, *Lakandula*, *Butuan*.
- Contractions are fine in a casual voice and need an apostrophe: *'di ba*, *'yan*, *'yung*.
- Numbers follow `.claude/agents/scriptwriter.md`: figures, and *taong 900* for short years.

## 12. On-screen text, titles and hashtags
- The same grammar applies.
- Pick one casing per video (title case or sentence case) and keep it.
- Make sure the marker is right in short labels too: *Kasaysayan **ng** Tondo* (not *Kasaysayan Tondo*).
- Hashtags are one word with no spaces (*#Kasaysayan*, *#AlamMoBa*).

## 13. Abbreviations, acronyms & complete explanations
- **Leave acronyms and official names out first:** say what the agency or law does in everyday words (*ang mga imbestigador ng korapsyon*, not *CPIB*). If the story really needs the name, give its full meaning the first time (*Corrupt Practices Investigation Bureau, o CPIB*), at most one per Short.
- **No incomplete statements:** When introducing a person, state their role (*umupo bilang Prime Minister si Lee Kuan Yew*); when mentioning a symbol or case, state the *why* (*puting damit bilang simbolo ng malinis na gobyerno*; *inaresto dahil sa pagtanggap ng mamahaling pabor*).

## 14. Human-Like Spoken Taglish (Zero Robotic or Textbook Tone)
- Write the way a warm, relatable Filipino storyteller explains something to a friend over coffee—**never** like a stiff school textbook, a news broadcast, or a clipped PowerPoint slide.
- **No telegraphic / bullet-point fragments:** Keep natural spoken verbs, connectors, and particles (`eh`, `kasi`, `naman`, `talaga`, `'di ba`, `sa totoo lang`, `pero teka`, `isipin mo na lang`).
  - *Robotic:* `May ₱1 milyon ka bukas: bayad utang, puno ang cart, walang kaba sa bills.`
  - *Human:* `Isipin mo, paggising mo bukas, may isang milyong piso ka na. Bayad na lahat ng utang mo, puno ang grocery cart, at sa wakas, hindi ka na kakabahan sa bayarin.`
- **Prefer everyday Filipino words over stiff/archaic translations:**
  - *Stiff / archaic:* `nag-imprenta`, `kartilya`, `imprastraktura`, `walang sandigan`, `target ang 2% hanggang 4%`
  - *Natural human Taglish:* `nag-print`, `kariton`, `kalsada at pabrika`, `walang totoong kapalit`, `pinapanatili nilang nasa 2% hanggang 4% lang`
- **Vary sentence rhythm:** Follow a flowing explanation with a short, natural line (*"Pero doon nagkakaproblema."*). Use a reaction like *"Pero teka…"* at most once in a Short, and only when the next sentence delivers the turn.
- **Avoid awkward phrases, forced Taglish verbs & stiff formal words:** Pick the plainest word a Filipino actually says out loud — never invent forced Taglish verbs or fall back on stiff literary/news-book Tagalog:

  | Awkward / Stiff | Natural everyday Tagalog / Taglish |
  |---|---|
  | `nag-e-Espanyol` | `nagsasalita ng Espanyol` / `marunong mag-Spanish` |
  | `naungusan` | `mas dumami ang` / `nalampasan ng` |
  | `pagsapit ng` | `pagdating ng` / `noong` |
  | `ipinagkait` | `hindi itinuro` / `hindi ibinigay` |
  | `balarila` | `paraan ng pagsasalita` |
  | `kawani` | `empleyado` |
  | `peligro` | `delikado` / `problema` |
  | `bentahe` | `maganda` / `kalamangan` |
  | `espesyal na kapulungan` | `espesyal na grupo` |
  | `ari-arian ng estado` | `pag-aari ng gobyerno` |
  | `babalang video` | `video na babala` |
  | `Pilipinong ayos` | `paraan ng pagsasalita ng Pilipino` |
  | `konsumo` | `gastos` |
  | `retrenchment` | `tanggalan` |
  | `panuntunan` | `batas` / `patakaran` |
  | `tatlong dekada` | `30 years` |
- **Numeric TTS Pronunciation (Automatic in `src/render/numbers.ts`):** Write numeric monetary figures (`₱755`, `$5 million`, `PHP 1,000`), calendar dates (`November 2008`, `June 12, 1898`, `1942–1945`), numeric percentages (`2%`, `2–4%`, `79.6%`), and Republic Act numbers (`Republic Act 7653`, `Republic Act 11211`) in clean numeric form in `script.md` and captions. The TTS pre-processor automatically pronounces monetary figures, dates, and percentages in natural English (using cardinal day numbers for Tagalog channels: *December 1* → *"December one"*, *January 1, 1845* → *"January one, eighteen forty five"*, *December 31* → *"December thirty one"*), says ages in Filipino (*14 anyos* → *"katorse anyos"*, *edad na 14* → *"edad na katorse"*), says counted time in English (*42 days* → *"forty two days"*), and pronounces Republic Act numbers digit-by-digit (*Republic Act 123* → *"Republic Act one two three"*). On an ElevenLabs voice the model can still localize an English date in a Tagalog line (*March 2025* → *"Marso dalawang libo't dalawampu't lima"*), so every month date (*March 2025*, *March 5, 2025*, *5 March 2025*, *January 20*) is voiced as its own English request and joined back into the line; bare years (*noong 1944*) stay in the line. `npm run qa` warns **Dates Spoken in English** when Whisper still hears a Tagalog month or year in a dated scene.

## Automatic checks
`npm run validate` prints `warn tagalog:` lines for Tagalog channels. These cover the rules a program can decide: §3 (rin/din, raw/daw, rito/dito, roon/doon), §7 (missing `na` linker between a digit and a Tagalog noun, e.g. `182 bansa` → `182 na bansa`), 1 to 10 written as figures in narration (`3 na pulis` → `tatlong pulis`, `3 years` → `tatlong taon`, §10), counted time above 10 in Tagalog (`42 na araw` → `42 days`, §10), ages written with `taong gulang` (`14 taong gulang` → `14 anyos`, §10), un-hyphenated prefixes on English words (§10), and a bare English call to action (§10). The warnings never fail validation, so older videos still validate. The agents fix every warning in their own text before hand-off. Everything else is covered by the self-check.

## Self-check before you hand off (every Tagalog line)
1. Does each verb's focus match its `ang` / `ng` phrases?
2. Is every `ng` / `nang` correct?
3. Is every `rin/din`, `raw/daw` and `rito/dito` correct for the sound before it?
4. Is each particle after the first word or phrase?
5. Does every number before a Tagalog noun have its `-ng` / `na` linker (*182 na bansa*, *tatlong pulis*)?
6. Read it aloud. Would a Filipino say it this way (*Paano nalinis ng Singapore ang corruption?*), or does it sound like stiff translated English?
7. Do English verbs have hyphenated Tagalog affixes?
8. Does any `sa` phrase change the meaning (*sa Tsina* vs *sa mga Tsino*)?
9. Are all calendar dates and month names written in English (*July 30, 1907*, *September 2026*, not *Hulyo* / *Setyembre*)?
10. Is every count from 1 to 10 a Tagalog word (*tatlong pulis*, *limang minuto*), is counted time above 10 in English (*42 days*, *12 months*), and is every age a figure plus *anyos* (*14 anyos*)?
11. Are there any awkward phrases, forced Taglish verbs (`nag-e-Espanyol`), literal English translations, or stiff formal/literary words (`naungusan`, `pagsapit ng`, `ipinagkait`, `balarila`, `kawani`, `peligro`, `bentahe`) that should be replaced with simpler everyday words?
