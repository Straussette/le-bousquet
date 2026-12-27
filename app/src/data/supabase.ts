import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Expense, ExpenseFile, GuideItem, GuideSettings, Hike, HikeMap, HouseDocument, Photo, PublicGuide, RecurringCharge, Role, SplitKey } from '../domain/types';
import type { DocumentMeta, HouseData, New, NewPhoto, PhotoSize, Store } from './store';
import { documentPath, newId, photoPath } from './store';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// PKCE: the e-mail link comes back with ?code=…, which leaves the app's #/ routes alone.
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey, { auth: { flowType: 'pkce' } }) : null;

/** Insert when the row is new, update otherwise: RLS has separate insert and update rules. */
async function put(db: SupabaseClient, table: string, row: Record<string, unknown> & { id?: string }): Promise<string> {
  if (row.id) {
    const { id, ...rest } = row;
    check(await db.from(table).update(rest).eq('id', id));
    return id;
  }
  const id = newId();
  check(await db.from(table).insert({ ...row, id }));
  return id;
}

function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export class SupabaseStore implements Store {
  readonly demo = false;
  constructor(private db: SupabaseClient) {}

  async load(): Promise<HouseData> {
    const [members, stays, keys, expenses, settlements, documents, charges, files, invites, guideSettings, guideItems, photos, photoComments, hikeNames] = await Promise.all([
      this.db.from('members').select('id, display_name, role, email, user_id, color').order('created_at'),
      this.db.from('stays').select('*').order('arrival'),
      this.db.from('split_keys').select('*, shares:split_key_shares(member_id, weight)').order('created_at'),
      this.db.from('expenses').select('*, participants:expense_participants(member_id, weight)').order('spent_on', { ascending: false }),
      this.db.from('settlements').select('*').order('paid_on', { ascending: false }),
      this.db.from('documents').select('*').order('doc_date', { ascending: false }),
      this.db.from('recurring_charges').select('*').order('created_at'),
      this.db.from('expense_files').select('*').order('created_at'),
      this.db.from('invites').select('token, role, revoked').eq('revoked', false),
      this.db.from('guide_settings').select('intro, address, latitude, longitude, access, share_token').maybeSingle(),
      this.db.from('guide_items').select('*').order('position'),
      this.db.from('photos').select('*').order('taken_on', { ascending: false }),
      this.db.from('photo_comments').select('*').order('created_at'),
      this.db.from('hikes').select('id, name').order('position'),
    ]);
    const num = <T extends { weight: unknown }>(xs: T[]) => xs.map((x) => ({ ...x, weight: Number(x.weight) }));
    return {
      members: check(members),
      stays: check(stays),
      keys: (check(keys) as SplitKey[]).map((k) => ({ ...k, fallback_key_id: k.fallback_key_id ?? null, shares: num(k.shares) })),
      expenses: (check(expenses) as Expense[]).map((e) => ({ ...e, amount_cents: Number(e.amount_cents), participants: num(e.participants) })),
      settlements: (check(settlements) as { amount_cents: unknown }[]).map((s) => ({ ...s, amount_cents: Number(s.amount_cents) })),
      documents: (check(documents) as HouseDocument[]).map((d) => ({ ...d, size_bytes: Number(d.size_bytes) })),
      charges: (check(charges) as RecurringCharge[]).map((c) => ({ ...c, usual_amount_cents: c.usual_amount_cents === null ? null : Number(c.usual_amount_cents) })),
      files: (check(files) as ExpenseFile[]).map((f) => ({ ...f, size_bytes: Number(f.size_bytes) })),
      invites: check(invites),
      guide: {
        settings: (check(guideSettings) as GuideSettings | null) ?? { intro: '', address: '', latitude: null, longitude: null, access: '', share_token: null },
        items: check(guideItems) as GuideItem[],
      },
      photos: (check(photos) as Photo[]).map((p) => ({ ...p, size_bytes: Number(p.size_bytes) })),
      photoComments: check(photoComments),
      hikeNames: check(hikeNames),
    } as HouseData;
  }

  async saveMember(m: Parameters<Store['saveMember']>[0]) {
    const { user_id: _ignored, ...row } = m;
    await put(this.db, 'members', { ...row, email: m.email?.trim().toLowerCase() || null });
  }

  async saveStay(s: Parameters<Store['saveStay']>[0]) {
    await put(this.db, 'stays', s);
  }
  async deleteStay(id: string) {
    check(await this.db.from('stays').delete().eq('id', id));
  }

  async saveKey(k: New<SplitKey>) {
    const { shares, ...row } = k;
    const id = await put(this.db, 'split_keys', row);
    check(await this.db.from('split_key_shares').delete().eq('key_id', id));
    if (k.kind === 'parts' && shares.length) {
      check(await this.db.from('split_key_shares').insert(shares.map((s) => ({ ...s, key_id: id }))));
    }
  }

  async saveExpense(e: New<Expense>) {
    const { participants, ...row } = e;
    const id = await put(this.db, 'expenses', row);
    check(await this.db.from('expense_participants').delete().eq('expense_id', id));
    if (e.split_mode !== 'key' && participants.length) {
      check(await this.db.from('expense_participants').insert(participants.map((p) => ({ ...p, expense_id: id }))));
    }
    return id;
  }
  async saveCharge(c: New<RecurringCharge>) {
    await put(this.db, 'recurring_charges', c);
  }
  async addExpenseFile(expenseId: string, file: File) {
    const id = newId();
    const path = `${expenseId}/${documentPath(id, file.name)}`;
    const type = file.type || 'application/octet-stream';
    check(await this.db.storage.from('receipts').upload(path, file, { contentType: type }));
    const r = await this.db.from('expense_files').insert({
      id, expense_id: expenseId, storage_path: path, file_name: file.name, mime_type: type, size_bytes: file.size, created_by: await this.myMemberId(),
    });
    if (r.error) {
      await this.db.storage.from('receipts').remove([path]);
      throw new Error(r.error.message);
    }
  }
  async deleteExpenseFile(f: ExpenseFile) {
    check(await this.db.storage.from('receipts').remove([f.storage_path]));
    check(await this.db.from('expense_files').delete().eq('id', f.id));
  }
  async expenseFileUrl(f: ExpenseFile) {
    return check(await this.db.storage.from('receipts').createSignedUrl(f.storage_path, 600)).signedUrl;
  }
  async saveGuideSettings(g: Omit<GuideSettings, 'share_token'>) {
    check(await this.db.from('guide_settings').update(g).eq('id', true));
  }
  async saveGuideItem(i: New<GuideItem>) {
    const { created_by: _ignored, ...row } = i;
    await put(this.db, 'guide_items', i.id ? row : { ...row, created_by: await this.myMemberId() });
  }
  async deleteGuideItem(id: string) {
    check(await this.db.from('guide_items').delete().eq('id', id));
  }
  async setGuideLink(on: boolean) {
    check(await this.db.from('guide_settings').update({ share_token: on ? newId() : null }).eq('id', true));
  }
  async hikes(): Promise<HikeMap> {
    const hikes = check(await this.db.from('hikes').select('*').order('position')) as Hike[];
    // The API returns 1000 rows at most, without saying so: read the paths page by page.
    const PAGE = 1000;
    const paths: HikeMap['paths'] = [];
    for (let from = 0; ; from += PAGE) {
      const rows = check(await this.db.from('hike_paths').select('line').order('id').range(from, from + PAGE - 1)) as { line: [number, number][] }[];
      paths.push(...rows.map((p) => p.line));
      if (rows.length < PAGE) return { hikes, paths };
    }
  }
  async publicHikes(token: string) {
    return check(await this.db.rpc('public_hikes', { token })) as HikeMap | null;
  }
  async publicGuide(token: string): Promise<PublicGuide | null> {
    return check(await this.db.rpc('public_guide', { token })) as PublicGuide | null;
  }
  async rotateInvite(role: Role) {
    check(await this.db.from('invites').update({ revoked: true }).eq('role', role).eq('revoked', false));
    check(await this.db.from('invites').insert({ role, created_by: await this.myMemberId() }));
  }
  async deleteExpense(id: string) {
    check(await this.db.from('expenses').delete().eq('id', id));
  }

  async saveSettlement(s: Parameters<Store['saveSettlement']>[0]) {
    await put(this.db, 'settlements', s);
  }
  async deleteSettlement(id: string) {
    check(await this.db.from('settlements').delete().eq('id', id));
  }

  async addDocument(meta: DocumentMeta, file: File) {
    const id = newId();
    const path = documentPath(id, file.name);
    const type = file.type || 'application/octet-stream';
    check(await this.db.storage.from('documents').upload(path, file, { contentType: type }));
    const row = { ...meta, id, storage_path: path, file_name: file.name, mime_type: type, size_bytes: file.size, created_by: await this.myMemberId() };
    const r = await this.db.from('documents').insert(row);
    if (r.error) {
      await this.db.storage.from('documents').remove([path]);
      throw new Error(r.error.message);
    }
  }
  async updateDocument(id: string, meta: DocumentMeta) {
    check(await this.db.from('documents').update(meta).eq('id', id));
  }
  async deleteDocument(doc: HouseDocument) {
    check(await this.db.storage.from('documents').remove([doc.storage_path]));
    check(await this.db.from('documents').delete().eq('id', doc.id));
  }
  async documentUrl(doc: HouseDocument) {
    return check(await this.db.storage.from('documents').createSignedUrl(doc.storage_path, 600)).signedUrl;
  }
  async addPhoto({ photo, thumb, ...meta }: NewPhoto) {
    const id = newId();
    check(await this.db.from('photos').insert({ ...meta, id, size_bytes: photo.size + thumb.size, created_by: await this.myMemberId() }));
    const bucket = this.db.storage.from('photos');
    const sent: string[] = [];
    try {
      for (const [size, blob] of [['photo', photo], ['thumb', thumb]] as const) {
        check(await bucket.upload(photoPath(id, size), blob, { contentType: 'image/jpeg' }));
        sent.push(photoPath(id, size));
      }
    } catch (e) {
      if (sent.length) await bucket.remove(sent);
      await this.db.from('photos').delete().eq('id', id);
      throw e;
    }
  }
  async updatePhoto(id: string, changes: Pick<Photo, 'caption' | 'taken_on' | 'hike_id'>) {
    check(await this.db.from('photos').update(changes).eq('id', id));
  }
  async deletePhoto(p: Photo) {
    check(await this.db.storage.from('photos').remove([photoPath(p.id, 'photo'), photoPath(p.id, 'thumb')]));
    check(await this.db.from('photos').delete().eq('id', p.id));
  }
  async addPhotoComment(photoId: string, body: string) {
    check(await this.db.from('photo_comments').insert({ photo_id: photoId, body, member_id: await this.myMemberId() }));
  }
  async deletePhotoComment(id: string) {
    check(await this.db.from('photo_comments').delete().eq('id', id));
  }
  async photoUrls(ids: string[], size: PhotoSize) {
    if (!ids.length) return {};
    const links = check(await this.db.storage.from('photos').createSignedUrls(ids.map((id) => photoPath(id, size)), 3600));
    const out: Record<string, string> = {};
    links.forEach((l, i) => {
      if (l.signedUrl) out[ids[i]] = l.signedUrl;
    });
    return out;
  }
  private async myMemberId(): Promise<string | null> {
    return check(await this.db.rpc('current_member_id')) as string | null;
  }
}
