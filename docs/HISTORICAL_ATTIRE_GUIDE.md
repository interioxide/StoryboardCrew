# Historical Attire Guide (Global 6-Slot Reference)

Research-backed 6-slot garment reference (`headwear`, `upperClothing`, `lowerClothing`, `outerwear`, `footwear`, `accessories`) for `art-director`, `visual-auditor`, `scene-reviewer`, and `src/script/attireRules.ts`. **Never guess historical garments** — map each period's documented clothing to `CharacterAppearanceSchema` slots and verify any specific historical figure against primary/museum sources in `research.md`.

---

## Universal Era Chronology Locks (All Cultures Worldwide)
- **All pre-1900 eras (`ancient`, `medieval`, `renaissance`, `early-modern`):** NEVER use modern/sci-fi `headwear` (`cap`, `visor-helmet`, `cyber-visor`), `upperClothing` (`hoodie`, `blazer`, `spacesuit`, `exo-suit`), `lowerClothing` (`shorts`, `leggings`, `exo-greaves`), `footwear` (`sneakers`, `combat-boots`), `eyewear` (`sunglasses`, `cyber-visor`), or modern `weaponOrProp` (`smartphone`, `laptop`, `tablet`, `laser-tool`, `hologram-pad`).
- **`ancient` (before ~500 CE):** NEVER use post-ancient headwear (`top-hat`, `tricorne`, `morion`, `gat`, `kabuto`, `jingasa`, `beret`, `mitre`), post-ancient upper garments (`doublet`, `uniform-jacket`, `samurai-do`, `filipiniana`, `baro`), or 18th–19th c. `epaulettes`.
- **`medieval` (~500–1450 CE):** NEVER use post-medieval `top-hat`, `tricorne`, `morion` (16th-c. Spanish), or `epaulettes` (18th–19th c.).

---

## Global 6-Slot Attire Matrix (9 Cultural Regions)

### 1. Ancient Mediterranean (Egypt, Greece, Rome)
- **Ancient Egypt (c. 3100–30 BCE):** lightweight pleated linen; men wore wrap kilt (*shenti*), women wore sheath dress (*kalasiris*); pharaohs/nobles wore *nemes*/*khat* headcloths or wigs; barefoot or papyrus/leather sandals.
  - Slots: `headwear`: `none`/`crown`/`headscarf`, `upperClothing`: `tunic`/`dress`, `lowerClothing`: `sarong`/`robe-skirt`, `outerwear`: `sash`/`shoulder-mantle`/`none`, `footwear`: `barefoot`/`sandals`, `accessories`: `necklace`/`wristband`.
- **Ancient Greece (c. 800–31 BCE):** draped unstitched linen/wool *chiton*/*peplos* fastened with *fibulae* pins and *zone* belt, heavy *himation* cloak; bareheaded, *petasos* sun hat, or bronze helmet; barefoot indoors, leather sandals or boots outdoors.
  - Slots: `headwear`: `none`/`helmet`/`laurel-wreath`, `upperClothing`: `tunic`/`toga`/`dress`, `lowerClothing`: `robe-skirt`, `outerwear`: `cape`/`shoulder-mantle`/`none`, `footwear`: `sandals`/`barefoot`/`boots`, `accessories`: `brooch`.
- **Ancient Rome (c. 753 BCE–476 CE):** daily *tunica* for all classes; formal woolen *toga* for male citizens, *stola* + *palla* for married women; bareheaded in public or *laurel-wreath`/legionary `helmet`; *caligae* military boots, *soleae* sandals, patrician *calcei* shoes.
  - Slots: `headwear`: `none`/`helmet`/`laurel-wreath`, `upperClothing`: `toga`/`tunic`/`cuirass`, `lowerClothing`: `robe-skirt`/`armor-tassets`, `outerwear`: `cape`/`shoulder-mantle`/`none`, `footwear`: `sandals`/`boots`/`shoes`/`greaves`, `accessories`: `brooch`/`medallion`.
- **Never use:** East Asian (`gat`, `kabuto`, `kimono`, `hanfu`, `hakama`, `waraji`), Southeast Asian (`salakot`, `putong`, `bahag`), or later European (`morion`, `tricorne`, `top-hat`, `beret`, `doublet`, `epaulettes`).

### 2. Viking, Medieval & Renaissance Europe
- **Viking Age (c. 700–1100 CE):** long-sleeved flared wool/linen tunics + belt, women's apron-dress with oval brooches; loose or wrapped trousers; wool/fur caps, hoods, headscarves, or spectacle helmets; leather turnshoes.
  - Slots: `headwear`: `none`/`hood`/`helmet`/`headscarf`, `upperClothing`: `tunic`/`cuirass`, `lowerClothing`: `trousers`/`skirt`, `outerwear`: `cape`/`shoulder-mantle`/`none`, `footwear`: `boots`/`shoes`, `accessories`: `brooch`/`belt-pouch`.
- **Medieval Europe (c. 500–1450 CE):** tunics, *bliauds*, quilted *pourpoints*/early doublets; cloth *hose* trousers; *liripipe* hoods, wimples/veils, crowns, bishop `mitre`, or period `helmet`; leather turnshoes / pointed *poulaines*.
  - Slots: `headwear`: `hood`/`crown`/`mitre`/`helmet`/`headscarf`/`none`, `upperClothing`: `tunic`/`robe`/`cuirass`/`dress`, `lowerClothing`: `trousers`/`robe-skirt`/`armor-tassets`, `outerwear`: `cape`/`shoulder-mantle`/`pauldron`/`none`, `footwear`: `shoes`/`boots`/`greaves`, `accessories`: `brooch`/`belt-pouch`/`rosary`.
- **Renaissance Europe (c. 1400–1600s):** padded `doublet` with tight sleeves and `ruff` collar, `cuirass` plate armor; padded trunk hose / `breeches`; `beret`, `feathered-hat`, `wide-brim`, `hood`, or Spanish `morion` helmet; flat leather `shoes`/`boots`.
  - Slots: `headwear`: `beret`/`feathered-hat`/`wide-brim`/`morion`/`hood`/`crown`, `upperClothing`: `doublet`/`cuirass`/`dress`/`robe`, `lowerClothing`: `breeches`/`skirt`/`armor-tassets`, `outerwear`: `cape`/`shoulder-mantle`/`pauldron`/`none`, `footwear`: `shoes`/`boots`, `accessories`: `brooch`/`medallion`/`gloves`.
- **Never use:** East Asian (`gat`, `kabuto`, `jingasa`, `kimono`, `hanfu`, `hakama`, `waraji`) or Southeast Asian (`salakot`, `putong`, `bahag`, `baro`, `filipiniana`) on European characters.

### 3. Middle East, North Africa & Islamic Empires (Caliphates, Ottoman, Persia)
- **Ottoman Empire & Islamic World:** long silk/brocade *kaftan* / *entari* robes + *yelek* vest; baggy *şalvar* trousers; *sarık* / *ʿimāma* `turban` wound around felt *kulah* (status/office marker — bareheadedness was rare in public), women's `headscarf`/`hijab`; *yemeni* leather `shoes` and *çizme* riding `boots`.
  - Slots: `headwear`: `turban`/`helmet`/`headscarf`/`hijab`/`crown`, `upperClothing`: `robe`/`tunic`/`coat`/`cuirass`, `lowerClothing`: `trousers`/`robe-skirt`, `outerwear`: `sash`/`cape`/`none`, `footwear`: `shoes`/`boots`/`sandals`, `accessories`: `belt-pouch`/`medallion`/`brooch`.
- **Never use:** Western `top-hat`, `tricorne`, `morion`, `beret`, `mitre`, `doublet`, `epaulettes` (pre-1800), `toga`, or East Asian `gat`/`kabuto`/`kimono`/`hakama`.

### 4. South Asia (Ancient India & Mughal Empire)
- **Mughal & Historical India:** side-fastening flared *jama* frock coat + *chogha* outer coat (or *peshwaz* gown for women); drawstring *paijama* trousers or draped *dhoti*/`sarong`; wound *pagri* `turban` (often jeweled *sarpech* for rulers); wide ornate waist *patka* `sash`; curled-toe *jhuti*/*mojari* `shoes`, `sandals`, `barefoot`, or cavalry `boots`.
  - Slots: `headwear`: `turban`/`crown`/`helmet`/`headscarf`/`none`, `upperClothing`: `robe`/`tunic`/`coat`/`cuirass`, `lowerClothing`: `trousers`/`sarong`/`robe-skirt`, `outerwear`: `sash`/`shoulder-mantle`/`none`, `footwear`: `shoes`/`sandals`/`boots`/`barefoot`, `accessories`: `necklace`/`medallion`/`wristband`.
- **Never use:** Western `top-hat`, `tricorne`, `morion`, `beret`, `mitre`, `doublet`, `epaulettes` (pre-colonial), `toga`, or East Asian `gat`/`kabuto`/`kimono`/`hakama`.

### 5. East Asia (Joseon Korea, Imperial China, Feudal Japan, Mongol Empire)
- **Joseon Korea (1392–1897):** cylindrical horsehair `gat` with visible chin string (*gatkkeun*) for *yangban*/officials, `helmet` (*tugu*) for admirals/soldiers, `headband` (*manggeon*); *hanbok*/*dallyeong*/*dopo* `robe`/`hanfu`/`tunic` or brigandine armor; `robe-skirt`/`trousers` (*baji*)/`armor-tassets`; `sash`/`pauldron`/`none` (never European flowing `cape`); `shoes`/`boots`; rank `badge` (*hyungbae*) — never Western hats, `doublet`, or `epaulettes`.
- **Imperial China (Han–Qing):** `chinese-general-helmet`, `crown`, `conical-hat`, `headband`, or `none`; `hanfu`, `chinese-general-armor`, `robe`, `tunic`; `robe-skirt`, `trousers`, `armor-tassets`; `boots`/`shoes`/`sandals` — never Western hats, `epaulettes`, `toga`, `bahag`, or Japanese `samurai-do`/`hakama`.
- **Feudal Japan (Sengoku/Edo):** `kabuto`, `jingasa`, `conical-hat`, `headband`, or `none`; `samurai-do`, `kimono`, `tunic`; `hakama`, `armor-tassets`, `trousers`; `waraji` straw sandals or `sandals`/`boots` — never Western hats (`top-hat`/`beret`/`mitre`/`tricorne`), `epaulettes`, `toga`, or `bahag`.
- **Mongol Empire (13th–14th c.):** side-fastening calf-length *deel* `robe`/`coat` (silk/brocade or fur-lined) + loose riding `trousers`; *toortsog* conical/fur-brimmed hat, `helmet`, or noblewomen's tall *boghtag*; high upturned-toe *gutal* leather `boots` — never Western `top-hat`/`tricorne`/`morion`/`beret`/`mitre`, `epaulettes`, `toga`, `bahag`, or `samurai-do`.

### 6. Southeast Asia (Philippines, Khmer/Angkor, Majapahit/Java, Ayutthaya/Siam, Đại Việt)
- **Pre/Early-Colonial Philippines (1500s–1600s):** `putong`/`headband`/`salakot`; `tunic`/`baro`; woven `bahag` loincloth or loose `trousers`/`sarong`; `barefoot`/`sandals` (Spanish colonial troops: `morion` + `cuirass`/`doublet` + `breeches` + `boots`).
- **Khmer (Angkor), Majapahit (Java), Ayutthaya (Siam):** wrapped lower *sampot* / *kain* `sarong` / *chong kraben*; bare chest or brocaded `tunic`/`robe` + shoulder `sash` (*sabai*/*selendang*); tiered gold `crown` (*muk*/*chada*), folded `turban`/`headband` (*blangkon*/*iket*), or `none`; predominantly `barefoot`, royal `sandals` (*paduka*).
- **Đại Việt (Trần / Lê Dynasties):** cross-collared *áo giao lĩnh* `robe`/`hanfu`/`tunic`, `trousers`/`robe-skirt`; official cap, `crown`, or palm-leaf `conical-hat` (*nón lá*); `barefoot`, `sandals`, or cloth `shoes`.
- **Never use:** Western `top-hat`, `tricorne`, `beret`, `mitre`, `wide-brim`, `doublet`, `epaulettes`, `toga`, or `kabuto` on indigenous Southeast Asian characters.

### 7. Sub-Saharan Africa (Mali/Songhai, Zulu, Ethiopia, Benin/Kongo)
- **Mali / Songhai Empires (West Africa):** flowing indigo/woven cotton `robe`/`tunic` (*boubou*) + wide `trousers`; wound `turban` or embroidered cap; leather `sandals`, `shoes`, or cavalry `boots`.
- **Zulu Kingdom (Southern Africa):** animal-hide aprons/wrap skirts (`sarong`/`skirt`/`bahag`) with beadwork `necklace`/`wristband`; unmarried short hair, married women's red ochre *isicholo* hat, warriors' *isicoco* `headband`/plumes; `barefoot`.
- **Never use:** East Asian (`gat`, `kabuto`, `jingasa`, `samurai-do`, `kimono`, `hanfu`, `hakama`) or European `top-hat`/`tricorne`/`morion`/`doublet`/`epaulettes` on indigenous African characters.

### 8. Indigenous Americas (Aztec, Maya, Inca)
- **Aztec & Maya (Mesoamerica):** men's loincloth (*maxtlatl* → `bahag`) + cotton `cape` (*tilma*)/`shoulder-mantle`; women's *huipil* `tunic` + wrapped *cueitl* `skirt`/`sarong`; feathered `crown`/`helmet`/`headband` (warriors & rulers); `barefoot` or woven/leather `sandals` (*cactli*).
- **Inca (Andean Highlands):** woven alpaca/llama knee-length *uncu* `tunic` (men) or *anacu* `dress` + *lllicla* `shoulder-mantle` + *chumpi* `sash` (women); regional `headband` (*mascapaicha* for Sapa Inca) or woolen cap; open-toed *usuta* `sandals`.
- **Never use:** East Asian (`gat`, `kabuto`, `jingasa`, `samurai-do`, `kimono`, `hanfu`, `hakama`) or `top-hat`/`tricorne`/`epaulettes` (or `morion`/`doublet` on indigenous characters).

### 9. Oceania & Polynesia (Hawaii, Samoa, Tonga, Māori/Aotearoa)
- **Polynesia & Māori:** *tapa* barkcloth or woven flax wrap `sarong`/`bahag` (*malo*/*tupenu*/*pāreu*), Māori woven feather `cape`/`shoulder-mantle` (*kahu huruhuru*); woven hats, garlands/`headband`, or Hawaiian feathered `helmet` (*mahiole*); predominantly `barefoot` or woven fiber `sandals`.
- **Never use:** East Asian (`gat`, `kabuto`, `samurai-do`, `kimono`, `hanfu`, `hakama`) or Western `top-hat`/`tricorne`/`morion`/`doublet`/`epaulettes` on indigenous Pacific characters.

---

## Dates of Single Items (3D Characters)

`remotion/lib/people/wardrobe/items.ts` gives each item the years it was in use and the regions it belongs to. Validation of 3D videos reads that list (`src/script/wardrobeRules.ts`), and the full table is in `docs/SCRIPT_SYNTAX.md`. The years are broad on purpose: they say when a thing could be seen at all, not when it was in fashion. When you add or change an item, add its source here and run `npm run item-table`.

| Items | What the source says | Source |
|---|---|---|
| `salakot` | general Philippine headgear; a mark of rank for the *principalía* under Spain | [Salakot](https://en.wikipedia.org/wiki/Salakot) |
| `putong`, `bahag`, `kampilan`, `kris`, `kalasag` | dress and arms drawn in the late 16th century; kalasag and kampilan in precolonial warfare | [Boxer Codex](https://www.wikiwand.com/en/articles/Boxer_Codex), [Warfare in pre-colonial Philippines](https://en.wikipedia.com/wiki/Warfare_in_pre-colonial_Philippines) |
| `baro`, `filipiniana` | baro and saya joined under colonial rule; *traje de mestiza* with *pañuelo* from the early 1800s; named after the novel of 1887 | [Maria Clara gown](https://en.wikipedia.org/wiki/Maria_Clara_gown), [Smithsonian Folklife](https://folklife.si.edu/magazine/filipina-terno-history) |
| `morion` | early 16th to early 17th century; worn by Spanish troops, often made in Italy | [The Met](https://www.metmuseum.org/art/collection/search/26436), [Morion](https://www.wikipedia.org/wiki/Cabasset) |
| `doublet` | civilian dress from the last third of the 14th century, until the late 1660s | [V&A](https://collections.vam.ac.uk/item/O110581/doublet-unknown), [Encyclopedia.com](https://www.encyclopedia.com/fashion/encyclopedias-almanacs-transcripts-and-maps/doublet-0) |
| `tricorne`, `top-hat` | a tricorne of 1696–1699; the top hat takes over from the 1790s | [London Museum](https://londonmuseum.org.uk/collections/v/object-88428/hat-tricorne-hat), [Top hat](https://en.wikipedia.org/wiki/Top_hat) |
| `toga`, `sandals`, `laurel-wreath` | tunic and toga as the typical Roman dress; sandals indoors, closed shoes with the toga; the wreath marks an emperor | [The Met](https://www.metmuseum.org/art/collection/search/247105), [VRoma](https://www.vroma.org/vromans/bmcmanus/clothing.html) |
| `kabuto`, `samurai-do` | riveted helmets from about 1000; armour worn through the Edo period, to 1868 | [The Met: helmet bowl](https://metmuseum.org/art/collection/search/35842), [The Met: Art of the Samurai](https://www.metmuseum.org/exhibitions/listings/2009/art-of-the-samurai) |
| `jingasa` | wide shallow helmet first made for foot soldiers | [VMFA guide](https://vmfa.museum/wp-content/uploads/sites/7/2024/03/SAM_LargePrintGuide_ForWebsite_AW.pdf) |
| `kimono`, `hakama` | kosode and hakama from the Heian period; an outer garment for everyone by the Edo period | [Kosode](https://en.wikipedia.org/wiki/Kosode) |
| `hanfu` | crossed collar closing to the right, tied with a sash; worn long before the Han dynasty | [Hanfu](https://www.wikipedia.org/wiki/Hanfu) |
| `gat` | grows out of bamboo and straw hats between late Goryeo and early Joseon; horsehair hats of 1880–1910 survive | [V&A](https://collections.vam.ac.uk/item/O22499), [Gat](https://en.wikipedia.org/wiki/Gat_(hat)) |
| `turban`, `robe`, `sash` (Ottoman, Mughal) | silk kaftans of the 16th–17th century; the *jama* with waist sash and turban, 1500s to late 1800s | [Smithsonian](https://asia.si.edu/explore-art-culture/interactives/style-and-status-imperial-costumes-from-ottoman-turkey/robe-kaftan-13-558), [V&A](https://vam.ac.uk/blog/museum-life/the-spattered-jama-2) |
| `matchlock`, `musket` | matchlock first drawn in 1475; the true flintlock about 1610–1615 | [Matchlock](https://en.wikipedia.com/wiki/Matchlock), [Flintlock](https://en.wikipedia.org/wiki/Flintlock) |
| `kite-shield`, `buckler` | kite shields from the 10th–11th century, flat-topped after about 1150; bucklers mainly 13th–17th century | [Kite shield](https://en.wikipedia.org/wiki/Kite_shield), [Pitt Rivers Museum](https://era.anthropology.ac.uk/Era_Resources/Era/Pitt_Rivers/shieweap/shgenex3.html) |
| `halberd` | first named in the 13th century; the main Swiss weapon of the 14th | [Halberd](https://en.wikipedia.org/wiki/Halberd), [Deutschlandmuseum](https://www.deutschlandmuseum.de/en/?p=26744) |
| `astrolabe` | Hellenistic idea; the oldest that survive are from about 900 | [History of Science Museum, Oxford](https://www.mhs.ox.ac.uk/students/03to04/Astrolabes/Starholder_history.html), [Museum of Islamic Art, Doha](https://collections.qm.org.qa/en/objects/abbasid-planispheric-astrolabe-mw2782006) |
| `jeans` | riveted work trousers patented on 20 May 1873 | [US National Archives](https://prologue.blogs.archives.gov/2010/05/20/forever-in-blue-jeansand-in-court/) |
| `t-shirt` | US Navy undershirt in the rules of 1913 | [V&A](https://www.vam.ac.uk/blog/fashion/t-shirts-101) |
| `hard-hat` | sold from 1919, of steamed canvas; plastic came in the 1950s and 1960s | [Smithsonian Magazine](https://www.smithsonianmag.com/innovation/history-hard-hat-180974238/) |
| `safety-vest` | orange jackets tried on Scottish railways in 1964, vests from 1965 | [The introduction of high visibility](https://railliu.blogspot.com/2017/01/the-introduction-of-high-visibility.html), [Science Museum Group](https://collection.sciencemuseumgroup.org.uk/objects/co220867/hi-visibilty-vest) |
| `stethoscope` | with two ear tubes from 1851 | [Science Museum Group](https://collection.sciencemuseumgroup.org.uk/objects/co90885/cammann-type-binaural-stethoscope) |
| `face-mask`, `surgical-cap` | gauze mouth mask in the operating room from 1897 | [Medical History (Cambridge)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9272539/) |
| `scrubs` | green operating clothes in most hospitals by the 1950s and 1960s | [Scrubs](https://en.wikipedia.org/wiki/Scrubs_(clothing)) |
| `cola-bottle` | contour bottle designed in 1915, sold from 1916 | [The Coca-Cola Company](https://www.coca-colacompany.com/about-us/history/the-history-of-the-coca-cola-contour-bottle) |

**Not yet confirmed:** every other year in the list is an estimate without a source here, among them `sneakers`, `lab-coat`, `polo-shirt`, `hoodie`, `police-cap`, `epaulettes`, `bandolier`, `pauldron`, `clipboard` and the eyewear. Check those in `research.md` when a story turns on them.
