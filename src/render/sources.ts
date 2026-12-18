/** Short publisher names for on-screen source credits (no Node imports: shared with the render plan). */

/** Known publishers by registrable domain (subdomains match too). */
const PUBLISHERS: Record<string, string> = {
  "wikipedia.org": "Wikipedia",
  "britannica.com": "Britannica",
  "worldbank.org": "World Bank",
  "imf.org": "IMF",
  "un.org": "United Nations",
  "who.int": "WHO",
  "oecd.org": "OECD",
  "ourworldindata.org": "Our World in Data",
  "statista.com": "Statista",
  "nasa.gov": "NASA",
  "noaa.gov": "NOAA",
  "census.gov": "US Census Bureau",
  "bls.gov": "US Bureau of Labor Statistics",
  "gov.uk": "UK Government",
  "ons.gov.uk": "UK Office for National Statistics",
  "psa.gov.ph": "PSA",
  "bsp.gov.ph": "BSP",
  "dbm.gov.ph": "DBM",
  "officialgazette.gov.ph": "Official Gazette",
  "reuters.com": "Reuters",
  "apnews.com": "AP",
  "bbc.com": "BBC",
  "bbc.co.uk": "BBC",
  "nytimes.com": "The New York Times",
  "theguardian.com": "The Guardian",
  "washingtonpost.com": "The Washington Post",
  "bloomberg.com": "Bloomberg",
  "cnn.com": "CNN",
  "aljazeera.com": "Al Jazeera",
  "nationalgeographic.com": "National Geographic",
  "smithsonianmag.com": "Smithsonian",
  "history.com": "History.com",
  "rappler.com": "Rappler",
  "inquirer.net": "Inquirer",
  "philstar.com": "Philstar",
  "gmanetwork.com": "GMA News",
  "abs-cbn.com": "ABS-CBN News",
  "pna.gov.ph": "PNA",
};

/** "https://en.wikipedia.org/wiki/X" → "Wikipedia"; an unknown site keeps its bare domain ("example.org"). */
export function publisherName(url: string): string | null {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
  const parts = host.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const known = PUBLISHERS[parts.slice(i).join(".")];
    if (known) return known;
  }
  return host || null;
}

/** Up to `max` distinct publishers for a scene's sources, in order: "Britannica · Wikipedia". */
export function creditFor(urls: readonly string[], max = 2): string | null {
  const names: string[] = [];
  for (const u of urls) {
    const n = publisherName(u);
    if (n && !names.includes(n)) names.push(n);
  }
  return names.length ? names.slice(0, max).join(" · ") : null;
}

/** Templates whose job is to show data, so they always carry a credit. */
export const DATA_TEMPLATES = new Set(["data-chart", "stat-pop", "size_comparison", "pictogram", "gauge", "ranking-race"]);

/** Does this scene put data on screen: a data template, or a pop/list/score with a digit in it? */
export function showsData(template: string, onScreen: readonly { kind: string; text: string }[] = []): boolean {
  return DATA_TEMPLATES.has(template) || onScreen.some(o => o.kind !== "label" && /\d/.test(o.text));
}
