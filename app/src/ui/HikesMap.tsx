import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { HikeMap } from '../domain/types';
import { hikeColor, type Position } from './Hikes';

// The IGN map (free, no key): the only one that shows most of the paths around the house.
const IGN = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2'
  + '&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';

/** The map itself, loaded only when someone opens the hikes. */
export default function HikesMap({ data, selected, onSelect, showPaths, position, follow }: {
  data: HikeMap; selected: string | null; onSelect: (id: string) => void; showPaths: boolean; position: Position | null;
  /** Changes each time the map should come back to the walker. */
  follow: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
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
      L.polyline(line, { color: hikeColor(i), weight: 5, smoothFactor: 0.5, className: 'hike-line' }).on('click', () => select.current(h.id)).addTo(group);
      // A wide invisible line, easy to touch with a finger.
      L.polyline(line, { color: hikeColor(i), weight: 26, opacity: 0 }).on('click', () => select.current(h.id)).addTo(group);
    });
    const start = data.hikes.find((h) => h.id === selected)?.track[0] ?? data.hikes[0]?.track[0];
    if (start) {
      L.circleMarker([start[0], start[1]], { radius: 8, color: '#2b2a26', weight: 3, fillColor: '#fff', fillOpacity: 1, interactive: false })
        .bindTooltip('Départ', { permanent: true, direction: 'top', offset: [0, -8] }).addTo(group);
    }
    group.addTo(map.current!);
    if (group.getLayers().length) map.current!.fitBounds(group.getBounds(), { padding: [24, 24], animate: false });
    return () => { group.remove(); };
  }, [data, selected]);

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
