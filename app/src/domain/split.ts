import { monthOf, overlapNights } from './dates';
import { allocate } from './money';
import type { Expense, ISODate, SplitKey, Stay } from './types';

export type SplitResult =
  | { ok: true; shares: Map<string, number>; weights: { id: string; weight: number }[]; note?: string }
  | { ok: false; reason: string };

/**
 * Presence weight of each member over [start, end): nights, or people × nights.
 * A rental's nights are charged to the owners, in the proportions of the rental's key.
 */
export function presenceWeights(stays: Stay[], start: ISODate, end: ISODate, byPeople: boolean, keys: SplitKey[] = []) {
  const w = new Map<string, number>();
  const add = (id: string, v: number) => w.set(id, (w.get(id) ?? 0) + v);
  for (const s of stays) {
    const n = overlapNights(s.arrival, s.departure, start, end);
    if (n <= 0) continue;
    const weight = n * (byPeople ? s.people : 1);
    if (s.kind === 'location') {
      const key = keys.find((k) => k.id === s.rental_key_id && k.kind === 'parts');
      const shares = key?.shares.filter((x) => x.weight > 0) ?? [];
      const total = shares.reduce((t, x) => t + x.weight, 0);
      if (total > 0) for (const x of shares) add(x.member_id, (weight * x.weight) / total);
      else add(s.member_id, weight); // no usable key: the manager in charge
    } else add(s.member_id, weight);
  }
  return [...w].map(([id, weight]) => ({ id, weight }));
}

export function expensePeriod(e: Pick<Expense, 'spent_on' | 'period_start' | 'period_end'>) {
  const m = monthOf(e.spent_on);
  return { start: e.period_start ?? m.start, end: e.period_end ?? m.end };
}

export function splitExpense(e: Expense, keys: SplitKey[], stays: Stay[]): SplitResult {
  let weights: { id: string; weight: number }[];
  if (e.split_mode === 'key') {
    const key = keys.find((k) => k.id === e.key_id);
    if (!key) return { ok: false, reason: 'Clé de répartition introuvable.' };
    if (key.kind === 'parts') {
      weights = key.shares.map((s) => ({ id: s.member_id, weight: s.weight }));
    } else {
      const { start, end } = expensePeriod(e);
      weights = presenceWeights(stays, start, end, key.weight_by_people, keys);
      if (weights.length === 0) {
        const fallback = keys.find((k) => k.id === key.fallback_key_id && k.kind === 'parts');
        if (!fallback) return { ok: false, reason: 'Personne n’était sur place pendant la période : choisissez une autre clé.' };
        const fw = fallback.shares.map((s) => ({ id: s.member_id, weight: s.weight })).filter((w) => w.weight > 0);
        if (fw.length === 0) return { ok: false, reason: 'Personne n’était sur place pendant la période : choisissez une autre clé.' };
        return { ok: true, shares: allocate(e.amount_cents, fw), weights: fw, note: `Personne n’est venu pendant la période : réparti selon « ${fallback.name} ».` };
      }
    }
  } else if (e.split_mode === 'equal') {
    weights = e.participants.map((p) => ({ id: p.member_id, weight: 1 }));
  } else {
    weights = e.participants.map((p) => ({ id: p.member_id, weight: p.weight }));
  }
  weights = weights.filter((w) => w.weight > 0);
  if (weights.length === 0) return { ok: false, reason: 'Personne à qui répartir la dépense.' };
  return { ok: true, shares: allocate(e.amount_cents, weights), weights };
}
