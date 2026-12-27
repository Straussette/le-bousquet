import type { Hike } from './types';

export interface ProfilePoint { lat: number; lon: number; ele: number; at: number /* metres from the start */ }

/** From very steep descent (-3) to very steep climb (3), in the direction of the hike. */
export type Slope = -3 | -2 | -1 | 0 | 1 | 2 | 3;

export const SLOPE_NAMES: Record<Slope, string> = {
  [-3]: 'descente très raide', [-2]: 'descente raide', [-1]: 'descente', 0: 'plat', 1: 'montée', 2: 'montée raide', 3: 'montée très raide',
};

/** The slope is measured over 60 m, about two points of the track: longer, short steep climbs would vanish. */
const HALF_WINDOW_M = 30;
const MIN_STRETCH_M = 50;
const GENTLE = 0.05;
const STEEP = 0.15;
const VERY_STEEP = 0.3;

/** Elevation along the hike; distances are scaled so that the end matches the announced length. */
export function profileOf({ track, distance_m }: Pick<Hike, 'track' | 'distance_m'>): ProfilePoint[] {
  const at = [0];
  for (let i = 1; i < track.length; i++) {
    const [a, b] = [track[i - 1], track[i]];
    const lat = b[0] - a[0];
    const lon = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
    at.push(at[i - 1] + Math.hypot(lat, lon));
  }
  const scale = distance_m / (at[at.length - 1] || 1);
  return track.map(([lat, lon, ele], i) => ({ lat, lon, ele, at: at[i] * scale }));
}

/** Position and elevation at a distance from the start, between two points of the track if needed. */
export function pointAt(profile: ProfilePoint[], at: number): ProfilePoint {
  const last = profile[profile.length - 1];
  if (at <= 0) return profile[0];
  if (at >= last.at) return last;
  const i = profile.findIndex((p) => p.at >= at);
  const [a, b] = [profile[i - 1], profile[i]];
  const t = (at - a.at) / (b.at - a.at || 1);
  const mix = (x: number, y: number) => x + t * (y - x);
  return { lat: mix(a.lat, b.lat), lon: mix(a.lon, b.lon), ele: mix(a.ele, b.ele), at };
}

const gradient = (from: ProfilePoint, to: ProfilePoint) => (to.ele - from.ele) / (to.at - from.at || 1);

function slopeBetween(from: ProfilePoint, to: ProfilePoint): Slope {
  const s = gradient(from, to);
  const size = [GENTLE, STEEP, VERY_STEEP].filter((limit) => Math.abs(s) >= limit).length;
  return (size && (s > 0 ? size : -size)) as Slope;
}

/** The slope at one place, in words; the figure is rounded to 5 %, elevations are no finer than that. */
export function describeSlope(profile: ProfilePoint[], at: number): string {
  const [from, to] = [pointAt(profile, at - HALF_WINDOW_M), pointAt(profile, at + HALF_WINDOW_M)];
  const slope = slopeBetween(from, to);
  return slope ? `${SLOPE_NAMES[slope]} (environ ${Math.round(Math.abs(gradient(from, to)) * 20) * 5} %)` : SLOPE_NAMES[0];
}

export function slopeAt(profile: ProfilePoint[], at: number): Slope {
  return slopeBetween(pointAt(profile, at - HALF_WINDOW_M), pointAt(profile, at + HALF_WINDOW_M));
}

/** The hike cut into stretches of one slope; each starts where the previous one ends. */
export function stretches(profile: ProfilePoint[]): { slope: Slope; points: ProfilePoint[] }[] {
  const out: { slope: Slope; points: ProfilePoint[] }[] = [];
  for (let i = 1; i < profile.length; i++) {
    const slope = slopeAt(profile, (profile[i - 1].at + profile[i].at) / 2);
    const last = out[out.length - 1];
    if (last?.slope === slope) last.points.push(profile[i]);
    else out.push({ slope, points: [profile[i - 1], profile[i]] });
  }
  // Short stretches in a row make one, named after its own average; alone, they join the one before.
  const length = (points: ProfilePoint[]) => points[points.length - 1].at - points[0].at;
  const grouped: typeof out = [];
  for (const s of out) {
    const last = grouped[grouped.length - 1];
    if (last && length(last.points) < MIN_STRETCH_M && length(s.points) < MIN_STRETCH_M) {
      last.points.push(...s.points.slice(1));
      last.slope = slopeBetween(last.points[0], last.points[last.points.length - 1]);
    } else grouped.push(s);
  }
  const long: typeof out = [];
  for (const s of grouped) {
    const last = long[long.length - 1];
    if (last && (last.slope === s.slope || length(s.points) < MIN_STRETCH_M)) last.points.push(...s.points.slice(1));
    else long.push(s);
  }
  return long;
}
