import { toDay } from '../domain/dates';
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
  autre: 'Autre',
};

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
