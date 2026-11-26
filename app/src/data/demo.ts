import { addDays, monthOf, todayISO } from '../domain/dates';
import { addMonths } from '../domain/recurring';
import type { ExpenseFile, HouseDocument, RecurringCharge, Role } from '../domain/types';
import type { DocumentMeta, HouseData, New, Store } from './store';
import { documentPath, newId } from './store';

const STORAGE = 'le-bousquet-demo-v1';

function seed(): HouseData {
  const today = todayISO();
  const month = monthOf(today).start;
  const m = (id: string, display_name: string, role: 'gestionnaire' | 'utilisateur', color: string) =>
    ({ id, display_name, role, email: null, user_id: null, color });
  return {
    members: [
      m('anne', 'Anne', 'gestionnaire', '#b5651d'),
      m('claire', 'Claire', 'gestionnaire', '#5b7f4b'),
      m('pierre', 'Pierre', 'gestionnaire', '#4a6b8a'),
      m('lea', 'Léa', 'utilisateur', '#a8517a'),
      m('tom', 'Tom', 'utilisateur', '#8a7a2e'),
    ],
    stays: [
      { id: 's1', member_id: 'claire', arrival: addDays(month, 2), departure: addDays(month, 9), people: 2, note: 'On ouvre la maison', created_by: 'claire' },
      { id: 's2', member_id: 'lea', arrival: addDays(month, 7), departure: addDays(month, 14), people: 4, note: 'Avec les enfants', created_by: 'lea' },
      { id: 's3', member_id: 'anne', arrival: addDays(today, 10), departure: addDays(today, 17), people: 2, note: '', created_by: 'anne' },
    ],
    keys: [
      { id: 'k3', name: 'Les trois propriétaires', kind: 'parts', weight_by_people: false, archived: false,
        shares: [{ member_id: 'anne', weight: 1 }, { member_id: 'claire', weight: 1 }, { member_id: 'pierre', weight: 1 }] },
      { id: 'k2', name: 'Les deux sœurs', kind: 'parts', weight_by_people: false, archived: false,
        shares: [{ member_id: 'anne', weight: 1 }, { member_id: 'claire', weight: 1 }] },
      { id: 'kp', name: 'Électricité et eau (selon la présence)', kind: 'presence', weight_by_people: true, archived: false, shares: [], fallback_key_id: 'k3' },
    ],
    expenses: [
      { id: 'e1', label: 'Taxe foncière', amount_cents: 124500, spent_on: addDays(month, 1), category: 'impots', paid_by: 'pierre',
        split_mode: 'key', key_id: 'k3', period_start: null, period_end: null, participants: [], created_by: 'pierre', recurring_id: null, recurring_period: null },
      { id: 'e2', label: 'Ramonage', amount_cents: 9000, spent_on: addDays(month, 3), category: 'travaux', paid_by: 'claire',
        split_mode: 'key', key_id: 'k2', period_start: null, period_end: null, participants: [], created_by: 'claire', recurring_id: null, recurring_period: null },
      { id: 'e3', label: 'EDF', amount_cents: 18640, spent_on: addDays(month, 5), category: 'energie', paid_by: 'anne',
        split_mode: 'key', key_id: 'kp', period_start: addMonths(month, -2), period_end: month, participants: [], created_by: 'anne',
        recurring_id: 'c-edf', recurring_period: addMonths(month, -2) },
      { id: 'e4', label: 'Courses au marché de Treignac', amount_cents: 6420, spent_on: addDays(month, 8), category: 'courses', paid_by: 'lea',
        split_mode: 'equal', key_id: null, period_start: null, period_end: null,
        participants: [{ member_id: 'lea', weight: 1 }, { member_id: 'claire', weight: 1 }], created_by: 'lea',
        recurring_id: null, recurring_period: null },
    ],
    settlements: [],
    documents: [
      { id: 'd1', title: 'Avis de taxe foncière', category: 'impots', doc_date: addDays(month, 1), note: '', visibility: 'gestionnaires',
        expense_id: 'e1', storage_path: 'd1/exemple.txt', file_name: 'exemple.txt', mime_type: 'text/plain', size_bytes: 0, created_by: 'pierre' },
      { id: 'd2', title: 'Attestation d’assurance habitation', category: 'assurance', doc_date: addDays(month, -40), note: 'Contrat MAIF n° 123', visibility: 'tous',
        expense_id: null, storage_path: 'd2/exemple.txt', file_name: 'exemple.txt', mime_type: 'text/plain', size_bytes: 0, created_by: 'anne' },
    ],
    charges: [
      { id: 'c-edf', label: 'EDF', category: 'energie', frequency: 'bimestriel', first_period: addMonths(month, -4), key_id: 'kp',
        usual_payer: 'anne', usual_amount_cents: 15000, active: true },
      { id: 'c-net', label: 'Internet (box)', category: 'internet', frequency: 'mensuel', first_period: addMonths(month, -1), key_id: 'k3',
        usual_payer: 'claire', usual_amount_cents: 3999, active: true },
    ],
    files: [],
    invites: [
      { token: '11111111-1111-4111-8111-111111111111', role: 'gestionnaire', revoked: false },
      { token: '22222222-2222-4222-8222-222222222222', role: 'utilisateur', revoked: false },
    ],
  };
}

// Demo files are kept in memory only: they disappear when the page reloads.
const demoFiles = new Map<string, Blob>();

/** In-browser store with sample data, to try the app without Supabase. Everyone can do everything. */
export class DemoStore implements Store {
  readonly demo = true;
  private data: HouseData;

  constructor() {
    let saved: HouseData | null = null;
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) saved = JSON.parse(raw);
    } catch {
      saved = null;
    }
    this.data = saved ?? seed();
    const fresh = seed();
    this.data.documents ??= fresh.documents;
    this.data.charges ??= fresh.charges;
    this.data.files ??= fresh.files;
    this.data.invites ??= fresh.invites;
    this.data.expenses = this.data.expenses.map((e) => ({ ...e, recurring_id: e.recurring_id ?? null, recurring_period: e.recurring_period ?? null }));
  }

  reset() {
    this.data = seed();
    this.persist();
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(this.data));
    } catch {
      // Private mode: keep the data in memory only.
    }
  }

  private upsert<T extends { id: string }>(list: T[], item: New<T>): T[] {
    const full = { ...item, id: item.id ?? newId() } as T;
    const i = list.findIndex((x) => x.id === full.id);
    return i >= 0 ? list.map((x, j) => (j === i ? full : x)) : [...list, full];
  }

  async load() {
    return structuredClone(this.data);
  }
  async saveMember(m: Parameters<Store['saveMember']>[0]) {
    this.data.members = this.upsert(this.data.members, m);
    this.persist();
  }
  async saveStay(s: Parameters<Store['saveStay']>[0]) {
    this.data.stays = this.upsert(this.data.stays, s);
    this.persist();
  }
  async deleteStay(id: string) {
    this.data.stays = this.data.stays.filter((s) => s.id !== id);
    this.persist();
  }
  async saveKey(k: Parameters<Store['saveKey']>[0]) {
    this.data.keys = this.upsert(this.data.keys, k);
    this.persist();
  }
  async saveExpense(e: Parameters<Store['saveExpense']>[0]) {
    if (e.recurring_id && this.data.expenses.some((x) => x.id !== e.id && x.recurring_id === e.recurring_id && x.recurring_period === e.recurring_period)) {
      throw new Error('cette facture est déjà saisie');
    }
    const id = e.id ?? newId();
    this.data.expenses = this.upsert(this.data.expenses, { ...e, id });
    this.persist();
    return id;
  }
  async deleteExpense(id: string) {
    this.data.expenses = this.data.expenses.filter((e) => e.id !== id);
    this.data.files = this.data.files.filter((f) => f.expense_id !== id);
    this.persist();
  }
  async saveCharge(c: Parameters<Store['saveCharge']>[0]) {
    this.data.charges = this.upsert<RecurringCharge>(this.data.charges, c);
    this.persist();
  }
  async addExpenseFile(expenseId: string, file: File) {
    const id = newId();
    const storage_path = `${expenseId}/${documentPath(id, file.name)}`;
    demoFiles.set(storage_path, file);
    const f: ExpenseFile = { id, expense_id: expenseId, storage_path, file_name: file.name, mime_type: file.type || 'application/octet-stream', size_bytes: file.size, created_by: null };
    this.data.files = [...this.data.files, f];
    this.persist();
  }
  async deleteExpenseFile(f: ExpenseFile) {
    demoFiles.delete(f.storage_path);
    this.data.files = this.data.files.filter((x) => x.id !== f.id);
    this.persist();
  }
  async expenseFileUrl(f: ExpenseFile) {
    return this.blobUrl(f.storage_path, f.file_name);
  }
  async rotateInvite(role: Role) {
    this.data.invites = [...this.data.invites.map((i) => (i.role === role ? { ...i, revoked: true } : i)), { token: newId(), role, revoked: false }];
    this.persist();
  }
  private blobUrl(path: string, title: string) {
    const blob = demoFiles.get(path)
      ?? new Blob([`Exemple de la démo : « ${title} ».\nEn démo, les fichiers ajoutés ne sont gardés que jusqu’au rechargement de la page.`], { type: 'text/plain;charset=utf-8' });
    return URL.createObjectURL(blob);
  }
  async saveSettlement(s: Parameters<Store['saveSettlement']>[0]) {
    this.data.settlements = this.upsert(this.data.settlements, s);
    this.persist();
  }
  async deleteSettlement(id: string) {
    this.data.settlements = this.data.settlements.filter((s) => s.id !== id);
    this.persist();
  }
  async addDocument(meta: DocumentMeta, file: File) {
    const id = newId();
    const storage_path = documentPath(id, file.name);
    demoFiles.set(storage_path, file);
    const doc: HouseDocument = { ...meta, id, storage_path, file_name: file.name, mime_type: file.type || 'application/octet-stream', size_bytes: file.size, created_by: null };
    this.data.documents = [...this.data.documents, doc];
    this.persist();
  }
  async updateDocument(id: string, meta: DocumentMeta) {
    this.data.documents = this.data.documents.map((d) => (d.id === id ? { ...d, ...meta } : d));
    this.persist();
  }
  async deleteDocument(doc: HouseDocument) {
    demoFiles.delete(doc.storage_path);
    this.data.documents = this.data.documents.filter((d) => d.id !== doc.id);
    this.persist();
  }
  async documentUrl(doc: HouseDocument) {
    return this.blobUrl(doc.storage_path, doc.title);
  }
}
