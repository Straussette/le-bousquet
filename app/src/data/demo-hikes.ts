import type { Hike, HikeMap } from '../domain/types';

/** Made-up loops around a public lake, far from the house: the real tracks live in the database only. */
const LAKE = [45.8, 1.87] as const;

function loop(angle: number, size: number): Hike['track'] {
  const n = 60;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * 2 * Math.PI;
    const r = size * (1 - Math.cos(t)) * (1 + 0.12 * Math.sin(5 * t));
    const a = angle + (t - Math.PI) * 0.45;
    return [+(LAKE[0] + r * Math.sin(a)).toFixed(5), +(LAKE[1] + 1.43 * r * Math.cos(a)).toFixed(5), Math.round(650 + 40 * Math.sin(t))];
  });
}

export function demoHikes(): HikeMap {
  const h = (n: number, name: string, description: string, distance_m: number, climb_m: number, duration_min: number, path_percent: number, track: Hike['track']): Hike =>
    ({ id: `demo-${n}`, position: n, name, description, warning: n === 3 ? 'Exemple : la descente est raide.' : '', distance_m, climb_m, duration_min, path_percent, track });
  const hikes = [
    h(1, 'Le petit tour (exemple)', 'Exemple : une boucle facile, pour les enfants.', 2900, 60, 60, 80, loop(0.5, 0.004)),
    h(2, 'Le tour du lac (exemple)', 'Exemple : la rive, puis le retour par les bois.', 5800, 120, 105, 70, loop(2.6, 0.008)),
    h(3, 'La grande boucle (exemple)', 'Exemple : une journée de marche.', 11600, 350, 225, 65, loop(4.6, 0.016)),
  ];
  const paths = [...hikes.map((x) => x.track), loop(3.6, 0.006)].map((t) => t.map(([lat, lon]): [number, number] => [lat, lon]));
  return { hikes, paths };
}

export const demoHikeNames = () => demoHikes().hikes.map(({ id, name }) => ({ id, name }));
