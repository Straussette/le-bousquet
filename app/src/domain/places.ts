export interface LatLon {
  lat: number;
  lon: number;
}

const valid = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

/**
 * Reads a position from what people paste: "45.2341, 2.0812", "45,2341 2,0812",
 * or a Google Maps / Apple Plans / OpenStreetMap URL that contains coordinates.
 */
export function parseLocation(input: string): LatLon | null {
  const s = input.trim();
  if (!s) return null;
  const patterns = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, // Google place data: most precise
    /@(-?\d+\.\d+),(-?\d+\.\d+)/, // Google viewport
    /[?&](?:q|ll|query|daddr|destination|sll)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i,
    /[?&]mlat=(-?\d+\.\d+)&mlon=(-?\d+\.\d+)/, // OpenStreetMap marker
    /#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/, // OpenStreetMap view
  ];
  for (const p of patterns) {
    const m = p.exec(s);
    if (m && valid(+m[1], +m[2])) return { lat: +m[1], lon: +m[2] };
  }
  // Plain pair, with dots or French decimal commas: "45.23, 2.08" / "45,23 2,08" / "45.23 N, 2.08 E".
  const plain = /^(-?\d{1,2}(?:[.,]\d+)?)\s*°?\s*N?\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*E?$/i.exec(s);
  if (plain) {
    const lat = +plain[1].replace(',', '.');
    const lon = +plain[2].replace(',', '.');
    if (valid(lat, lon)) return { lat, lon };
  }
  return null;
}

/** Links that open turn-by-turn directions, from coordinates or else from the address. */
export function directionLinks(p: LatLon | null, address: string) {
  const dest = p ? `${p.lat},${p.lon}` : address.trim();
  if (!dest) return null;
  const q = encodeURIComponent(dest);
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    apple: `https://maps.apple.com/?daddr=${q}`,
    waze: p ? `https://waze.com/ul?ll=${q}&navigate=yes` : `https://waze.com/ul?q=${q}&navigate=yes`,
  };
}

/** An OpenStreetMap embed centred on the point, with a marker. */
export function mapEmbedUrl(p: LatLon, spanDeg = 0.03): string {
  const bbox = [p.lon - spanDeg, p.lat - spanDeg / 1.5, p.lon + spanDeg, p.lat + spanDeg / 1.5].map((x) => x.toFixed(5)).join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${p.lat},${p.lon}`;
}
