import type { Expense, Member, Settlement, SplitKey, Stay } from '../domain/types';

export interface HouseData {
  members: Member[];
  stays: Stay[];
  keys: SplitKey[];
  expenses: Expense[];
  settlements: Settlement[];
}

export type New<T extends { id: string }> = Omit<T, 'id'> & { id?: string };

/** Everything the screens need from a backend. Rights are enforced by the backend (RLS). */
export interface Store {
  readonly demo: boolean;
  load(): Promise<HouseData>;
  saveMember(m: New<Member>): Promise<void>;
  saveStay(s: New<Stay>): Promise<void>;
  deleteStay(id: string): Promise<void>;
  saveKey(k: New<SplitKey>): Promise<void>;
  saveExpense(e: New<Expense>): Promise<void>;
  deleteExpense(id: string): Promise<void>;
  saveSettlement(s: New<Settlement>): Promise<void>;
  deleteSettlement(id: string): Promise<void>;
}

export const newId = () => crypto.randomUUID();
