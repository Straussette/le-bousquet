// Dates are ISO day strings ('2026-07-14'). Money is in integer cents.
export type ISODate = string;
export type Role = 'gestionnaire' | 'utilisateur';

export interface Member {
  id: string;
  display_name: string;
  role: Role;
  email: string | null;
  user_id: string | null;
  color: string;
}

export interface Stay {
  id: string;
  member_id: string;
  arrival: ISODate;
  departure: ISODate; // day of departure: the night before it is the last one
  people: number;
  note: string;
  created_by: string | null;
}

export interface SplitKey {
  id: string;
  name: string;
  kind: 'parts' | 'presence';
  weight_by_people: boolean;
  archived: boolean;
  shares: { member_id: string; weight: number }[]; // used by 'parts' keys
}

export type SplitMode = 'key' | 'equal' | 'custom';

export interface Expense {
  id: string;
  label: string;
  amount_cents: number;
  spent_on: ISODate;
  category: string;
  paid_by: string;
  split_mode: SplitMode;
  key_id: string | null;
  period_start: ISODate | null; // presence keys: first night counted
  period_end: ISODate | null; // presence keys: exclusive
  participants: { member_id: string; weight: number }[]; // 'equal' and 'custom'
  created_by: string | null;
}

export interface Settlement {
  id: string;
  from_member: string;
  to_member: string;
  amount_cents: number;
  paid_on: ISODate;
  created_by: string | null;
}

export interface HouseDocument {
  id: string;
  title: string;
  category: string;
  doc_date: ISODate;
  note: string;
  visibility: 'gestionnaires' | 'tous';
  expense_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_by: string | null;
}
