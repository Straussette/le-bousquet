import { fromDay, toDay } from '../domain/dates';
import type { ISODate } from '../domain/types';

const at = (d: ISODate) => new Date(toDay(d) * 86_400_000);
const opts = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...o });

const short = opts({ weekday: 'short', day: 'numeric', month: 'short' });
const long = opts({ day: 'numeric', month: 'long', year: 'numeric' });
const monthYear = opts({ month: 'long', year: 'numeric' });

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
