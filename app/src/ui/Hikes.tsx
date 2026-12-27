import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Store } from '../data/store';
import { formatDistance, formatDuration, gpxFileName, toGpx, whereAmI } from '../domain/hikes';
import type { Hike, HikeMap } from '../domain/types';
import { useHouse } from '../house';
import { BackTitle } from './bits';

const HikesMap = lazy(() => import('./HikesMap'));

export interface Position { lat: number; lon: number; accuracy: number }

const COLORS = ['#0a8f3c', '#0067d6', '#d96500', '#d6127e', '#7a1fd0', '#c81e1e'];
export const hikeColor = (i: number) => COLORS[i % COLORS.length];

/** Undefined while loading, null if it failed (or if a guest's link is wrong). */
export function useHikes(store: Store, token?: string) {
  const [data, setData] = useState<HikeMap | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    (token ? store.publicHikes(token) : store.hikes()).then((d) => live && setData(d), () => live && setData(null));
    return () => { live = false; };
  }, [store, token]);
  return data;
}

/** Follows the phone's position. It stays on the phone: nothing is sent or stored. */
function usePosition() {
  const [position, setPosition] = useState<Position | null>(null);
  const [state, setState] = useState<'off' | 'searching' | 'on' | 'denied' | 'failed'>('off');
  const [follow, setFollow] = useState(0);
  const watch = useRef<number | null>(null);
  const stop = () => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
  };
  useEffect(() => stop, []);

  const locate = () => {
    setFollow((n) => n + 1);
    if (watch.current !== null) return;
    if (!('geolocation' in navigator)) return setState('failed');
    setState('searching');
    watch.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setPosition({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy });
        setState('on');
      },
      (e) => {
        if (e.code === e.PERMISSION_DENIED) {
          stop();
          setPosition(null);
          setState('denied');
        } else {
          setState('failed'); // Still watching: the position may come back.
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30_000 },
    );
  };
  const hide = () => {
    stop();
    setPosition(null);
    setState('off');
  };
  return { position, state, follow, locate, hide };
}

function download(h: Hike) {
  const url = URL.createObjectURL(new Blob([toGpx(h)], { type: 'application/gpx+xml' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = gpxFileName(h.name);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function HikesView({ data }: { data: HikeMap }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [showPaths, setShowPaths] = useState(false);
  const me = usePosition();
  const top = useRef<HTMLDivElement>(null);
  const hike = data.hikes.find((h) => h.id === selected);

  const choose = (id: string | null) => {
    setSelected(id);
    top.current?.scrollIntoView({ block: 'start' });
  };

  if (!data.hikes.length) return <p className="muted">Pas encore de balade.</p>;
  return (
    <>
      <div ref={top} className="hike-map-box">
        <Suspense fallback={<div className="hike-map" />}>
          <HikesMap data={data} selected={selected} onSelect={choose} showPaths={showPaths} position={me.position} follow={me.follow} />
        </Suspense>
      </div>

      <div className="row-buttons">
        <button onClick={me.locate} disabled={me.state === 'searching'}>{me.state === 'searching' ? 'Recherche…' : 'Où suis-je ?'}</button>
        {me.position && <button className="secondary" onClick={me.hide}>Cacher ma position</button>}
      </div>
      <div role="status" className="hike-status">
        {me.state === 'denied' && <p className="error">Votre téléphone ne donne pas votre position. Dans ses réglages, autorisez la localisation pour ce site, puis réessayez.</p>}
        {me.state === 'failed' && <p className="error">Position introuvable pour l’instant. Dehors, à ciel ouvert, cela marche mieux.</p>}
        {me.state === 'on' && me.position && <p className="info">{hike
          ? whereAmI([me.position.lat, me.position.lon], me.position.accuracy, hike)
          : 'Vous êtes le point bleu.'} <span className="muted small block">Votre position reste sur votre téléphone.</span></p>}
      </div>
      {data.paths.length > 0 && (
        <label className="check"><input type="checkbox" checked={showPaths} onChange={(e) => setShowPaths(e.target.checked)} />
          <span>Montrer tous les chemins connus <span className="muted small block">En pointillés bruns : ceux que la famille a déjà pris plusieurs fois.</span></span></label>
      )}

      {hike ? (
        <section className="card hike-sheet">
          <h2><Swatch color={hikeColor(data.hikes.indexOf(hike))} />{hike.name}</h2>
          <dl className="hike-facts">
            <div><dt>Distance</dt><dd>{formatDistance(hike.distance_m)}</dd></div>
            <div><dt>À pied</dt><dd>{formatDuration(hike.duration_min)}</dd></div>
            <div><dt>Montée</dt><dd>{hike.climb_m} m</dd></div>
            <div><dt>Chemins</dt><dd>{hike.path_percent} %</dd></div>
          </dl>
          {hike.warning && <p className="hike-warning"><strong>⚠️ Attention.</strong> {hike.warning}</p>}
          {hike.description && <p>{hike.description}</p>}
          <div className="actions">
            <button className="big" onClick={() => download(hike)}>Télécharger le tracé</button>
            <p className="hint">Pour une montre ou une application de randonnée (fichier GPX).</p>
            <button className="big secondary" onClick={() => choose(null)}>Voir toutes les balades</button>
          </div>
        </section>
      ) : (
        <ul className="plain hike-list">
          {data.hikes.map((h, i) => (
            <li key={h.id}>
              <button className="card hike-card" onClick={() => choose(h.id)}>
                <strong><Swatch color={hikeColor(i)} />{h.name}</strong>
                <span>{formatDistance(h.distance_m)} · {formatDuration(h.duration_min)} · montée {h.climb_m} m</span>
                {h.warning && <span className="small">⚠️ À lire avant de partir</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const Swatch = ({ color }: { color: string }) => <span className="hike-swatch" style={{ background: color }} aria-hidden />;

/** Loading and failure, shared by the members' and the guests' pages. */
export function HikesContent({ data }: { data: HikeMap | null | undefined }): ReactNode {
  if (data === undefined) return <p>Chargement…</p>;
  if (data === null) return <p>Les balades n’ont pas pu être chargées. Vérifiez la connexion et réessayez.</p>;
  return <><p className="hint">Toutes partent du Bousquet et y reviennent. Touchez une balade pour la voir seule.</p><HikesView data={data} /></>;
}

/** Members' page. */
export function HikesPage() {
  const h = useHouse();
  const data = useHikes(h.store);
  return <div className="page"><BackTitle>Balades</BackTitle><HikesContent data={data} /></div>;
}
