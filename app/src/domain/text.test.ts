import { describe, expect, it } from 'vitest';
import { linkify, telHref } from './text';

describe('linkify', () => {
  it('makes phone numbers tappable', () => {
    expect(linkify('Plombier 05 00 00 00 01, ou 0600000002.')).toEqual([
      { kind: 'text', text: 'Plombier ' },
      { kind: 'tel', text: '05 00 00 00 01', href: 'tel:+33500000001' },
      { kind: 'text', text: ', ou ' },
      { kind: 'tel', text: '0600000002', href: 'tel:+33600000002' },
      { kind: 'text', text: '.' },
    ]);
    expect(linkify('+33 6 00 00 00 03')[0]).toEqual({ kind: 'tel', text: '+33 6 00 00 00 03', href: 'tel:+33600000003' });
  });
  it('keeps web links and plain numbers apart', () => {
    expect(linkify('Voir https://example.org/a et le 112.')).toEqual([
      { kind: 'text', text: 'Voir ' },
      { kind: 'url', text: 'https://example.org/a', href: 'https://example.org/a' },
      { kind: 'text', text: ' et le 112.' },
    ]);
    expect(linkify('Code 2026 1234')).toEqual([{ kind: 'text', text: 'Code 2026 1234' }]);
  });
});

describe('telHref', () => {
  it('turns a written number into a link to dial', () => {
    expect(telHref('05 00 00 00 01')).toBe('tel:0500000001');
    expect(telHref('+33 6 00 00 00 03')).toBe('tel:+33600000003');
    expect(telHref('06.00.00.00.02')).toBe('tel:0600000002');
  });
  it('gives nothing without a number', () => {
    expect(telHref('')).toBeNull();
    expect(telHref('sur place')).toBeNull();
  });
});
