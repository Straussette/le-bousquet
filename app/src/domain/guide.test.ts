import { describe, expect, it } from 'vitest';
import { guideSections, sectionIdOf } from './guide';
import type { GuideItem } from './types';

const item = (id: string, kind: GuideItem['kind'], category: string, position = 1): GuideItem => ({
  id, kind, category, title: id, body: '', url: '', position, important: false,
});

describe('guideSections', () => {
  const items = [
    item('wifi', 'info', 'piece_de_vie', 2),
    item('four', 'info', 'piece_de_vie', 1),
    item('lits', 'info', 'chambres'),
    item('samu', 'info', 'urgences'),
    item('bizarre', 'info', 'inconnue'),
    item('auberge', 'reco', 'manger'),
    item('lac', 'reco', 'nulle-part'),
  ];

  it('gathers categories into sections, in reading order, without empty ones', () => {
    const s = guideSections(items);
    expect(s.map((x) => x.id)).toEqual(['dedans', 'contacts', 'reco-manger', 'reco-autre']);
    expect(s[0].groups.map((g) => g.label)).toEqual(['Pièce de vie et cuisine', 'Chambres']);
    expect(s[0].groups[0].items.map((i) => i.id)).toEqual(['four', 'wifi']);
    expect(s[0].count).toBe(3);
  });

  it('puts unknown categories in the last one of their kind', () => {
    const s = guideSections(items);
    expect(s.find((x) => x.id === 'contacts')!.groups.map((g) => g.cat)).toEqual(['urgences', 'pratique']);
    expect(s.find((x) => x.id === 'reco-autre')!.groups[0].items.map((i) => i.id)).toEqual(['lac']);
  });

  it('keeps asked-for empty sections', () => {
    expect(guideSections(items, ['venir']).map((x) => x.id)).toContain('venir');
    expect(guideSections(items, ['venir']).find((x) => x.id === 'venir')!.count).toBe(0);
  });
});

describe('sectionIdOf', () => {
  it('finds the section of a category', () => {
    expect(sectionIdOf('info', 'chambres')).toBe('dedans');
    expect(sectionIdOf('info', 'depart')).toBe('depart');
    expect(sectionIdOf('info', '???')).toBe('contacts');
    expect(sectionIdOf('reco', 'enfants')).toBe('reco-enfants');
    expect(sectionIdOf('reco', '???')).toBe('reco-autre');
  });
});
