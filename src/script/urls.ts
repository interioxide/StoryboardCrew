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

const count = (s: string, c: string) => s.split(c).length - 1;

function trimUrl(u: string): string {
  for (;;) {
    const before = u;
    u = u.replace(/[.,;:!?]+$/, "");
    if (u.endsWith(")") && count(u, ")") > count(u, "(")) u = u.slice(0, -1);
    if (u.endsWith("'") && count(u, "'") % 2 === 1 && !/[A-Za-z]'[A-Za-z]/.test(u.slice(-3))) u = u.slice(0, -1);
    if (u === before) return u;
  }
}

export function urlsIn(text: string): Set<string> {
  const found = text.match(/https?:\/\/[^\s<>"\[\]]+/g) ?? [];
  return new Set(found.map(u => normalizeUrl(trimUrl(u))));
}
