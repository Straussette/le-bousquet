import { describe, expect, it } from 'vitest';
import { periodLabel } from './format';

describe('periodLabel', () => {
  it('names one month, or a span of months', () => {
    expect(periodLabel('2026-11-01', '2026-12-01')).toBe('nov. 2026');
    expect(periodLabel('2026-09-01', '2026-11-01')).toBe('sept. – oct. 2026');
    expect(periodLabel('2026-12-01', '2027-02-01')).toBe('déc. 2026 – janv. 2027');
  });
});
