import type { Hike, HikeMap, LatLon } from './types';

const RAD = Math.PI / 180;
const EARTH_M = 6_371_000;

/** Flat metres around a reference point: exact enough over a few dozen kilometres. */
function project(origin: LatLon, p: readonly number[]): [number, number] {
  return [(p[1] - origin[1]) * RAD * EARTH_M * Math.cos(origin[0] * RAD), (p[0] - origin[0]) * RAD * EARTH_M];
}

/** Metres from a point to the nearest place on a line. */
export function distanceToLine(point: LatLon, line: readonly (readonly number[])[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length; i++) {
    const [ax, ay] = project(point, line[Math.max(0, i - 1)]);
    const [bx, by] = project(point, line[i]);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

/**
 * Time for a trained trail runner, breaks excluded: the one given with the hike, otherwise
 * 5 minutes per km, 100 m of climb counting as one more km, to the nearest 5 minutes.
 */
export function trailMinutes(hike: Pick<Hike, 'distance_m' | 'climb_m' | 'trail_min'>): number {
  return hike.trail_min ?? Math.max(5, Math.round(hike.distance_m / 1000 + hike.climb_m / 100) * 5);
}

/** Where the walker stands, in plain words. GPS is off by its accuracy, so that much is forgiven. */
export function whereAmI(point: LatLon, accuracy: number, hike: Hike): string {
  const d = distanceToLine(point, hike.track);
  return d <= Math.max(30, Math.min(accuracy, 100)) ? 'Vous êtes sur le chemin de la balade.' : `Vous êtes à ${formatDistance(d)} du chemin de la balade.`;
}

/** On a free walk: how far the known paths are, and the house as the crow flies. */
export function freeWalk(point: LatLon, accuracy: number, data: HikeMap): string {
  const d = Math.min(...[...data.hikes.map((h) => h.track), ...data.paths].map((line) => distanceToLine(point, line)));
  const onPath = d <= Math.max(30, Math.min(accuracy, 100));
  const path = onPath ? 'Vous êtes sur un chemin connu.' : `Le chemin connu le plus proche est à ${formatDistance(d)}.`;
  const home = data.hikes[0] ? ` Le Bousquet est à ${formatDistance(distanceToLine(point, [data.hikes[0].track[0]]))} à vol d’oiseau.` : '';
  return path + home;
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function toGpx(h: Pick<Hike, 'name' | 'description' | 'warning' | 'track'>): string {
  const points = h.track.map(([lat, lon, ele]) => `<trkpt lat="${lat}" lon="${lon}"><ele>${ele}</ele></trkpt>`);
  const desc = [h.description, h.warning && `Attention : ${h.warning}`].filter(Boolean).join(' ');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Le Bousquet" xmlns="http://www.topografix.com/GPX/1/1">',
    `<metadata><name>${xml(h.name)}</name><desc>${xml(desc)}</desc></metadata>`,
    `<trk><name>${xml(h.name)}</name><trkseg>`, ...points, '</trkseg></trk></gpx>', '',
  ].join('\n');
}

export function gpxFileName(name: string): string {
  const clean = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${clean || 'balade'}.gpx`;
}
