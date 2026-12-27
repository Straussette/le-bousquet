import type { Expense, ExpenseFile, GuideItem, GuideSettings, HikeMap, HouseDocument, Invite, Photo, PhotoComment, PublicGuide, Member, RecurringCharge, Role, Settlement, SplitKey, Stay } from '../domain/types';

export interface HouseData {
  members: Member[];
  stays: Stay[];
  keys: SplitKey[];
  expenses: Expense[];
  settlements: Settlement[];
  documents: HouseDocument[];
  charges: RecurringCharge[];
  files: ExpenseFile[];
  /** Readable by managers only. */
  invites: Invite[];
  guide: { settings: GuideSettings; items: GuideItem[] };
  photos: Photo[];
  /** Oldest first. */
  photoComments: PhotoComment[];
  /** Names only: the tracks are loaded by the hikes page. */
  hikeNames: { id: string; name: string }[];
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
  /** Returns the expense id. */
  saveExpense(e: New<Expense>): Promise<string>;
  deleteExpense(id: string): Promise<void>;
  saveSettlement(s: New<Settlement>): Promise<void>;
  deleteSettlement(id: string): Promise<void>;
  saveCharge(c: New<RecurringCharge>): Promise<void>;
  addExpenseFile(expenseId: string, file: File): Promise<void>;
  deleteExpenseFile(f: ExpenseFile): Promise<void>;
  expenseFileUrl(f: ExpenseFile): Promise<string>;
  /** Revokes the role's current link and creates a new one. */
  rotateInvite(role: Role): Promise<void>;
  saveGuideSettings(s: Omit<GuideSettings, 'share_token'>): Promise<void>;
  saveGuideItem(i: New<GuideItem>): Promise<void>;
  deleteGuideItem(id: string): Promise<void>;
  /** Managers: a new secret link (true) or no link at all (false). */
  setGuideLink(on: boolean): Promise<void>;
  /** For guests, without an account. Null if the link is wrong or turned off. */
  publicGuide(token: string): Promise<PublicGuide | null>;
  /** Loaded only by the hikes page: the tracks are heavy. */
  hikes(): Promise<HikeMap>;
  /** For guests, with the guide's link. Null if the link is wrong or turned off. */
  publicHikes(token: string): Promise<HikeMap | null>;
  /** Uploads the file then records the document. */
  addDocument(meta: DocumentMeta, file: File): Promise<void>;
  updateDocument(id: string, meta: DocumentMeta): Promise<void>;
  deleteDocument(doc: HouseDocument): Promise<void>;
  /** A short-lived link to open the file. */
  documentUrl(doc: HouseDocument): Promise<string>;
  /** Records the photo, then uploads its two files (already shrunk). */
  addPhoto(p: NewPhoto): Promise<void>;
  updatePhoto(id: string, changes: Pick<Photo, 'caption' | 'taken_on' | 'hike_id'>): Promise<void>;
  deletePhoto(p: Photo): Promise<void>;
  addPhotoComment(photoId: string, body: string): Promise<void>;
  deletePhotoComment(id: string): Promise<void>;
  /** Short-lived links to show photos, by photo id. */
  photoUrls(ids: string[], size: PhotoSize): Promise<Record<string, string>>;
}

export type PhotoSize = 'photo' | 'thumb';
export type NewPhoto = Pick<Photo, 'caption' | 'taken_on' | 'width' | 'height' | 'hike_id'> & { photo: Blob; thumb: Blob };
export const photoPath = (id: string, size: PhotoSize) => `${id}/${size}.jpg`;

export type DocumentMeta = Pick<HouseDocument, 'title' | 'category' | 'doc_date' | 'note' | 'visibility' | 'expense_id'>;

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

/** Storage path for a document: '<id>/<file name without risky characters>'. */
export function documentPath(id: string, fileName: string): string {
  const clean = fileName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return `${id}/${clean || 'fichier'}`;
}

export const newId = () => crypto.randomUUID();
