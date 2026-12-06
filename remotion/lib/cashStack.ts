/**
 * Pure cash-stack sizing and script-amount inference helpers.
 * Keeps `cash-stack` 3D bundle count and printed bank-strap labels aligned
 * with the monetary amount mentioned in the script (or a clean default when omitted).
 */

export type CashBundleSpec = {
  pos: [number, number, number];
  rotY: number;
  delay: number;
  heightScale: number;
};

export type CashStackLayout = {
  bundles: CashBundleSpec[];
  strapLabel: string;
  denomination: string;
  bundleCount: number;
  bundleValue: number;
  topBillPos: [number, number, number];
  topBillDelay: number;
};

const DEFAULT_DENOM_BY_CURRENCY: Record<string, number> = {
  "₱": 1000,
  "$": 100,
  "€": 100,
  "₽": 5000,
  "£": 50,
  "¥": 10000,
  "₩": 50000,
};

export function defaultDenomForCurrency(currency = "$"): string {
  return String(DEFAULT_DENOM_BY_CURRENCY[currency.trim()] ?? 100);
}

/** Formats a currency amount compactly for a bank paper strap (e.g. "₱100K", "$10K", "$500", "$1M"). */
export function formatCompactCurrency(currency: string, amount: number): string {
  const sym = currency.trim() || "$";
  const formatNum = (n: number) => {
    const rounded = Math.round(n * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(/\.0$/, "");
  };
  if (amount >= 1_000_000_000) return `${sym}${formatNum(amount / 1_000_000_000)}B`;
  if (amount >= 1_000_000) return `${sym}${formatNum(amount / 1_000_000)}M`;
  if (amount >= 1_000) return `${sym}${formatNum(amount / 1_000)}K`;
  return `${sym}${Math.round(amount).toLocaleString("en-US")}`;
}

/**
 * Extracts the first monetary amount + currency symbol from narration or on-screen text.
 * Supports ₱, $, €, ₽, £, ¥, ₩ with commas, decimals, and K/M/B / thousand / million / billion / libo / milyon suffixes.
 */
export function parseCashAmountFromText(text: string): { currency: string; amount: number } | undefined {
  if (!text) return undefined;
  const re = /([₱$€₽£¥₩])\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(k|m|b|thousand|million|billion|libo|milyon|bilyon)?\b/i;
  const m = re.exec(text);
  if (!m) return undefined;
  const currency = m[1]!;
  const rawNum = Number(m[2]!.replace(/,/g, ""));
  if (!Number.isFinite(rawNum) || rawNum <= 0) return undefined;
  const suffix = (m[3] ?? "").toLowerCase();
  let mult = 1;
  if (suffix === "k" || suffix === "thousand" || suffix === "libo") mult = 1_000;
  else if (suffix === "m" || suffix === "million" || suffix === "milyon") mult = 1_000_000;
  else if (suffix === "b" || suffix === "billion" || suffix === "bilyon") mult = 1_000_000_000;
  return { currency, amount: rawNum * mult };
}

/** Deterministic, grounded 3D positions for 1..12 stacked banknote bundles. */
function buildBundlePositions(count: number, heightScale: number): CashBundleSpec[] {
  const n = Math.max(1, Math.min(12, Math.round(count)));
  const h = 0.155 * heightScale;
  const stepY = h + 0.014;
  const baseY = h / 2 + 0.008;

  // Compact pyramid/grid slots ordered bottom-to-top so every bundle rests solidly on the surface or bundle below.
  const slots2Col: Array<{ x: number; tier: number; z: number; rotY: number }> = [
    { x: -0.34, tier: 0, z: 0.04, rotY: 0.07 },
    { x: 0.34, tier: 0, z: -0.03, rotY: -0.06 },
    { x: -0.32, tier: 1, z: 0.02, rotY: -0.04 },
    { x: 0.32, tier: 1, z: -0.02, rotY: 0.05 },
    { x: -0.31, tier: 2, z: 0.01, rotY: 0.04 },
    { x: 0.31, tier: 2, z: -0.01, rotY: -0.05 },
    { x: 0.0, tier: 3, z: 0.02, rotY: 0.04 },
    { x: -0.33, tier: 3, z: 0.0, rotY: -0.03 },
    { x: 0.33, tier: 3, z: 0.0, rotY: 0.03 },
  ];

  // Special clean layouts for small/exact counts
  let chosen: Array<{ x: number; tier: number; z: number; rotY: number }>;
  if (n === 1) {
    chosen = [{ x: 0, tier: 0, z: 0.01, rotY: 0.06 }];
  } else if (n === 3) {
    chosen = [
      { x: -0.34, tier: 0, z: 0.04, rotY: 0.07 },
      { x: 0.34, tier: 0, z: -0.03, rotY: -0.06 },
      { x: 0.0, tier: 1, z: 0.01, rotY: 0.03 },
    ];
  } else if (n === 5) {
    chosen = [
      { x: -0.34, tier: 0, z: 0.04, rotY: 0.07 },
      { x: 0.34, tier: 0, z: -0.03, rotY: -0.06 },
      { x: -0.32, tier: 1, z: 0.02, rotY: -0.04 },
      { x: 0.32, tier: 1, z: -0.02, rotY: 0.05 },
      { x: 0.0, tier: 2, z: 0.01, rotY: 0.04 },
    ];
  } else if (n <= 6) {
    chosen = slots2Col.slice(0, n);
  } else if (n <= 12) {
    // 2×2 footprint × up to 3 tiers for larger stacks (7..12 bundles)
    const grid4: Array<{ x: number; tier: number; z: number; rotY: number }> = [];
    const cols: Array<[number, number, number]> = [
      [-0.34, 0.19, 0.05],
      [0.34, 0.18, -0.05],
      [-0.33, -0.18, -0.04],
      [0.33, -0.19, 0.04],
    ];
    for (let i = 0; i < n; i++) {
      const tier = Math.floor(i / 4);
      const [cx, cz, cr] = cols[i % 4]!;
      grid4.push({ x: cx, tier, z: cz, rotY: tier % 2 === 0 ? cr : -cr });
    }
    chosen = grid4;
  } else {
    chosen = slots2Col.slice(0, 6);
  }

  return chosen.map((s, i) => ({
    pos: [s.x, baseY + s.tier * stepY, s.z],
    rotY: s.rotY,
    delay: Math.min(1.05, i * 0.14),
    heightScale,
  }));
}

/**
 * Computes exact bundle count, 3D stack layout, and bank-strap label aligned to the script's amount.
 * Standard bank currency strap = 100 banknotes of `denomination`.
 */
export function computeCashStackLayout(opts: {
  currency?: string;
  denomination?: string;
  amount?: number;
}): CashStackLayout {
  const currency = (opts.currency ?? "$").trim() || "$";
  const denomination = (opts.denomination ?? defaultDenomForCurrency(currency)).trim();
  const denomNum = Math.max(1, Number(denomination.replace(/,/g, "")) || Number(defaultDenomForCurrency(currency)));

  let bundleCount = 4;
  let bundleValue = denomNum * 100;
  let heightScale = 1;
  let strapLabel = `${currency}${denomination}`;

  if (opts.amount && Number.isFinite(opts.amount) && opts.amount > 0) {
    const standardBundle = denomNum * 100; // 100 notes per standard bank strap
    const rawBundles = opts.amount / standardBundle;

    if (rawBundles < 1) {
      // Partial single bundle (e.g. $500 of $100 bills = 5 bills)
      bundleCount = 1;
      bundleValue = opts.amount;
      heightScale = Math.max(0.45, Math.min(0.95, 0.4 + rawBundles * 0.6));
      strapLabel = formatCompactCurrency(currency, opts.amount);
    } else if (rawBundles <= 12) {
      // Exact standard 100-bill bundles (e.g. ₱400,000 / ₱100,000 = 4 bundles labeled "₱100K")
      bundleCount = Math.max(1, Math.round(rawBundles));
      bundleValue = opts.amount / bundleCount;
      strapLabel = formatCompactCurrency(currency, bundleValue);
    } else {
      // Very large amount (e.g. $1,000,000 -> 10 bundles of $100K, or $50M -> 10 bundles of $5M)
      const candidates = [10, 8, 12, 6, 5];
      bundleCount = candidates.find(c => Number.isInteger(opts.amount! / c)) ?? 10;
      bundleValue = opts.amount / bundleCount;
      strapLabel = formatCompactCurrency(currency, bundleValue);
    }
  }

  const bundles = buildBundlePositions(bundleCount, heightScale);
  const top = bundles[bundles.length - 1]!;
  const topBillPos: [number, number, number] = [
    top.pos[0] + 0.02,
    top.pos[1] + (0.155 * heightScale) / 2 + 0.012,
    top.pos[2] + 0.02,
  ];
  const topBillDelay = top.delay + 0.22;

  return {
    bundles,
    strapLabel,
    denomination,
    bundleCount,
    bundleValue,
    topBillPos,
    topBillDelay,
  };
}
