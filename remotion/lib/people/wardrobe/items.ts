/** Every item that a person can wear or hold: one entry each. Drawing, validation, the coverage test and the table in `docs/SCRIPT_SYNTAX.md` all read this list. Pure. */

export const SLOTS = ["headwear", "upperClothing", "lowerClothing", "footwear", "outerwear", "accessories", "eyewear", "weaponOrProp", "offhand"] as const;
export type Slot = (typeof SLOTS)[number];
/** Places as validation reads them from a story. `any` belongs nowhere in particular. */
export const REGIONS = ["any", "europe", "mediterranean", "middle-east", "south-asia", "china", "japan", "korea", "mongolia", "philippines", "southeast-asia", "africa", "americas", "oceania"] as const;
export type Region = (typeof REGIONS)[number];
/** `fitted` grows from the body, `hanging` falls from a ring round it, `solid` sits on one bone. */
export type Form = "fitted" | "hanging" | "solid";
export type Material = "cotton" | "wool" | "silk" | "pina" | "denim" | "leather" | "fur" | "felt" | "straw" | "cane" | "metal" | "wood" | "horn" | "plastic" | "paper" | "plant" | "glass";
/** What a hat does to the hair: nothing, presses it flat, or hides it. */
export type HairUnder = "free" | "flat" | "hidden";

export type Item = {
  slot: Slot; name: string;
  /** Plain words for the docs and for messages. */
  what: string;
  form: Form; material: Material;
  /** First and last year in use; no last year means still in use. Years before 1 are below 0. */
  from: number; to?: number;
  regions: readonly Region[];
  /** Order from the skin outwards; higher goes over lower. */
  layer: number;
  hair?: HairUnder;
  /** Only 3D people have it: the 2D item that comes nearest. */
  only3d?: string;
};

const ANCIENT = -3000;
type More = Partial<Pick<Item, "to" | "hair" | "only3d" | "layer" | "form">>;
const entry = (slot: Slot, layer: number, form: Form) => (name: string, what: string, material: Material, from: number, regions: Region | readonly Region[], more: More = {}): Item => ({ slot, name, what, form, material, from, regions: typeof regions === "string" ? [regions] : regions, layer, ...more });
const hat = entry("headwear", 6, "solid"), top = entry("upperClothing", 2, "fitted"), low = entry("lowerClothing", 1, "fitted"), foot = entry("footwear", 1, "fitted"), over = entry("outerwear", 4, "fitted"), extra = entry("accessories", 5, "solid"), glass = entry("eyewear", 7, "solid"), held = entry("weaponOrProp", 8, "solid"), off = entry("offhand", 8, "solid");

export const ITEMS: readonly Item[] = [
  hat("morion", "crested steel helmet of Spanish soldiers", "metal", 1540, ["europe", "philippines", "americas"], { to: 1660, hair: "flat" }),
  hat("kabuto", "samurai helmet with a neck guard and crest", "metal", 1000, "japan", { to: 1870, hair: "hidden" }),
  hat("salakot", "wide domed hat of split cane", "cane", 1500, "philippines", { hair: "flat" }),
  hat("conical-hat", "pointed straw hat", "straw", -300, ["china", "japan", "korea", "southeast-asia", "philippines", "mongolia"], { hair: "flat" }),
  hat("jingasa", "lacquered war hat of foot soldiers", "metal", 1450, "japan", { to: 1870, hair: "flat" }),
  hat("headband", "strip of cloth tied round the brow", "cotton", ANCIENT, "any", { hair: "free", form: "fitted" }),
  hat("putong", "cloth wound round the head, its end hanging", "cotton", 900, "philippines", { hair: "free" }),
  hat("turban", "long cloth wound over a cap", "cotton", -500, ["middle-east", "south-asia", "africa", "southeast-asia"], { hair: "hidden" }),
  hat("crown", "ruler's gold crown with points and stones", "metal", ANCIENT, "any", { hair: "free" }),
  hat("tiara", "light jewelled band worn at the front of the hair", "metal", ANCIENT, "any", { hair: "free" }),
  hat("mitre", "tall pointed hat of a bishop", "silk", 1050, ["europe", "philippines", "americas"], { hair: "flat" }),
  hat("hood", "cloth hood with a shoulder cape", "wool", ANCIENT, "any", { hair: "hidden", form: "fitted" }),
  hat("tricorne", "felt hat with its brim turned up on three sides", "felt", 1690, ["europe", "americas", "philippines"], { to: 1830, hair: "flat" }),
  hat("top-hat", "tall silk hat", "silk", 1795, ["europe", "americas", "philippines"], { hair: "flat" }),
  hat("beret", "soft round flat cap", "wool", 1400, ["europe", "americas"], { hair: "flat" }),
  hat("cap", "cap with a stiff peak", "cotton", 1860, "any", { hair: "flat" }),
  hat("helmet", "plain round helmet", "metal", -900, "any", { hair: "hidden" }),
  hat("chinese-general-helmet", "plumed helmet with neck flaps", "metal", -200, "china", { to: 1911, hair: "hidden" }),
  hat("wide-brim", "felt hat with a wide flat brim", "felt", 1400, ["europe", "americas", "philippines"], { hair: "flat" }),
  hat("gat", "black horsehair hat tied under the chin", "horn", 1300, "korea", { to: 1920, hair: "flat" }),
  hat("feathered-hat", "wide felt hat with a plume", "felt", 1450, ["europe", "americas", "philippines"], { to: 1900, hair: "flat" }),
  hat("laurel-wreath", "wreath of laurel leaves", "plant", -800, "mediterranean", { to: 500, hair: "free" }),
  hat("visor-helmet", "closed helmet with a see-through visor", "plastic", 1955, "any", { hair: "hidden" }),
  hat("cyber-visor", "glowing band over the eyes", "plastic", 2030, "any", { hair: "free" }),
  hat("headscarf", "scarf tied over the hair", "cotton", ANCIENT, "any", { hair: "hidden", form: "fitted" }),
  hat("hijab", "scarf round the head, neck and shoulders", "cotton", 620, ["middle-east", "south-asia", "southeast-asia", "africa", "philippines"], { hair: "hidden", form: "fitted" }),
  hat("santa-hat", "red cap with white fur and a ball", "wool", 1865, "any", { hair: "flat" }),
  hat("hard-hat", "builder's safety helmet", "plastic", 1919, "any", { hair: "flat", only3d: "cap" }),
  hat("police-cap", "flat-topped peaked cap with a badge", "wool", 1900, "any", { hair: "flat", only3d: "cap" }),
  hat("surgical-cap", "cloth cap of an operating room", "cotton", 1900, "any", { hair: "hidden", only3d: "cap", form: "fitted" }),

  top("tunic", "belted tunic to the thighs", "wool", ANCIENT, "any"),
  top("cuirass", "steel or bronze breastplate", "metal", -700, ["mediterranean", "europe", "middle-east", "south-asia", "philippines", "americas"], { to: 1918, layer: 3 }),
  top("chinese-general-armor", "armour of small plates with a chest mirror", "metal", -200, "china", { to: 1911, layer: 3 }),
  top("samurai-do", "laced samurai armour", "metal", 1000, "japan", { to: 1870, layer: 3 }),
  top("kimono", "crossed robe with a wide sash", "silk", 794, "japan", { form: "hanging" }),
  top("hanfu", "crossed robe with wide sleeves", "silk", -500, ["china", "southeast-asia", "korea"], { form: "hanging" }),
  top("doublet", "padded buttoned jacket", "wool", 1340, ["europe", "philippines", "americas"], { to: 1670 }),
  top("robe", "long open-sleeved robe", "wool", ANCIENT, "any", { form: "hanging" }),
  top("baro", "loose collarless shirt", "cotton", 1550, "philippines"),
  top("coat", "long coat with lapels", "wool", 1650, "any", { layer: 3 }),
  top("shirt", "buttoned shirt with a collar", "cotton", 1500, "any"),
  top("vest", "sleeveless vest over a shirt", "wool", 1660, "any", { layer: 3 }),
  top("toga", "large wool cloth draped over a tunic", "wool", -700, "mediterranean", { to: 500 }),
  top("uniform-jacket", "buttoned military jacket", "wool", 1650, "any", { layer: 3 }),
  top("hoodie", "sweatshirt with a hood and front pocket", "cotton", 1975, "any"),
  top("blazer", "tailored jacket over a shirt", "wool", 1860, "any", { layer: 3 }),
  top("spacesuit", "pressure suit with a neck ring and chest pack", "cotton", 1961, "any"),
  top("exo-suit", "powered frame over a dark suit", "metal", 2030, "any"),
  top("blouse", "light blouse", "silk", 1860, "any"),
  top("dress", "one-piece dress", "cotton", ANCIENT, "any", { form: "hanging" }),
  top("filipiniana", "sheer blouse with bell sleeves and a folded shawl", "pina", 1820, "philippines"),
  top("t-shirt", "short-sleeved cotton shirt without a collar", "cotton", 1913, "any", { only3d: "shirt" }),
  top("polo-shirt", "short-sleeved knitted shirt with a collar", "cotton", 1926, "any", { only3d: "shirt" }),
  top("scrubs", "loose V-necked hospital top", "cotton", 1950, "any", { only3d: "shirt" }),
  top("lab-coat", "long white coat over a shirt", "cotton", 1890, "any", { layer: 3, only3d: "coat" }),

  low("trousers", "straight trousers", "wool", -1000, "any"),
  low("breeches", "full trousers gathered at the knee", "wool", 1500, ["europe", "americas", "philippines"], { to: 1850 }),
  low("hakama", "wide pleated trousers", "silk", 700, "japan"),
  low("bahag", "woven loincloth with hanging ends", "cotton", ANCIENT, ["philippines", "southeast-asia", "americas", "africa", "oceania"]),
  low("robe-skirt", "long lower part of a robe", "wool", ANCIENT, "any", { form: "hanging" }),
  low("sarong", "cloth wrapped round the waist", "cotton", ANCIENT, ["southeast-asia", "philippines", "south-asia", "oceania", "africa", "mediterranean"], { form: "hanging" }),
  low("skirt", "skirt from the waist", "cotton", ANCIENT, "any", { form: "hanging" }),
  low("shorts", "short trousers", "cotton", 1900, "any"),
  low("armor-tassets", "plates that hang over the thighs", "metal", -700, "any", { to: 1870, layer: 3 }),
  low("leggings", "close-fitting leg covers", "cotton", 1960, "any"),
  low("exo-greaves", "powered leg frame", "metal", 2030, "any"),
  low("jeans", "denim trousers with seams and pockets", "denim", 1873, "any", { only3d: "trousers" }),

  foot("boots", "leather boots to the calf", "leather", -1000, "any"),
  foot("sandals", "open sandals with straps", "leather", ANCIENT, "any"),
  foot("shoes", "low leather shoes", "leather", ANCIENT, "any"),
  foot("waraji", "straw-rope sandals", "straw", 700, "japan", { to: 1930 }),
  foot("barefoot", "no footwear", "cotton", ANCIENT, "any"),
  foot("greaves", "metal shin guards over sandals or shoes", "metal", -700, "any", { to: 1650 }),
  foot("sneakers", "laced shoes with a rubber sole", "cotton", 1917, "any"),
  foot("combat-boots", "high laced boots with a thick sole", "leather", 1917, "any"),

  over("none", "nothing over the clothes", "cotton", ANCIENT, "any"),
  over("cape", "cloak from the shoulders", "wool", ANCIENT, "any", { form: "hanging" }),
  over("sash", "cloth band across the chest", "silk", ANCIENT, "any"),
  over("shoulder-mantle", "short cape over the shoulders", "wool", ANCIENT, "any"),
  over("bandolier", "cartridge belt across the chest", "leather", 1550, "any"),
  over("apron", "apron tied at the waist", "cotton", 1200, "any"),
  over("pauldron", "plate shoulder guards", "metal", 1300, ["europe", "japan", "china", "korea", "middle-east", "philippines", "americas"], { to: 1870 }),
  over("safety-vest", "bright vest with reflecting bands", "plastic", 1964, "any", { only3d: "sash" }),

  extra("necklace", "string of beads", "metal", ANCIENT, "any"),
  extra("pendant", "single jewel on a chain", "metal", ANCIENT, "any"),
  extra("rosary", "prayer beads with a cross", "wood", 1200, ["europe", "philippines", "americas", "africa"]),
  extra("medallion", "large disc on a chain or ribbon", "metal", -500, "any"),
  extra("earrings", "earrings", "metal", ANCIENT, "any"),
  extra("scarf", "scarf round the neck", "wool", -200, "any", { form: "fitted" }),
  extra("brooch", "ornamental pin", "metal", -1500, "any"),
  extra("badge", "badge on the chest", "metal", 1100, "any"),
  extra("epaulettes", "fringed shoulder ornaments", "metal", 1750, "any"),
  extra("wristband", "band round the wrist", "metal", ANCIENT, "any"),
  extra("gloves", "gloves", "leather", -1000, "any", { form: "fitted" }),
  extra("belt-pouch", "pouch on the belt", "leather", ANCIENT, "any"),
  extra("satchel", "shoulder bag", "leather", -100, "any"),
  extra("face-mask", "cloth mask over nose and mouth", "cotton", 1897, "any", { form: "fitted" }),
  extra("blindfold", "cloth over the eyes", "cotton", ANCIENT, "any", { form: "fitted" }),
  extra("stethoscope", "doctor's stethoscope round the neck", "plastic", 1851, "any", { only3d: "necklace" }),
  extra("tool-belt", "belt with pouches and tools", "leather", 1900, "any", { only3d: "belt-pouch" }),
  extra("backpack", "pack on the back with two straps", "cotton", 1880, "any", { only3d: "satchel" }),
  extra("handbag", "small bag on the forearm", "leather", 1850, "any", { only3d: "satchel" }),

  glass("none", "no glasses", "glass", ANCIENT, "any"),
  glass("round", "round wire glasses", "metal", 1290, "any"),
  glass("square", "square glasses", "horn", 1930, "any"),
  glass("monocle", "single lens", "metal", 1790, "any"),
  glass("sunglasses", "dark glasses", "plastic", 1929, "any"),
  glass("cyber-visor", "glowing band over the eyes", "plastic", 2030, "any"),

  held("none", "empty hand", "wood", ANCIENT, "any"),
  held("katana", "curved Japanese sword", "metal", 1185, "japan"),
  held("rapier", "slim sword with a guard of bars", "metal", 1500, ["europe", "americas", "philippines"], { to: 1750 }),
  held("kampilan", "long single-edged sword with a forked hilt", "metal", 1400, ["philippines", "southeast-asia"]),
  held("kris", "dagger with a wavy blade", "metal", 1300, ["southeast-asia", "philippines"]),
  held("pike", "very long spear", "wood", -400, ["europe", "mediterranean", "china", "philippines"], { to: 1720 }),
  held("spear", "spear", "wood", ANCIENT, "any"),
  held("matchlock", "gun fired by a slow match", "wood", 1450, ["europe", "japan", "china", "korea", "middle-east", "south-asia", "philippines", "southeast-asia"], { to: 1870 }),
  held("musket", "long gun fired by a flint", "wood", 1620, "any", { to: 1890 }),
  held("bow", "bow", "wood", ANCIENT, "any"),
  held("baton", "short staff of command", "wood", -500, "any"),
  held("staff", "walking staff", "wood", ANCIENT, "any"),
  held("halberd", "axe and spike on a pole", "wood", 1300, ["europe", "china", "philippines"]),
  held("dagger", "dagger", "metal", ANCIENT, "any"),
  held("scroll", "rolled paper", "paper", ANCIENT, "any"),
  held("book", "bound book", "paper", 100, "any"),
  held("crozier", "bishop's staff with a curled head", "metal", 500, ["europe", "philippines", "americas"]),
  held("scepter", "ruler's short staff", "metal", ANCIENT, "any"),
  held("lantern", "lantern on a ring", "metal", -200, "any"),
  held("astrolabe", "brass instrument for the stars", "metal", 300, ["middle-east", "europe", "mediterranean", "south-asia"], { to: 1800 }),
  held("quill", "feather pen", "plant", 600, ["europe", "americas", "philippines", "middle-east"]),
  held("briefcase", "leather briefcase", "leather", 1850, "any"),
  held("document", "sheet of paper", "paper", 100, "any"),
  held("gavel", "judge's hammer", "wood", 1700, "any"),
  held("smartphone", "smartphone", "glass", 2007, "any"),
  held("laptop", "laptop", "metal", 1990, "any"),
  held("tablet", "tablet", "glass", 2010, "any"),
  held("laser-tool", "glowing cutting tool", "plastic", 2030, "any"),
  held("hologram-pad", "pad with a floating picture", "plastic", 2030, "any"),
  held("violin", "violin and bow", "wood", 1550, "any"),
  held("drum", "hand drum", "wood", ANCIENT, "any"),
  held("lute", "round-backed lute", "wood", -500, ["europe", "middle-east", "china", "mediterranean"]),
  held("guitar", "six-string guitar", "wood", 1790, "any"),
  held("flute", "flute", "wood", ANCIENT, "any"),
  held("trumpet", "trumpet", "metal", -1500, "any"),
  held("tambourine", "tambourine", "wood", ANCIENT, "any"),
  held("cola-bottle", "glass Coca-Cola bottle", "glass", 1916, "any"),
  held("bolo", "broad Philippine work knife", "metal", 1500, "philippines", { only3d: "kampilan" }),
  held("sickle", "curved harvest knife", "metal", ANCIENT, "any", { only3d: "dagger" }),
  held("hammer", "claw hammer", "metal", 1500, "any", { only3d: "gavel" }),
  held("wrench", "spanner", "metal", 1850, "any", { only3d: "baton" }),
  held("clipboard", "clipboard with a form", "paper", 1908, "any", { only3d: "document" }),

  off("none", "empty hand", "wood", ANCIENT, "any"),
  off("round-shield", "round shield with a boss", "wood", -1000, "any", { to: 1750 }),
  off("kalasag", "tall wooden Philippine shield", "wood", 900, "philippines", { to: 1920 }),
  off("kite-shield", "long pointed shield", "wood", 1000, ["europe", "middle-east"], { to: 1350 }),
  off("buckler", "small metal shield", "metal", 1100, "europe", { to: 1650 }),
  off("lantern", "lantern on a ring", "metal", -200, "any"),
  off("scroll", "rolled paper", "paper", ANCIENT, "any"),
  off("torch", "burning torch", "wood", ANCIENT, "any"),
  off("scabbard", "sheath of a sword", "leather", ANCIENT, "any"),
  off("tablet", "tablet", "glass", 2010, "any"),
  off("holo-shield", "shield of light", "plastic", 2030, "any"),
];

const BY = new Map(ITEMS.map(i => [`${i.slot}/${i.name}`, i]));
export const itemOf = (slot: Slot, name: string): Item | undefined => BY.get(`${slot}/${name}`);
/** The names in a slot that only 3D people have. */
export const only3d = (slot: Slot): string[] => ITEMS.filter(i => i.slot === slot && i.only3d).map(i => i.name);
