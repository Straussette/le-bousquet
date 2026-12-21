import { todayISO } from './dates';
import type { Expense, Frequency, ISODate, RecurringCharge } from './types';

export const FREQUENCY_MONTHS: Record<Frequency, number> = {
  mensuel: 1, bimestriel: 2, trimestriel: 3, semestriel: 6, annuel: 12,
};

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  mensuel: 'Tous les mois',
  bimestriel: 'Tous les deux mois',
  trimestriel: 'Tous les trois mois',
  semestriel: 'Tous les six mois',
  annuel: 'Tous les ans',
};

export function addMonths(d: ISODate, n: number): ISODate {
  const [y, m] = d.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`;
}

export interface Period {
  start: ISODate;
  end: ISODate; // exclusive
}

/** Periods of a charge that have started on or before today, oldest first, at most `limit` (most recent). */
export function chargePeriods(c: RecurringCharge, today: ISODate = todayISO(), limit = 12): Period[] {
  const step = FREQUENCY_MONTHS[c.frequency];
  const out: Period[] = [];
  for (let start = c.first_period; start <= today; start = addMonths(start, step)) {
    out.push({ start, end: addMonths(start, step) });
  }
  return out.slice(-limit);
}

export interface DueBill {
  charge: RecurringCharge;
  period: Period;
}

/**
 * Bills not entered yet: periods of active charges that are over (the bill usually arrives
 * after the period) or under way, within the last year, with no expense linked to them.
 */
export function dueBills(charges: RecurringCharge[], expenses: Expense[], today: ISODate = todayISO()): DueBill[] {
  const entered = new Set(expenses.filter((e) => e.recurring_id).map((e) => `${e.recurring_id}|${e.recurring_period}`));
  const horizon = addMonths(today.slice(0, 7) + '-01', -12);
  const out: DueBill[] = [];
  for (const c of charges.filter((x) => x.active)) {
    for (const p of chargePeriods(c, today)) {
      if (p.start >= horizon && !entered.has(`${c.id}|${p.start}`)) out.push({ charge: c, period: p });
    }
  }
  return out.sort((a, b) => a.period.start.localeCompare(b.period.start) || a.charge.label.localeCompare(b.charge.label));
}
