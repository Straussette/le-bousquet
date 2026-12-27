import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { pointAt, profileOf, stretches } from '../domain/profile';
import type { HikeMap, LatLon } from '../domain/types';
import { SLOPE_COLORS } from './HikeProfile';
import { hikeColor, type Position } from './Hikes';

// The IGN map (free, no key): the only one that shows most of the paths around the house.
const IGN = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2'
  + '&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';

const ARROWS = 8;

/** The map itself, loaded only when someone opens the hikes. */
export default function HikesMap({ data, selected, onSelect, showPaths, relief, spot, position, follow }: {
  data: HikeMap; selected: string | null; onSelect: (id: string) => void; showPaths: boolean; position: Position | null;
  /** Colours for climbs and descents, with one hike shown: several together would be unreadable. */
  relief: boolean;
  /** Place pointed at on the profile. */
  spot: LatLon | null;
  /** Changes each time the map should come back to the walker. */
  follow: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const framed = useRef<string>();
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    const m = L.map(box.current!, { zoomControl: false, zoomSnap: 0.5 });
    L.control.zoom({ zoomInTitle: 'Agrandir', zoomOutTitle: 'Réduire' }).addTo(m);
    m.attributionControl.setPrefix(false);
    L.tileLayer(IGN, { maxZoom: 18, attribution: '© IGN' }).addTo(m);
    m.setView([46, 2], 6);
    map.current = m;
    return () => { m.remove(); };
  }, []);

  // Under the hikes, in their own pane: every path walked by the family.
  useEffect(() => {
    if (!showPaths) return;
    const layer = L.polyline(data.paths, { color: '#5b3a1e', weight: 3, opacity: 0.85, dashArray: '2 6', interactive: false, className: 'family-paths' }).addTo(map.current!);
    layer.bringToBack();
    return () => { layer.remove(); };
  }, [data, showPaths]);

  useEffect(() => {
    const group = L.featureGroup();
    // Longest first, so that the short loops stay visible on top.
    const shown = data.hikes.map((h, i) => ({ h, i })).filter(({ h }) => !selected || h.id === selected);
    shown.sort((a, b) => b.h.distance_m - a.h.distance_m).forEach(({ h, i }) => {
      const line = h.track.map(([lat, lon]): [number, number] => [lat, lon]);
      L.polyline(line, { color: '#fff', weight: 9, opacity: 0.9, interactive: false }).addTo(group);
      if (relief) {
        const profile = profileOf(h);
        stretches(profile).forEach(({ slope, points }) => {
          L.polyline(points.map((p): [number, number] => [p.lat, p.lon]), { color: SLOPE_COLORS[slope], weight: 6, smoothFactor: 0.5, lineCap: 'butt', interactive: false, className: 'slope-line' }).addTo(group);
        });
        // Up or down only makes sense with the direction of the hike.
        for (let k = 0; k < ARROWS; k++) {
          const at = ((k + 0.5) / ARROWS) * h.distance_m;
          const [a, b] = [pointAt(profile, at - 30), pointAt(profile, at + 30)];
          const angle = Math.atan2((b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat) * 180 / Math.PI;
          const p = pointAt(profile, at);
          L.marker([p.lat, p.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'hike-arrow', iconSize: [18, 18], html: `<svg viewBox="0 0 18 18" style="transform:rotate(${angle.toFixed(0)}deg)"><path d="M9 1.5 16 16 9 12.5 2 16Z"/></svg>` }) }).addTo(group);
        }
      } else {
        L.polyline(line, { color: hikeColor(i), weight: 5, smoothFactor: 0.5, className: 'hike-line' }).on('click', () => select.current(h.id)).addTo(group);
      }
      // A wide invisible line, easy to touch with a finger.
      L.polyline(line, { color: hikeColor(i), weight: 26, opacity: 0 }).on('click', () => select.current(h.id)).addTo(group);
    });
    const start = data.hikes.find((h) => h.id === selected)?.track[0] ?? data.hikes[0]?.track[0];
    if (start) {
      L.circleMarker([start[0], start[1]], { radius: 8, color: '#2b2a26', weight: 3, fillColor: '#fff', fillOpacity: 1, interactive: false })
        .bindTooltip('Départ', { permanent: true, direction: 'top', offset: [0, -8] }).addTo(group);
    }
    group.addTo(map.current!);
    // Changing the colours must not move the map.
    const view = selected ?? 'all';
    if (group.getLayers().length && framed.current !== view) map.current!.fitBounds(group.getBounds(), { padding: [24, 24], animate: false });
    framed.current = view;
    return () => { group.remove(); };
  }, [data, selected, relief]);

  useEffect(() => {
    if (!spot) return;
    const at: L.LatLngTuple = [spot[0], spot[1]];
    const mark = L.circleMarker(at, { radius: 9, color: '#fff', weight: 3, fillColor: '#000', fillOpacity: 1, interactive: false, className: 'spot-dot' }).addTo(map.current!);
    if (!map.current!.getBounds().pad(-0.05).contains(at)) map.current!.panTo(at, { animate: false });
    return () => { mark.remove(); };
  }, [spot?.[0], spot?.[1]]);

  useEffect(() => {
    if (!position) return;
    const at: L.LatLngTuple = [position.lat, position.lon];
    const layer = L.layerGroup([
      L.circle(at, { radius: position.accuracy, color: '#1a73e8', weight: 1, fillOpacity: 0.12, interactive: false }),
      L.circleMarker(at, { radius: 10, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1, interactive: false, className: 'me-dot' }),
    ]).addTo(map.current!);
    return () => { layer.remove(); };
  }, [position]);

  // Zoom in once per request, then follow the walker until they move the map themselves.
  // No animation: the end of a zoom animation would undo a move made meanwhile.
  const centred = useRef(0);
  const moved = useRef(false);
  useEffect(() => { map.current!.on('dragstart', () => { moved.current = true; }); }, []);
  useEffect(() => {
    if (!position || !follow) return;
    if (centred.current === follow) {
      if (!moved.current) map.current!.panTo([position.lat, position.lon], { animate: false });
      return;
    }
    centred.current = follow;
    moved.current = false;
    map.current!.setView([position.lat, position.lon], Math.max(map.current!.getZoom(), 15), { animate: false });
  }, [position, follow]);

  return <div ref={box} className="hike-map" role="region" aria-label="Carte des balades" />;
}
