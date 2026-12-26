import type { GuideItem } from './types';

// Order of the guide; the last one of each also catches unknown categories.
export const INFO_CATEGORIES: Record<string, string> = {
  arrivee: 'Arrivée et clés',
  piece_de_vie: 'Pièce de vie et cuisine',
  maison: 'Dans la maison',
  chambres: 'Chambres',
  salles_eau: 'Salles de douche',
  dechets: 'Ordures et tri',
  exterieur: 'Cave, fournil et jardin',
  piscine: 'Piscine',
  depart: 'Avant de partir',
  contacts: 'Contacts utiles',
  urgences: 'Urgences',
  pratique: 'Pratique',
};
export const RECO_CATEGORIES: Record<string, string> = {
  manger: 'Où manger',
  marche: 'Marchés et courses',
  balade: 'Balades et points de vue',
  baignade: 'Baignade et activités',
  visite: 'À visiter',
  enfants: 'Avec les enfants',
  autre: 'Et aussi',
};

/** The folding sections of the practical info, each gathering a few categories in reading order. */
export const INFO_SECTIONS: { id: string; label: string; cats: string[] }[] = [
  { id: 'venir', label: 'Venir et arriver', cats: ['arrivee'] },
  { id: 'dedans', label: 'Dans la maison', cats: ['piece_de_vie', 'maison', 'chambres', 'salles_eau', 'exterieur', 'piscine'] },
  { id: 'depart', label: 'Avant de partir', cats: ['dechets', 'depart'] },
  { id: 'contacts', label: 'Contacts et urgences', cats: ['urgences', 'contacts', 'pratique'] },
];

export interface GuideGroup { cat: string; label: string; items: GuideItem[] }
export interface GuideSection { id: string; label: string; kind: GuideItem['kind']; groups: GuideGroup[]; count: number }

export function categoryOf(item: Pick<GuideItem, 'kind' | 'category'>): string {
  const cats = item.kind === 'info' ? INFO_CATEGORIES : RECO_CATEGORIES;
  return cats[item.category] ? item.category : Object.keys(cats).at(-1)!;
}

/** Id of the section an entry of this kind and category is shown in. */
export function sectionIdOf(kind: GuideItem['kind'], category: string): string {
  const cat = categoryOf({ kind, category });
  return kind === 'info' ? INFO_SECTIONS.find((s) => s.cats.includes(cat))!.id : `reco-${cat}`;
}

function sorted(items: GuideItem[]) {
  return [...items].sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
}

function group(items: GuideItem[], cat: string, label: string): GuideGroup {
  return { cat, label, items: sorted(items.filter((i) => categoryOf(i) === cat)) };
}

/**
 * The guide in folding sections: practical info in four sections, then one section per
 * kind of tip. Empty groups are dropped; empty sections too, unless kept (to add to them).
 */
export function guideSections(items: GuideItem[], keepEmpty: string[] = []): GuideSection[] {
  const infos = items.filter((i) => i.kind === 'info');
  const recos = items.filter((i) => i.kind === 'reco');
  const sections: GuideSection[] = [
    ...INFO_SECTIONS.map((s) => ({ id: s.id, label: s.label, kind: 'info' as const, groups: s.cats.map((c) => group(infos, c, INFO_CATEGORIES[c])) })),
    ...Object.entries(RECO_CATEGORIES).map(([c, label]) => ({ id: `reco-${c}`, label, kind: 'reco' as const, groups: [group(recos, c, label)] })),
  ].map((s) => {
    const groups = s.groups.filter((g) => g.items.length);
    return { ...s, groups, count: groups.reduce((n, g) => n + g.items.length, 0) };
  });
  return sections.filter((s) => s.count > 0 || keepEmpty.includes(s.id));
}
