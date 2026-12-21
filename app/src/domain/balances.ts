import { splitExpense } from './split';
import type { Expense, Member, Settlement, SplitKey, Stay } from './types';

export interface Balances {
  /** Positive: the member is owed money. */
  balance: Map<string, number>;
  paid: Map<string, number>;
  owed: Map<string, number>;
  /** Income (rent) the member received, and their share of all income. */
  received: Map<string, number>;
  credited: Map<string, number>;
  unsplit: { expense: Expense; reason: string }[];
}

const add = (m: Map<string, number>, id: string, v: number) => m.set(id, (m.get(id) ?? 0) + v);

export function computeBalances(
  members: Member[],
  expenses: Expense[],
  settlements: Settlement[],
  keys: SplitKey[],
  stays: Stay[],
): Balances {
  const balance = new Map<string, number>(members.map((m) => [m.id, 0]));
  const paid = new Map<string, number>(members.map((m) => [m.id, 0]));
  const owed = new Map<string, number>(members.map((m) => [m.id, 0]));
  const received = new Map<string, number>(members.map((m) => [m.id, 0]));
  const credited = new Map<string, number>(members.map((m) => [m.id, 0]));
  const unsplit: Balances['unsplit'] = [];
  for (const e of expenses) {
    const r = splitExpense(e, keys, stays);
    if (!r.ok) {
      unsplit.push({ expense: e, reason: r.reason });
      continue;
    }
    // Income is an expense in reverse: whoever received it owes it to those it is shared with.
    const sign = e.is_income ? -1 : 1;
    add(e.is_income ? received : paid, e.paid_by, e.amount_cents);
    add(balance, e.paid_by, sign * e.amount_cents);
    for (const [id, cents] of r.shares) {
      add(e.is_income ? credited : owed, id, cents);
      add(balance, id, -sign * cents);
    }
  }
  for (const s of settlements) {
    add(balance, s.from_member, s.amount_cents);
    add(balance, s.to_member, -s.amount_cents);
  }
  return { balance, paid, owed, received, credited, unsplit };
}

export interface Transfer {
  from: string;
  to: string;
  amount_cents: number;
}

/** Transfers that bring every balance to zero: largest debtor pays largest creditor, repeatedly. */
export function suggestTransfers(balance: Map<string, number>): Transfer[] {
  const debtors = [...balance].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const creditors = [...balance].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const out: Transfer[] = [];
  const byAmount = (a: { v: number }, b: { v: number }) => b.v - a.v;
  while (debtors.length && creditors.length) {
    debtors.sort(byAmount);
    creditors.sort(byAmount);
    const d = debtors[0];
    const c = creditors[0];
    const amount = Math.min(d.v, c.v);
    out.push({ from: d.id, to: c.id, amount_cents: amount });
    d.v -= amount;
    c.v -= amount;
    if (d.v === 0) debtors.shift();
    if (c.v === 0) creditors.shift();
  }
  return out;
}
