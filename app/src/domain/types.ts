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
  kind?: 'famille' | 'location'; // default 'famille'
  guest_name?: string; // tenants' name, for a rental
  rental_key_id?: string | null; // rental: fixed-share key charged for the tenants' presence
}

export interface SplitKey {
  id: string;
  name: string;
  kind: 'parts' | 'presence';
  weight_by_people: boolean;
  archived: boolean;
  shares: { member_id: string; weight: number }[]; // used by 'parts' keys
  fallback_key_id?: string | null; // presence keys: fixed-share key used when nobody came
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
  recurring_id: string | null; // bill of a recurring charge
  recurring_period: ISODate | null; // first day of the period the bill covers
  is_income?: boolean; // money received (rent): credited to members through the split
  stay_id?: string | null; // the rental it comes from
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

export type Frequency = 'mensuel' | 'bimestriel' | 'trimestriel' | 'semestriel' | 'annuel';

export interface RecurringCharge {
  id: string;
  label: string;
  category: string;
  frequency: Frequency;
  first_period: ISODate; // first day of a month
  key_id: string;
  usual_payer: string | null;
  usual_amount_cents: number | null;
  active: boolean;
}

export interface ExpenseFile {
  id: string;
  expense_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_by: string | null;
}

export interface Invite {
  token: string;
  role: Role;
  revoked: boolean;
}

export interface GuideSettings {
  intro: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  access: string;
  share_token: string | null;
}

export interface GuideItem {
  id: string;
  kind: 'info' | 'reco';
  category: string;
  title: string;
  body: string;
  url: string;
  position: number;
  important?: boolean; // shown highlighted
  family_only?: boolean; // for members only: never in the guests' link
  phone?: string; // tips and contacts: a number to call
  address?: string; // tips: where it is, for directions
  created_by?: string | null; // member who added it (members only)
}

/** What a guest receives: no share token. */
export type PublicGuide = Omit<GuideSettings, 'share_token'> & { items: GuideItem[] };

/** A photo of the shared album. Files: '<id>/photo.jpg' and '<id>/thumb.jpg' in the 'photos' bucket. */
export interface Photo {
  id: string;
  caption: string;
  taken_on: ISODate;
  width: number;
  height: number;
  size_bytes: number;
  created_by: string | null;
  created_at: string;
  hike_id?: string | null; // the hike it was taken on, if any
}

/** A member's comment under a photo of the album. No editing: removed and written again. */
export interface PhotoComment {
  id: string;
  photo_id: string;
  member_id: string | null;
  body: string;
  created_at: string;
}

export type LatLon = readonly [lat: number, lon: number];

/** A loop from the house. The track holds [latitude, longitude, elevation in metres]. */
export interface Hike {
  id: string;
  name: string;
  description: string;
  warning: string; // a danger to read before leaving; '' if none
  distance_m: number;
  climb_m: number;
  duration_min: number;
  trail_min?: number | null; // running time given by someone who ran it; estimated if absent
  path_percent: number; // share off tarmac roads
  track: [number, number, number][];
  position: number;
}

export interface HikeMap {
  hikes: Hike[];
  /** Paths the family has walked several times, even missing from official maps. */
  paths: [number, number][][];
}
