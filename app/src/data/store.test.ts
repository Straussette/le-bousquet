import { describe, expect, it } from 'vitest';
import { documentPath } from './store';

describe('documentPath', () => {
  it('keeps a safe, readable file name under the document id', () => {
    expect(documentPath('abc', 'Taxe foncière 2026 (avis).pdf')).toBe('abc/Taxe-fonciere-2026-avis-.pdf');
    expect(documentPath('abc', '???')).toBe('abc/fichier');
  });
});
