import { describe, expect, it } from 'vitest';
import { computeBalances, suggestTransfers } from './balances';
import { monthOf, nights, overlapNights } from './dates';
import { allocate, parseEuros } from './money';
import { presenceWeights, splitExpense } from './split';
import type { Expense, Member, SplitKey, Stay } from './types';

const member = (id: string): Member => ({ id, display_name: id, role: 'gestionnaire', email: null, user_id: null, color: '#000' });
const stay = (member_id: string, arrival: string, departure: string, people = 1): Stay =>
  ({ id: `${member_id}-${arrival}`, member_id, arrival, departure, people, note: '', created_by: null });
const expense = (p: Partial<Expense>): Expense => ({
  id: 'e', label: 'x', amount_cents: 1000, spent_on: '2026-07-15', category: 'autre', paid_by: 'anne',
  split_mode: 'equal', key_id: null, period_start: null, period_end: null, participants: [], created_by: null, recurring_id: null, recurring_period: null, ...p,
});

const troisProprios: SplitKey = {
  id: 'k3', name: 'Les trois propriétaires', kind: 'parts', weight_by_people: false, archived: false,
  shares: [{ member_id: 'anne', weight: 1 }, { member_id: 'claire', weight: 1 }, { member_id: 'pierre', weight: 1 }],
};
const deuxSoeurs: SplitKey = {
  id: 'k2', name: 'Les deux sœurs', kind: 'parts', weight_by_people: false, archived: false,
  shares: [{ member_id: 'anne', weight: 1 }, { member_id: 'claire', weight: 1 }],
};
const presence: SplitKey = { id: 'kp', name: 'Électricité et eau', kind: 'presence', weight_by_people: true, archived: false, shares: [] };
const presenceNights: SplitKey = { ...presence, id: 'kn', weight_by_people: false };
const keys = [troisProprios, deuxSoeurs, presence, presenceNights];

describe('dates', () => {
  it('counts nights between arrival and departure', () => {
    expect(nights('2026-07-01', '2026-07-08')).toBe(7);
    expect(nights('2026-12-30', '2027-01-02')).toBe(3);
  });
  it('counts nights inside a period', () => {
    expect(overlapNights('2026-06-28', '2026-07-03', '2026-07-01', '2026-08-01')).toBe(2);
    expect(overlapNights('2026-07-30', '2026-08-04', '2026-07-01', '2026-08-01')).toBe(2);
    expect(overlapNights('2026-08-01', '2026-08-04', '2026-07-01', '2026-08-01')).toBe(0);
  });
  it('gives the month of a day', () => {
    expect(monthOf('2026-12-15')).toEqual({ start: '2026-12-01', end: '2027-01-01' });
  });
});

describe('allocate', () => {
  it('splits exactly, leftover cents to largest remainders', () => {
    const r = allocate(10000, [{ id: 'a', weight: 1 }, { id: 'b', weight: 1 }, { id: 'c', weight: 1 }]);
    expect([...r.values()].reduce((a, b) => a + b)).toBe(10000);
    expect(r.get('a')).toBe(3334);
    expect(r.get('b')).toBe(3333);
  });
  it('respects weights', () => {
    const r = allocate(900, [{ id: 'a', weight: 2 }, { id: 'b', weight: 1 }]);
    expect(r.get('a')).toBe(600);
    expect(r.get('b')).toBe(300);
  });
  it('gives the leftover to the larger weight on ties', () => {
    const r = allocate(1, [{ id: 'a', weight: 1 }, { id: 'b', weight: 1 }]);
    expect(r.get('a')).toBe(1);
    expect(r.get('b')).toBe(0);
  });
});

describe('parseEuros', () => {
  it('reads French amounts', () => {
    expect(parseEuros('12,50')).toBe(1250);
    expect(parseEuros('1 234,5 €')).toBe(123450);
    expect(parseEuros('0')).toBeNull();
    expect(parseEuros('abc')).toBeNull();
    expect(parseEuros('1,234')).toBeNull();
  });
});

describe('splitExpense', () => {
  const stays = [stay('lea', '2026-07-01', '2026-07-11', 3), stay('anne', '2026-07-20', '2026-07-25', 2)];

  it('uses fixed-share keys: thirds or halves', () => {
    const t = splitExpense(expense({ split_mode: 'key', key_id: 'k3', amount_cents: 120000 }), keys, []);
    expect(t.ok && [...t.shares.values()]).toEqual([40000, 40000, 40000]);
    const h = splitExpense(expense({ split_mode: 'key', key_id: 'k2', amount_cents: 120000 }), keys, []);
    expect(h.ok && Object.fromEntries(h.shares)).toEqual({ anne: 60000, claire: 60000 });
  });

  it('splits by presence in person-nights over the month of the expense', () => {
    // Léa: 10 nights × 3 = 30, Anne: 5 × 2 = 10.
    const r = splitExpense(expense({ split_mode: 'key', key_id: 'kp', amount_cents: 20000 }), keys, stays);
    expect(r.ok && Object.fromEntries(r.shares)).toEqual({ lea: 15000, anne: 5000 });
  });

  it('can count nights only', () => {
    const r = splitExpense(expense({ split_mode: 'key', key_id: 'kn', amount_cents: 15000 }), keys, stays);
    expect(r.ok && Object.fromEntries(r.shares)).toEqual({ lea: 10000, anne: 5000 });
  });

  it('uses an explicit period', () => {
    const r = splitExpense(
      expense({ split_mode: 'key', key_id: 'kp', period_start: '2026-07-15', period_end: '2026-08-01' }),
      keys, stays,
    );
    expect(r.ok && Object.fromEntries(r.shares)).toEqual({ anne: 1000 });
  });

  it('refuses a presence split when nobody came', () => {
    const r = splitExpense(expense({ split_mode: 'key', key_id: 'kp', spent_on: '2026-02-10' }), keys, stays);
    expect(r.ok).toBe(false);
  });

  it('falls back to a fixed-share key when nobody came', () => {
    const withFallback = { ...presence, id: 'kf', fallback_key_id: 'k2' };
    const r = splitExpense(expense({ split_mode: 'key', key_id: 'kf', spent_on: '2026-02-10', amount_cents: 3000 }), [...keys, withFallback], stays);
    expect(r.ok && Object.fromEntries(r.shares)).toEqual({ anne: 1500, claire: 1500 });
    expect(r.ok && r.note).toContain('Les deux sœurs');
  });

  it('splits equally among chosen members, or by custom parts', () => {
    const eq = splitExpense(expense({ participants: [{ member_id: 'anne', weight: 5 }, { member_id: 'lea', weight: 1 }] }), keys, []);
    expect(eq.ok && Object.fromEntries(eq.shares)).toEqual({ anne: 500, lea: 500 });
    const c = splitExpense(expense({ split_mode: 'custom', amount_cents: 900, participants: [{ member_id: 'anne', weight: 2 }, { member_id: 'lea', weight: 1 }] }), keys, []);
    expect(c.ok && Object.fromEntries(c.shares)).toEqual({ anne: 600, lea: 300 });
  });

  it('weights several stays of the same member together', () => {
    const w = presenceWeights([stay('lea', '2026-07-01', '2026-07-03'), stay('lea', '2026-07-10', '2026-07-11', 2)], '2026-07-01', '2026-08-01', true);
    expect(w).toEqual([{ id: 'lea', weight: 4 }]);
  });
});

describe('rentals', () => {
  const rental = { ...stay('anne', '2026-07-20', '2026-07-27', 4), kind: 'location' as const, rental_key_id: 'k3', guest_name: 'Dupont' };

  it('charges the tenants’ presence to the owners through the rental key', () => {
    // Léa: 5 nights × 3 = 15. Rental: 7 nights × 4 = 28, a third each to Anne, Claire, Pierre.
    const w = presenceWeights([stay('lea', '2026-07-01', '2026-07-06', 3), rental], '2026-07-01', '2026-08-01', true, keys);
    expect(Object.fromEntries(w.map((x) => [x.id, x.weight]))).toEqual({ lea: 15, anne: 28 / 3, claire: 28 / 3, pierre: 28 / 3 });
    const r = splitExpense(expense({ split_mode: 'key', key_id: 'kp', amount_cents: 4300 }), keys, [stay('lea', '2026-07-01', '2026-07-06', 3), rental]);
    expect(r.ok && [...r.shares.values()].reduce((a, b) => a + b)).toBe(4300);
    expect(r.ok && r.shares.get('lea')).toBe(1500);
  });

  it('credits rent to the owners: whoever received it owes their shares', () => {
    const members = ['anne', 'claire', 'pierre', 'lea'].map(member);
    const rent = expense({ id: 'r', is_income: true, paid_by: 'anne', split_mode: 'key', key_id: 'k3', amount_cents: 90000 });
    const b = computeBalances(members, [rent], [], keys, []);
    expect(Object.fromEntries(b.balance)).toEqual({ anne: -60000, claire: 30000, pierre: 30000, lea: 0 });
    expect(b.received.get('anne')).toBe(90000);
    expect(b.credited.get('claire')).toBe(30000);
    expect(b.paid.get('anne')).toBe(0);
  });
});

describe('balances and transfers', () => {
  const members = ['anne', 'claire', 'pierre', 'lea'].map(member);

  it('nets payments, shares and settlements', () => {
    const expenses = [
      expense({ id: '1', paid_by: 'pierre', split_mode: 'key', key_id: 'k3', amount_cents: 90000 }),
      expense({ id: '2', paid_by: 'lea', amount_cents: 6000, participants: [{ member_id: 'anne', weight: 1 }, { member_id: 'lea', weight: 1 }] }),
      expense({ id: '3', paid_by: 'anne', split_mode: 'key', key_id: 'kp', spent_on: '2026-02-01' }),
    ];
    const settlements = [{ id: 's', from_member: 'anne', to_member: 'pierre', amount_cents: 10000, paid_on: '2026-08-01', created_by: null }];
    const b = computeBalances(members, expenses, settlements, keys, []);
    expect(Object.fromEntries(b.balance)).toEqual({ anne: -33000 + 10000, claire: -30000, pierre: 60000 - 10000, lea: 3000 });
    expect(b.unsplit.map((u) => u.expense.id)).toEqual(['3']);
    expect([...b.balance.values()].reduce((a, c) => a + c)).toBe(0);
  });

  it('suggests few transfers that zero everything', () => {
    const balance = new Map([['anne', -23000], ['claire', -30000], ['pierre', 50000], ['lea', 3000]]);
    const t = suggestTransfers(balance);
    expect(t.length).toBeLessThanOrEqual(3);
    const after = new Map(balance);
    for (const x of t) {
      after.set(x.from, after.get(x.from)! + x.amount_cents);
      after.set(x.to, after.get(x.to)! - x.amount_cents);
    }
    expect([...after.values()].every((v) => v === 0)).toBe(true);
  });
});
