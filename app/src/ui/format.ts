import { fromDay, toDay } from '../domain/dates';
import type { ISODate } from '../domain/types';

const at = (d: ISODate) => new Date(toDay(d) * 86_400_000);
const opts = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...o });

const short = opts({ weekday: 'short', day: 'numeric', month: 'short' });
const long = opts({ day: 'numeric', month: 'long', year: 'numeric' });
const monthYear = opts({ month: 'long', year: 'numeric' });

const stamp = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
/** « 3 juin à 20:15 », in the reader's own time zone. */
export const fmtStamp = (iso: string) => stamp.format(new Date(iso));
export const fmtShort = (d: ISODate) => short.format(at(d));
export const fmtLong = (d: ISODate) => long.format(at(d));
export const fmtMonth = (d: ISODate) => {
  const s = monthYear.format(at(d));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const CATEGORIES: Record<string, string> = {
  courses: 'Courses',
  energie: 'Électricité, eau, chauffage',
  internet: 'Internet, téléphone',
  travaux: 'Travaux, entretien',
  impots: 'Impôts, taxes',
  assurance: 'Assurance',
  location: 'Location',
  autre: 'Autre',
};

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

const monthShort = opts({ month: 'short', year: 'numeric' });
const monthOnly = opts({ month: 'short' });

/** A billing period [start, end) as text: "nov. 2026" or "sept. – oct. 2026". */
export function periodLabel(start: ISODate, end: ISODate): string {
  const last = fromDay(toDay(end) - 1);
  if (start.slice(0, 7) === last.slice(0, 7)) return monthShort.format(at(start));
  const first = start.slice(0, 4) === last.slice(0, 4) ? monthOnly.format(at(start)) : monthShort.format(at(start));
  return `${first} – ${monthShort.format(at(last))}`;
}

const dayOnly = opts({ day: 'numeric' });
const dayMonth = opts({ day: 'numeric', month: 'long' });

/** Days from start to end, both included: "Du 12 au 20 juillet 2027", "Du 28 juin au 3 juillet 2027". */
export function dayRange(start: ISODate, end: ISODate): string {
  if (start === end) return `Le ${long.format(at(start))}`;
  const first = start.slice(0, 7) === end.slice(0, 7) ? dayOnly.format(at(start))
    : start.slice(0, 4) === end.slice(0, 4) ? dayMonth.format(at(start)) : long.format(at(start));
  return `Du ${first} au ${long.format(at(end))}`;
}
