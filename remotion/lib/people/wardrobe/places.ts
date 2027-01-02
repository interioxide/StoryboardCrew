/** Which parts of the world a text is about. Pure. */
import type { Region } from "./items.ts";

const WORDS: Record<Exclude<Region, "any">, RegExp> = {
  korea: /\b(joseon|goryeo|korea|korean|yi sun|hanyang)\b/i,
  china: /\b(china|chinese|han dynasty|three kingdoms|tang|song dynasty|ming|qing|beijing|chang'an)\b/i,
  japan: /\b(japan|japanese|samurai|shogun|sengoku|edo|kyoto|osaka|tokugawa)\b/i,
  mongolia: /\b(mongol|mongolia|genghis|kublai|yuan dynasty|steppe)\b/i,
  philippines: /\b(philippines|filipino|tagalog|visaya|lapulapu|tondo|mactan|rajah)\b/i,
  "southeast-asia": /\b(khmer|angkor|majapahit|java|javanese|ayutthaya|siam|siamese|dai viet|vietnam|vietnamese|champa)\b/i,
  "south-asia": /\b(india|indian|mughal|maurya|gupta|delhi sultanate|maratha|rajput|akbar|ashoka)\b/i,
  "middle-east": /\b(ottoman|caliphate|baghdad|constantinople|istanbul|persia|persian|safavid|abbasid|umayyad|arab|arabia|mamluk|saladin|sultan)\b/i,
  mediterranean: /\b(ancient egypt|egyptian|pharaoh|cleopatra|ancient greece|greek|sparta|athens|alexander|ancient rome|roman|caesar|augustus|gladiator|carthage)\b/i,
  europe: /\b(europe|european|viking|norse|medieval|renaissance|england|english|tudor|france|french|spain|spanish|portugal|portuguese|italy|italian|venice|florence|germany|german|papal|holy roman|byzantine|knight|crusade)\b/i,
  africa: /\b(mali empire|mansa musa|songhai|timbuktu|zulu|shaka|ethiopia|aksum|benin kingdom|kongo|ashanti|nubia|kush)\b/i,
  americas: /\b(aztec|tenochtitlan|maya|mayan|inca|incan|tawantinsuyu|cusco|machu picchu|montezuma|mesoamerica)\b/i,
  oceania: /\b(polynesia|polynesian|hawaii|hawaiian|samoa|samoan|tonga|tongan|maori|aotearoa|tahiti)\b/i,
};
export const placesIn = (text: string): Exclude<Region, "any">[] => (Object.keys(WORDS) as Exclude<Region, "any">[]).filter(k => WORDS[k].test(text));
