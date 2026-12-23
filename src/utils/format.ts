/**
 * Formats internal Monopoly currency units into compact Vietnamese display.
 * Scale: 1 internal unit = 100,000 VND (so 10 units = 1Tr, 1500 units = 150Tr).
 */
export function formatMoney(units: number): string {
  const abs = Math.abs(units);
  const sign = units < 0 ? '-' : '';
  if (abs === 0) return '0Tr';
  if (abs < 10) {
    return `${sign}${Math.round(abs * 100)}K`;
  }
  const millions = abs / 10;
  const formatted = Number.isInteger(millions)
    ? millions.toString()
    : millions.toFixed(1).replace('.', ',');
  return `${sign}${formatted}Tr`;
}

export function formatMoneyFull(units: number): string {
  const vnd = Math.round(units * 100_000);
  return `${vnd.toLocaleString('vi-VN')} ₫`;
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
