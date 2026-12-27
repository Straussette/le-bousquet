import type { ISODate, Photo, Stay } from './types';

export const PHOTO_MAX_SIDE = 1600;
export const THUMB_MAX_SIDE = 480;

/** Size of an image shrunk to fit `max` on its longer side; never enlarged. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Day the picture was taken, read from the EXIF block of a JPEG
 * (DateTimeOriginal, else DateTimeDigitized, else DateTime). Null when absent or unreadable.
 */
const HEIF_BRANDS = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1'];

/** True for an iPhone HEIC/HEIF picture, by its type, its name or its first bytes ("ftyp" + brand). */
export function looksLikeHeic(name: string, type: string, head: ArrayBuffer): boolean {
  if (/^image\/hei[cf](-sequence)?$/i.test(type) || /\.hei[cf]$/i.test(name)) return true;
  const b = new Uint8Array(head.slice(4, 12));
  if (b.length < 8) return false;
  const text = String.fromCharCode(...b);
  return text.startsWith('ftyp') && HEIF_BRANDS.includes(text.slice(4));
}

export function exifDate(buffer: ArrayBuffer): ISODate | null {
  const v = new DataView(buffer);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  let pos = 2;
  while (pos + 4 <= v.byteLength) {
    if (v.getUint8(pos) !== 0xff) return null;
    const marker = v.getUint8(pos + 1);
    const size = v.getUint16(pos + 2);
    if (marker === 0xda || marker === 0xd9) return null; // image data: no EXIF before it
    if (marker === 0xe1 && pos + 10 <= v.byteLength && v.getUint32(pos + 4) === 0x45786966 && v.getUint16(pos + 8) === 0) {
      return readTiff(v, pos + 10, Math.min(v.byteLength, pos + 2 + size));
    }
    pos += 2 + size;
  }
  return null;
}

function readTiff(v: DataView, start: number, end: number): ISODate | null {
  try {
    const order = v.getUint16(start);
    if (order !== 0x4949 && order !== 0x4d4d) return null;
    const le = order === 0x4949;
    const u16 = (o: number) => v.getUint16(start + o, le);
    const u32 = (o: number) => v.getUint32(start + o, le);
    if (u16(2) !== 42) return null;
    const entries = (ifd: number) => {
      const out = new Map<number, { type: number; count: number; at: number }>();
      if (start + ifd + 2 > end) return out;
      const n = u16(ifd);
      for (let i = 0; i < n; i++) {
        const e = ifd + 2 + i * 12;
        if (start + e + 12 > end) break;
        out.set(u16(e), { type: u16(e + 2), count: u32(e + 4), at: e + 8 });
      }
      return out;
    };
    const text = (e: { type: number; count: number; at: number } | undefined) => {
      if (!e || e.type !== 2 || e.count < 19) return null;
      const o = e.count > 4 ? u32(e.at) : e.at;
      if (start + o + 19 > end) return null;
      let s = '';
      for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(start + o + i));
      const m = /^(\d{4}):(\d{2}):(\d{2}) /.exec(s);
      if (!m || m[1] === '0000') return null;
      const iso = `${m[1]}-${m[2]}-${m[3]}`;
      return Number.isNaN(Date.parse(iso)) ? null : iso;
    };
    const ifd0 = entries(u32(4));
    const exifPointer = ifd0.get(0x8769);
    const exif = exifPointer ? entries(u32(exifPointer.at)) : new Map();
    return text(exif.get(0x9003)) ?? text(exif.get(0x9004)) ?? text(ifd0.get(0x0132));
  } catch {
    return null;
  }
}

/** Photos of one hike, newest first. */
export function hikePhotos(photos: Photo[], hikeId: string): Photo[] {
  return photos.filter((p) => p.hike_id === hikeId)
    .sort((a, b) => b.taken_on.localeCompare(a.taken_on) || b.created_at.localeCompare(a.created_at));
}

export type PhotoGroup =
  | { kind: 'stay'; key: string; stays: Stay[]; photos: Photo[] }
  | { kind: 'month'; key: string; month: string; photos: Photo[] };

/** Days covered by stays that overlap: one holiday with several people is one group. */
function stayBlocks(stays: Stay[]): Stay[][] {
  const family = stays.filter((s) => s.kind !== 'location').sort((a, b) => a.arrival.localeCompare(b.arrival));
  const blocks: { end: ISODate; stays: Stay[] }[] = [];
  for (const s of family) {
    const last = blocks[blocks.length - 1];
    if (last && s.arrival <= last.end) {
      last.stays.push(s);
      if (s.departure > last.end) last.end = s.departure;
    } else blocks.push({ end: s.departure, stays: [s] });
  }
  return blocks.map((b) => b.stays);
}

/** Album order: newest first, grouped by the stay the photo was taken in, otherwise by month. */
export function groupPhotos(photos: Photo[], stays: Stay[]): PhotoGroup[] {
  const blocks = stayBlocks(stays);
  const sorted = [...photos].sort((a, b) => b.taken_on.localeCompare(a.taken_on) || b.created_at.localeCompare(a.created_at));
  const groups: PhotoGroup[] = [];
  const byKey = new Map<string, PhotoGroup>();
  for (const p of sorted) {
    const block = blocks.find((b) => b.some((s) => s.arrival <= p.taken_on && p.taken_on <= s.departure));
    const key = block ? `stay:${block[0].id}` : `month:${p.taken_on.slice(0, 7)}`;
    let g = byKey.get(key);
    if (!g) {
      g = block ? { kind: 'stay', key, stays: block, photos: [] } : { kind: 'month', key, month: p.taken_on.slice(0, 7), photos: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    g.photos.push(p);
  }
  return groups;
}

/** First and last day of a group of stays. */
export function blockSpan(stays: Stay[]): { start: ISODate; end: ISODate } {
  return {
    start: stays.reduce((m, s) => (s.arrival < m ? s.arrival : m), stays[0].arrival),
    end: stays.reduce((m, s) => (s.departure > m ? s.departure : m), stays[0].departure),
  };
}
