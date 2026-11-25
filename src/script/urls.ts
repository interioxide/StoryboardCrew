export function normalizeUrl(u: string): string {
  try {
    const url = new URL(u.trim());
    url.hash = "";
    if (url.protocol === "http:") url.protocol = "https:";
    url.hostname = url.hostname.toLowerCase();
    return url.toString().replace(/\/+$/, "");
  } catch {
    return u.trim().replace(/#.*$/, "").replace(/\/+$/, "");
  }
}

export function urlsIn(text: string): Set<string> {
  const found = text.match(/https?:\/\/[^\s<>()\[\]"']+/g) ?? [];
  return new Set(found.map(u => normalizeUrl(u.replace(/[.,;:!?]+$/, ""))));
}
