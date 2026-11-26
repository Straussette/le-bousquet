import type { ISODate } from './types';

const DAY = 86_400_000;

export function toDay(d: ISODate): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day) / DAY;
}

export function fromDay(n: number): ISODate {
  return new Date(n * DAY).toISOString().slice(0, 10);
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromDay(toDay(d) + n);
}

export function nights(arrival: ISODate, departure: ISODate): number {
  return Math.max(0, toDay(departure) - toDay(arrival));
}

/** Nights of [arrival, departure) that fall in [start, end). */
export function overlapNights(arrival: ISODate, departure: ISODate, start: ISODate, end: ISODate): number {
  const from = Math.max(toDay(arrival), toDay(start));
  const to = Math.min(toDay(departure), toDay(end));
  return Math.max(0, to - from);
}

/** The calendar month containing d, as [first day, first day of next month). */
export function monthOf(d: ISODate): { start: ISODate; end: ISODate } {
  const [y, m] = d.split('-').map(Number);
  const start = `${y}-${String(m).padStart(2, '0')}-01`;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return { start, end: `${ny}-${String(nm).padStart(2, '0')}-01` };
}

export function todayISO(now: Date = new Date()): ISODate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
