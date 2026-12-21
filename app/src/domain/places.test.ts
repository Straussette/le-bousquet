import { describe, expect, it } from 'vitest';
import { directionLinks, mapEmbedUrl, parseLocation } from './places';

describe('parseLocation', () => {
  it('reads plain coordinates, French or English style', () => {
    expect(parseLocation('45.2341, 2.0812')).toEqual({ lat: 45.2341, lon: 2.0812 });
    expect(parseLocation('45,2341 2,0812')).toEqual({ lat: 45.2341, lon: 2.0812 });
    expect(parseLocation('45.2341 N, 2.0812 E')).toEqual({ lat: 45.2341, lon: 2.0812 });
  });
  it('reads map URLs', () => {
    expect(parseLocation('https://www.google.com/maps/place/Le+Bousquet/@45.23,2.07,15z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d45.2341!4d2.0812'))
      .toEqual({ lat: 45.2341, lon: 2.0812 });
    expect(parseLocation('https://www.google.com/maps/@45.23,2.07,15z')).toEqual({ lat: 45.23, lon: 2.07 });
    expect(parseLocation('https://maps.google.com/?q=45.2341,2.0812')).toEqual({ lat: 45.2341, lon: 2.0812 });
    expect(parseLocation('https://maps.apple.com/?ll=45.2341,2.0812&q=Maison')).toEqual({ lat: 45.2341, lon: 2.0812 });
    expect(parseLocation('https://www.openstreetmap.org/?mlat=45.2341&mlon=2.0812#map=15/45.2341/2.0812')).toEqual({ lat: 45.2341, lon: 2.0812 });
  });
  it('refuses what it cannot read', () => {
    expect(parseLocation('https://maps.app.goo.gl/abc123')).toBeNull();
    expect(parseLocation('Le Bousquet')).toBeNull();
    expect(parseLocation('95, 2')).toBeNull();
  });
});

describe('links', () => {
  it('builds directions from coordinates or address', () => {
    expect(directionLinks({ lat: 45.2, lon: 2.1 }, '')!.google).toBe('https://www.google.com/maps/dir/?api=1&destination=45.2%2C2.1');
    expect(directionLinks(null, 'Le Bousquet, Corrèze')!.apple).toBe('https://maps.apple.com/?daddr=Le%20Bousquet%2C%20Corr%C3%A8ze');
    expect(directionLinks(null, ' ')).toBeNull();
  });
  it('centres the map embed on the point', () => {
    expect(mapEmbedUrl({ lat: 45, lon: 2 })).toContain('marker=45,2');
  });
});
