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
