import { addDays, monthOf, todayISO } from '../domain/dates';
import { addMonths } from '../domain/recurring';
import type { ExpenseFile, GuideItem, GuideSettings, HikeMap, HouseDocument, Photo, PublicGuide, RecurringCharge, Role } from '../domain/types';
import { demoHikeNames, demoHikes } from './demo-hikes';
import type { DocumentMeta, HouseData, New, NewPhoto, PhotoSize, Store } from './store';
import { documentPath, newId, photoPath } from './store';

const STORAGE = 'le-bousquet-demo-v1';

function seed(): HouseData {
  return withPreviewGuide(baseSeed());
}

function baseSeed(): HouseData {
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
      { id: 's4', member_id: 'claire', arrival: addDays(month, 18), departure: addDays(month, 25), people: 4, note: 'Réservé par des amis d’amis',
        created_by: 'claire', kind: 'location', guest_name: 'Famille Martin', rental_key_id: 'k3' },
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
      { id: 'e5', label: 'Loyer Famille Martin', amount_cents: 84000, spent_on: addDays(month, 18), category: 'location', paid_by: 'claire',
        split_mode: 'key', key_id: 'k3', period_start: null, period_end: null, participants: [], created_by: 'claire',
        recurring_id: null, recurring_period: null, is_income: true, stay_id: 's4' },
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
    guide: {
      settings: {
        intro: 'Bienvenue au Bousquet ! Voici tout ce qu’il faut pour arriver, vous installer et profiter du coin. (Texte d’exemple de la démo.)',
        address: 'Lieu-dit, commune (exemple)',
        latitude: null, longitude: null,
        access: 'Exemple : après le panneau du hameau, prendre le chemin à gauche ; se garer devant la grange.',
        share_token: '33333333-3333-4333-8333-333333333333',
      },
      items: [
        { id: 'g1', kind: 'info', category: 'arrivee', title: 'Les clés', body: 'Exemple : à qui demander les clés, où les laisser en partant, et un numéro à appeler.', url: '', position: 1 },
        { id: 'g2', kind: 'info', category: 'piece_de_vie', title: 'Wi-Fi', body: 'Exemple : où trouver le code de la box.', url: '', position: 2 },
        { id: 'g8', kind: 'info', category: 'piece_de_vie', title: 'Deux interrupteurs à chaque entrée', body: 'Exemple : l’un pour l’intérieur, l’autre pour l’extérieur. Vérifier que l’éclairage extérieur est éteint.', url: '', position: 3, important: true },
        { id: 'g3', kind: 'info', category: 'dechets', title: 'Poubelles et tri', body: 'Exemple : où emporter les sacs, où vider le verre et les papiers.', url: '', position: 4 },
        { id: 'g9', kind: 'info', category: 'depart', title: 'Retirer les draps', body: 'Exemple : les laver et refaire le lit si la météo le permet.', url: '', position: 5 },
        { id: 'g10', kind: 'info', category: 'depart', title: 'Éteindre les sèche-serviettes', body: '', url: '', position: 6, important: true },
        { id: 'g11', kind: 'info', category: 'depart', title: 'Rendre les clés', body: '', url: '', position: 7 },
        { id: 'g4', kind: 'info', category: 'urgences', title: 'Numéros d’urgence', body: 'Urgences : 112. Samu : 15. Pompiers : 18.', url: '', position: 8 },
        { id: 'g12', kind: 'info', category: 'piece_de_vie', title: 'Code du Wi-Fi', body: 'Exemple d’info pour la famille seulement : le code est noté sous la box.', url: '', position: 9, family_only: true, created_by: 'claire' },
        { id: 'g5', kind: 'reco', category: 'balade', title: 'Point de vue sur la Dordogne', body: 'Exemple de recommandation : la vue sur les gorges.', url: '', position: 1 },
        { id: 'g6', kind: 'reco', category: 'balade', title: 'Cascade de Redenat', body: 'Exemple de recommandation : à compléter par la famille.', url: '', position: 2 },
        { id: 'g7', kind: 'reco', category: 'marche', title: 'Marché du coin', body: 'Exemple : jour et lieu du marché.', url: '', position: 3 },
        { id: 'g13', kind: 'reco', category: 'manger', title: 'L’auberge du village', body: 'Exemple de bon plan : cuisine du coin, terrasse. Réserver le week-end.', url: '', position: 4,
          phone: '05 00 00 00 05', address: 'Le bourg, commune (exemple)', created_by: 'lea' },
        { id: 'g14', kind: 'reco', category: 'enfants', title: 'Ferme pédagogique', body: 'Exemple : les enfants nourrissent les animaux. Ouvert l’été.', url: '', position: 5,
          phone: '06 00 00 00 06', address: '', created_by: 'tom', family_only: true },
      ],
    },
    photos: [
      demoPhoto('ph1', addDays(month, 3), 'claire', 'Premier feu de la saison'),
      demoPhoto('ph2', addDays(month, 8), 'lea', 'Partie de baby-foot au grenier'),
      demoPhoto('ph3', addDays(month, 11), 'lea', ''),
      demoPhoto('ph4', addDays(month, -25), 'anne', 'Les gorges en automne', 'demo-2'),
    ],
    photoComments: [
      { id: 'pc1', photo_id: 'ph1', member_id: 'lea', body: 'On s’est bien réchauffés ce soir-là !', created_at: `${addDays(month, 3)}T20:00:00Z` },
      { id: 'pc2', photo_id: 'ph1', member_id: 'claire', body: 'Il faudra rentrer du bois pour la prochaine fois.', created_at: `${addDays(month, 4)}T09:00:00Z` },
    ],
    hikeNames: demoHikeNames(),
  };
}

const demoPhoto = (id: string, taken_on: string, by: string, caption: string, hike_id: string | null = null): Photo =>
  ({ id, caption, taken_on, width: 1200, height: 900, size_bytes: 0, created_by: by, created_at: `${taken_on}T12:00:00Z`, hike_id });

/** A drawn landscape standing in for the sample photos (no real picture in the repository). */
function sampleImage(id: string): string {
  const hues = [28, 95, 200, 140, 15, 260];
  const h = hues[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % hues.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h},55%,78%)"/><stop offset="1" stop-color="hsl(${h + 30},45%,90%)"/></linearGradient></defs>
<rect width="1200" height="900" fill="url(#s)"/><circle cx="930" cy="220" r="90" fill="hsl(45,90%,70%)"/>
<path d="M0 620 L260 420 L470 560 L720 360 L1000 560 L1200 450 L1200 900 L0 900Z" fill="hsl(${h + 60},30%,45%)"/>
<path d="M0 760 Q300 650 600 740 T1200 700 L1200 900 L0 900Z" fill="hsl(${h + 80},35%,32%)"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * A preview build may carry a real guide (VITE_DEMO_GUIDE, JSON { settings, items }) given at build
 * time from outside the repository, so the family can review their own text in the demo.
 */
function withPreviewGuide(data: HouseData): HouseData {
  const raw = import.meta.env.VITE_DEMO_GUIDE as string | undefined;
  if (!raw) return data;
  try {
    const g = JSON.parse(raw) as { settings?: Partial<GuideSettings>; items?: Omit<GuideItem, 'id'>[] };
    const recos = data.guide.items.filter((i) => i.kind === 'reco');
    return {
      ...data,
      guide: {
        settings: { ...data.guide.settings, latitude: null, longitude: null, access: '', ...g.settings },
        items: [...(g.items ?? []).map((i, n) => ({ ...i, id: `p${n}` })), ...recos],
      },
    };
  } catch {
    return data;
  }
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
    this.data.guide ??= fresh.guide;
    this.data.photos ??= fresh.photos;
    this.data.photoComments ??= fresh.photoComments;
    this.data.hikeNames = fresh.hikeNames;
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
  async saveGuideSettings(g: Omit<GuideSettings, 'share_token'>) {
    this.data.guide.settings = { ...this.data.guide.settings, ...g };
    this.persist();
  }
  async saveGuideItem(i: Parameters<Store['saveGuideItem']>[0]) {
    const before = this.data.guide.items.find((x) => x.id === i.id);
    this.data.guide.items = this.upsert<GuideItem>(this.data.guide.items, { ...i, created_by: before ? before.created_by ?? null : this.me() });
    this.persist();
  }
  async deleteGuideItem(id: string) {
    this.data.guide.items = this.data.guide.items.filter((i) => i.id !== id);
    this.persist();
  }
  async setGuideLink(on: boolean) {
    this.data.guide.settings.share_token = on ? newId() : null;
    this.persist();
  }
  async publicGuide(token: string): Promise<PublicGuide | null> {
    const { share_token, ...rest } = this.data.guide.settings;
    if (!share_token || share_token !== token) return null;
    // Like the database: family-only entries and who added what never reach guests.
    const items = this.data.guide.items.filter((i) => !i.family_only).map(({ created_by: _by, family_only: _f, ...i }) => i);
    return structuredClone({ ...rest, items });
  }
  async hikes(): Promise<HikeMap> {
    return demoHikes();
  }
  async publicHikes(token: string): Promise<HikeMap | null> {
    const { share_token } = this.data.guide.settings;
    return share_token && share_token === token ? demoHikes() : null;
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
  async addPhoto({ photo, thumb, ...meta }: NewPhoto) {
    const id = newId();
    demoFiles.set(photoPath(id, 'photo'), photo);
    demoFiles.set(photoPath(id, 'thumb'), thumb);
    this.data.photos = [...this.data.photos, { ...meta, id, size_bytes: photo.size + thumb.size, created_by: this.me(), created_at: new Date().toISOString() }];
    this.persist();
  }
  async updatePhoto(id: string, changes: Pick<Photo, 'caption' | 'taken_on' | 'hike_id'>) {
    this.data.photos = this.data.photos.map((p) => (p.id === id ? { ...p, ...changes } : p));
    this.persist();
  }
  async deletePhoto(p: Photo) {
    demoFiles.delete(photoPath(p.id, 'photo'));
    demoFiles.delete(photoPath(p.id, 'thumb'));
    this.data.photos = this.data.photos.filter((x) => x.id !== p.id);
    this.data.photoComments = this.data.photoComments.filter((c) => c.photo_id !== p.id);
    this.persist();
  }
  async addPhotoComment(photoId: string, body: string) {
    this.data.photoComments = [...this.data.photoComments, { id: newId(), photo_id: photoId, member_id: this.me(), body, created_at: new Date().toISOString() }];
    this.persist();
  }
  async deletePhotoComment(id: string) {
    this.data.photoComments = this.data.photoComments.filter((c) => c.id !== id);
    this.persist();
  }
  async photoUrls(ids: string[], size: PhotoSize) {
    const out: Record<string, string> = {};
    for (const id of ids) {
      const blob = demoFiles.get(photoPath(id, size));
      // Photos added in the demo are kept in memory only; after a reload they show as a drawing.
      out[id] = blob ? URL.createObjectURL(blob) : sampleImage(id);
    }
    return out;
  }
  /** The member chosen in the demo bar. */
  private me(): string | null {
    try {
      return localStorage.getItem('le-bousquet-demo-me') ?? 'anne';
    } catch {
      return 'anne';
    }
  }
}
