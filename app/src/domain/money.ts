/**
 * Splits amountCents proportionally to weights, in whole cents.
 * Leftover cents go to the largest remainders (ties: larger weight, then input order),
 * so the parts always add up to the amount.
 */
export function allocate(amountCents: number, weights: { id: string; weight: number }[]): Map<string, number> {
  const positive = weights.filter((w) => w.weight > 0);
  const total = positive.reduce((s, w) => s + w.weight, 0);
  const result = new Map<string, number>();
  if (total <= 0) return result;
  const rows = positive.map((w, i) => {
    const exact = (amountCents * w.weight) / total;
    const floor = Math.floor(exact);
    return { id: w.id, weight: w.weight, floor, rest: exact - floor, i };
  });
  let left = amountCents - rows.reduce((s, r) => s + r.floor, 0);
  const order = [...rows].sort((a, b) => b.rest - a.rest || b.weight - a.weight || a.i - b.i);
  for (const r of order) {
    if (left <= 0) break;
    r.floor += 1;
    left -= 1;
  }
  for (const r of rows) result.set(r.id, (result.get(r.id) ?? 0) + r.floor);
  return result;
}

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

export function formatEuros(cents: number): string {
  return euro.format(cents / 100);
}

/** Parses '12', '12,5', '12.50', '1 234,56 €' into cents. Returns null if invalid or not positive. */
export function parseEuros(input: string): number | null {
  const clean = input.replace(/[\s €]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const cents = Math.round(parseFloat(clean) * 100);
  return cents > 0 ? cents : null;
}
