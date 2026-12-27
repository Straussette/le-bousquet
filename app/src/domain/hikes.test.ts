import { describe, expect, it } from 'vitest';
import { distanceToLine, freeWalk, formatDistance, formatDuration, gpxFileName, toGpx, trailMinutes, whereAmI } from './hikes';
import type { Hike } from './types';

const hike: Hike = {
  id: 'h', name: 'Le tour du bois', description: 'Bois & prés <faciles>', warning: '', distance_m: 3000, climb_m: 50, duration_min: 60,
  path_percent: 80, position: 1, track: [[46, 2, 300], [46, 2.02, 310]],
};

describe('distanceToLine', () => {
  it('measures to the segment, not only to its points', () => {
    // 0.001° of latitude is about 111 m, half-way between two points 1.5 km apart.
    expect(distanceToLine([46.001, 2.01], hike.track)).toBeCloseTo(111, 0);
  });
  it('measures to the end beyond the line', () => {
    expect(distanceToLine([46, 2.021], hike.track)).toBeCloseTo(77, 0);
  });
});

describe('whereAmI', () => {
  it('says so on the path, allowing for GPS accuracy', () => {
    expect(whereAmI([46.0001, 2.01], 5, hike)).toContain('sur le chemin');
    expect(whereAmI([46.0007, 2.01], 90, hike)).toContain('sur le chemin');
  });
  it('gives the distance off the path, even when the GPS is vague', () => {
    expect(whereAmI([46.001, 2.01], 5, hike)).toBe('Vous êtes à 110 m du chemin de la balade.');
    expect(whereAmI([46.1, 2.01], 50_000, hike)).toBe('Vous êtes à 11,1 km du chemin de la balade.');
  });
});

it('guides a free walk: nearest known path, and the way home', () => {
  const data = { hikes: [hike], paths: [[[46.01, 2], [46.01, 2.02]] as [number, number][]] };
  expect(freeWalk([46.0101, 2], 5, data)).toBe('Vous êtes sur un chemin connu. Le Bousquet est à 1,1 km à vol d’oiseau.');
  expect(freeWalk([46.012, 2], 5, data)).toBe('Le chemin connu le plus proche est à 220 m. Le Bousquet est à 1,3 km à vol d’oiseau.');
});

it('estimates the time at a trail runner’s pace', () => {
  expect(trailMinutes({ distance_m: 5800, climb_m: 120 })).toBe(35);
  expect(trailMinutes({ distance_m: 20000, climb_m: 800 })).toBe(140);
  expect(trailMinutes({ distance_m: 300, climb_m: 0 })).toBe(5);
  expect(trailMinutes({ distance_m: 5800, climb_m: 120, trail_min: 50 })).toBe(50);
});

it('formats distances and durations', () => {
  expect([3, 994, 3100].map(formatDistance)).toEqual(['10 m', '990 m', '3,1 km']);
  expect([45, 60, 65, 450].map(formatDuration)).toEqual(['45 min', '1 h', '1 h 05', '7 h 30']);
});

it('writes a GPX file with escaped text', () => {
  const gpx = toGpx(hike);
  expect(gpx).toContain('<desc>Bois &amp; prés &lt;faciles&gt;</desc>');
  expect(gpx.match(/<trkpt /g)).toHaveLength(2);
  expect(gpx).toContain('<trkpt lat="46" lon="2.02"><ele>310</ele></trkpt>');
  expect(gpxFileName('L’étang & la forêt')).toBe('l-etang-la-foret.gpx');
});
