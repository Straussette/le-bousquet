import { describe, expect, it } from 'vitest';
import { addMonths, chargePeriods, dueBills } from './recurring';
import type { Expense, RecurringCharge } from './types';

const edf: RecurringCharge = {
  id: 'edf', label: 'EDF', category: 'energie', frequency: 'bimestriel', first_period: '2026-01-01',
  key_id: 'kp', usual_payer: 'anne', usual_amount_cents: 9000, active: true,
};
const internet: RecurringCharge = { ...edf, id: 'net', label: 'Internet', frequency: 'mensuel', first_period: '2026-09-01' };
const bill = (recurring_id: string, recurring_period: string): Expense => ({
  id: `${recurring_id}-${recurring_period}`, label: 'x', amount_cents: 1, spent_on: recurring_period, category: 'autre',
  paid_by: 'anne', split_mode: 'key', key_id: 'kp', period_start: null, period_end: null, participants: [],
  created_by: null, recurring_id, recurring_period,
});

describe('recurring charges', () => {
  it('adds months across years', () => {
    expect(addMonths('2026-11-01', 2)).toBe('2027-01-01');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-01');
  });

  it('lists the periods started by today', () => {
    expect(chargePeriods(edf, '2026-06-10').map((p) => `${p.start}>${p.end}`))
      .toEqual(['2026-01-01>2026-03-01', '2026-03-01>2026-05-01', '2026-05-01>2026-07-01']);
  });

  it('lists the bills not entered yet, with variable amounts left to the bill', () => {
    const due = dueBills([edf, internet], [bill('edf', '2026-01-01'), bill('net', '2026-10-01')], '2026-11-26');
    expect(due.map((d) => `${d.charge.id} ${d.period.start}`)).toEqual([
      'edf 2026-03-01', 'edf 2026-05-01', 'edf 2026-07-01', 'edf 2026-09-01', 'net 2026-09-01', 'edf 2026-11-01', 'net 2026-11-01',
    ]);
  });

  it('ignores inactive charges and periods older than a year', () => {
    expect(dueBills([{ ...edf, active: false }], [], '2026-11-26')).toEqual([]);
    const old = dueBills([{ ...edf, first_period: '2024-01-01', frequency: 'annuel' }], [], '2026-11-26');
    expect(old.map((d) => d.period.start)).toEqual(['2026-01-01']);
  });
});
