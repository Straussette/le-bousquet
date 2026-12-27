import type { Hike } from './types';

export interface ProfilePoint { lat: number; lon: number; ele: number; at: number /* metres from the start */ }

/** From steep descent (-2) to steep climb (2), in the direction of the hike. */
export type Slope = -2 | -1 | 0 | 1 | 2;

export const SLOPE_NAMES: Record<Slope, string> = {
  [-2]: 'descente raide', [-1]: 'descente', 0: 'plat', 1: 'montée', 2: 'montée raide',
};

/** The slope is measured over about 200 m, and very short stretches are grouped: a walker feels climbs, not bumps. */
const HALF_WINDOW_M = 100;
const MIN_STRETCH_M = 150;
const GENTLE = 0.05;
const STEEP = 0.15;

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

function slopeBetween(from: ProfilePoint, to: ProfilePoint): Slope {
  const s = (to.ele - from.ele) / (to.at - from.at || 1);
  const size = Math.abs(s) >= STEEP ? 2 : Math.abs(s) >= GENTLE ? 1 : 0;
  return (size && (s > 0 ? size : -size)) as Slope;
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
