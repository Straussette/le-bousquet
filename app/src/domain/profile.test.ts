import { expect, it } from 'vitest';
import { describeSlope, pointAt, profileOf, slopeAt, stretches } from './profile';

// 1 km due north every 0.009°: flat, then +200 m, then -80 m.
const track: [number, number, number][] = [[46, 2, 500], [46.009, 2, 500], [46.018, 2, 700], [46.027, 2, 620]];
const profile = profileOf({ track, distance_m: 3000 });

it('places the track along the announced distance', () => {
  expect(profile.map((p) => Math.round(p.at))).toEqual([0, 1000, 2000, 3000]);
  const mid = pointAt(profile, 1500);
  expect(mid.ele).toBeCloseTo(600);
  expect(mid.lat).toBeCloseTo(46.0135);
  expect([pointAt(profile, -10).ele, pointAt(profile, 9999).ele]).toEqual([500, 620]);
});

it('names climbs and descents in the direction of the hike', () => {
  expect([500, 1500, 2500].map((at) => slopeAt(profile, at))).toEqual([0, 2, -1]);
  expect([500, 1500, 2500].map((at) => describeSlope(profile, at))).toEqual(['plat', 'montée raide (environ 20 %)', 'descente (environ 10 %)']);
  const parts = stretches(profile);
  expect(parts.map((s) => s.slope)).toEqual([0, 2, -1]);
  expect(parts[1].points[0]).toEqual(parts[0].points[1]);
});

it('groups bumps instead of naming each one', () => {
  // Every 50 m: down 100 m, a level bottom of 200 m, then back up.
  const eles = [200, 180, 160, 140, 120, 100, 100, 100, 100, 100, 120, 140, 160, 180, 200];
  const valley = eles.map((e, i): [number, number, number] => [46 + i * 0.00045, 2, e]);
  const parts = stretches(profileOf({ track: valley, distance_m: 700 }));
  expect(parts.map((s) => s.slope)).toEqual([-3, 0, 3]);
});

it('keeps a short steep climb', () => {
  const eles = [200, 200, 200, 200, 220, 240, 240, 240, 240];
  const bump = eles.map((e, i): [number, number, number] => [46 + i * 0.00045, 2, e]);
  expect(stretches(profileOf({ track: bump, distance_m: 400 })).map((s) => s.slope)).toContain(3);
});
