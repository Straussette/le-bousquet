import { describe, expect, it } from 'vitest';
import { blockSpan, exifDate, fitWithin, groupPhotos, looksLikeHeic } from './photos';
import type { Photo, Stay } from './types';

/** A minimal JPEG whose EXIF block holds the given tags (IFD0 and Exif IFD). */
function jpegWithExif(opts: { littleEndian: boolean; dateTime?: string; original?: string }): ArrayBuffer {
  const le = opts.littleEndian;
  const tiff = new DataView(new ArrayBuffer(200));
  const u16 = (o: number, x: number) => tiff.setUint16(o, x, le);
  const u32 = (o: number, x: number) => tiff.setUint32(o, x, le);
  const ascii = (o: number, s: string) => [...s].forEach((c, i) => tiff.setUint8(o + i, c.charCodeAt(0)));
  tiff.setUint16(0, le ? 0x4949 : 0x4d4d);
  u16(2, 42);
  u32(4, 8);
  // IFD0 at 8: DateTime and the pointer to the Exif IFD.
  u16(8, 2);
  u16(10, 0x0132); u16(12, 2); u32(14, 20); u32(18, 100);
  u16(22, 0x8769); u16(24, 4); u32(26, 1); u32(30, 50);
  u32(34, 0);
  // Exif IFD at 50: DateTimeOriginal.
  u16(50, 1);
  u16(52, 0x9003); u16(54, 2); u32(56, 20); u32(60, 140);
  u32(64, 0);
  if (opts.dateTime) ascii(100, opts.dateTime);
  if (opts.original) ascii(140, opts.original);
  const app1 = new Uint8Array(2 + 2 + 6 + 200);
  const head = new DataView(app1.buffer);
  head.setUint16(0, 0xffe1);
  head.setUint16(2, 2 + 6 + 200);
  [0x45, 0x78, 0x69, 0x66, 0, 0].forEach((b, i) => app1[4 + i] = b);
  app1.set(new Uint8Array(tiff.buffer), 10);
  const out = new Uint8Array(2 + app1.length + 2);
  out.set([0xff, 0xd8]);
  out.set(app1, 2);
  out.set([0xff, 0xd9], 2 + app1.length);
  return out.buffer;
}

describe('exifDate', () => {
  it('reads the date the photo was taken, in both byte orders', () => {
    expect(exifDate(jpegWithExif({ littleEndian: true, original: '2027:07:14 18:32:05', dateTime: '2027:08:01 10:00:00' }))).toBe('2027-07-14');
    expect(exifDate(jpegWithExif({ littleEndian: false, original: '2026:12:24 09:00:00' }))).toBe('2026-12-24');
  });
  it('falls back to the file date tag', () => {
    expect(exifDate(jpegWithExif({ littleEndian: true, dateTime: '2025:05:02 12:00:00' }))).toBe('2025-05-02');
  });
  it('gives nothing for blank dates, other formats or broken files', () => {
    expect(exifDate(jpegWithExif({ littleEndian: true, original: '0000:00:00 00:00:00' }))).toBeNull();
    expect(exifDate(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer)).toBeNull();
    expect(exifDate(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00]).buffer)).toBeNull();
    expect(exifDate(new ArrayBuffer(0))).toBeNull();
  });
});

describe('fitWithin', () => {
  it('shrinks the longer side to the limit and keeps the shape', () => {
    expect(fitWithin(4032, 3024, 2000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(3024, 4032, 480)).toEqual({ width: 360, height: 480 });
  });
  it('never enlarges', () => {
    expect(fitWithin(800, 600, 2000)).toEqual({ width: 800, height: 600 });
  });
});

const photo = (id: string, taken_on: string, created_at = `${taken_on}T12:00:00Z`): Photo =>
  ({ id, caption: '', taken_on, width: 4, height: 3, size_bytes: 1, created_by: null, created_at });
const stay = (id: string, arrival: string, departure: string, kind: 'famille' | 'location' = 'famille'): Stay =>
  ({ id, member_id: 'm', arrival, departure, people: 1, note: '', created_by: null, kind });

describe('groupPhotos', () => {
  it('groups by stay, departure day included, otherwise by month, newest first', () => {
    const stays = [stay('a', '2027-07-10', '2027-07-20'), stay('rent', '2027-08-01', '2027-08-15', 'location')];
    const groups = groupPhotos([
      photo('p1', '2027-07-10'), photo('p2', '2027-07-20'), photo('p3', '2027-07-21'),
      photo('p4', '2027-08-05'), photo('p5', '2027-07-15'),
    ], stays);
    expect(groups.map((g) => [g.key, g.photos.map((p) => p.id)])).toEqual([
      ['month:2027-08', ['p4']], // taken during a rental: by month
      ['month:2027-07', ['p3']],
      ['stay:a', ['p2', 'p5', 'p1']],
    ]);
  });
  it('treats overlapping stays as one holiday', () => {
    const stays = [stay('b', '2027-07-15', '2027-07-25'), stay('a', '2027-07-10', '2027-07-18'), stay('c', '2027-09-01', '2027-09-03')];
    const groups = groupPhotos([photo('p1', '2027-07-11'), photo('p2', '2027-07-24')], stays);
    expect(groups).toHaveLength(1);
    expect(groups[0].kind === 'stay' && groups[0].stays.map((s) => s.id)).toEqual(['a', 'b']);
    expect(groups[0].kind === 'stay' && blockSpan(groups[0].stays)).toEqual({ start: '2027-07-10', end: '2027-07-25' });
  });
  it('orders photos of the same day by when they were added, newest first', () => {
    const groups = groupPhotos([photo('old', '2027-01-05', '2027-01-05T08:00:00Z'), photo('new', '2027-01-05', '2027-01-06T08:00:00Z')], []);
    expect(groups[0].photos.map((p) => p.id)).toEqual(['new', 'old']);
  });
});

describe('looksLikeHeic', () => {
  const box = (brand: string) => new TextEncoder().encode(`\0\0\0\x18ftyp${brand}\0\0\0\0`).buffer;
  const empty = new ArrayBuffer(0);
  it('recognises the type or the name', () => {
    expect(looksLikeHeic('x.bin', 'image/heic', empty)).toBe(true);
    expect(looksLikeHeic('13158.HEIC', '', empty)).toBe(true);
    expect(looksLikeHeic('photo.heif', 'application/octet-stream', empty)).toBe(true);
  });
  it('recognises the first bytes', () => {
    expect(looksLikeHeic('IMG.jpg', 'image/jpeg', box('heic'))).toBe(true);
    expect(looksLikeHeic('IMG', '', box('mif1'))).toBe(true);
  });
  it('leaves other pictures alone', () => {
    expect(looksLikeHeic('IMG.jpg', 'image/jpeg', box('avif'))).toBe(false);
    expect(looksLikeHeic('IMG.jpg', 'image/jpeg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer)).toBe(false);
  });
});
