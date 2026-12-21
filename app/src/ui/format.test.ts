import { describe, expect, it } from 'vitest';
import { dayRange, periodLabel } from './format';

describe('periodLabel', () => {
  it('names one month, or a span of months', () => {
    expect(periodLabel('2026-11-01', '2026-12-01')).toBe('nov. 2026');
    expect(periodLabel('2026-09-01', '2026-11-01')).toBe('sept. – oct. 2026');
    expect(periodLabel('2026-12-01', '2027-02-01')).toBe('déc. 2026 – janv. 2027');
  });
});

describe('dayRange', () => {
  it('says the days a stay covers, shortest form first', () => {
    expect(dayRange('2027-07-12', '2027-07-20')).toBe('Du 12 au 20 juillet 2027');
    expect(dayRange('2027-06-28', '2027-07-03')).toBe('Du 28 juin au 3 juillet 2027');
    expect(dayRange('2026-12-30', '2027-01-02')).toBe('Du 30 décembre 2026 au 2 janvier 2027');
    expect(dayRange('2027-07-12', '2027-07-12')).toBe('Le 12 juillet 2027');
  });
});
