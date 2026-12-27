import { useNavigate, useParams } from 'react-router-dom';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Store } from '../data/store';
import { formatDistance, formatDuration, freeWalk, gpxFileName, toGpx, trailMinutes, whereAmI } from '../domain/hikes';
import { pointAt, profileOf } from '../domain/profile';
import type { Hike, HikeMap, LatLon } from '../domain/types';
import { useHouse } from '../house';
import { HikeProfile } from './HikeProfile';
import { HikePhotos } from './Souvenirs';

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

/** In place of a hike's id: walking freely, with every known path. */
const FREE = 'libre';

interface Choice { selected: string | null; onSelect: (id: string | null) => void }

function HikesView({ data, selected, onSelect, photos }: { data: HikeMap; photos?: (hikeId: string) => ReactNode } & Choice) {
  const [showPaths, setShowPaths] = useState(false);
  const [relief, setRelief] = useState(false);
  const [spot, setSpot] = useState<{ hike: string; at: number } | null>(null);
  const me = usePosition();
  const top = useRef<HTMLDivElement>(null);
  const hike = data.hikes.find((h) => h.id === selected);
  const free = selected === FREE;
  const spotAt = hike && spot?.hike === hike.id ? spot.at : null;
  const spotOnMap = useMemo((): LatLon | null => {
    if (!hike || spotAt === null) return null;
    const p = pointAt(profileOf(hike), spotAt);
    return [p.lat, p.lon];
  }, [hike, spotAt]);

  const choose = (id: string | null) => {
    onSelect(id);
    if (id === FREE) me.locate();
    top.current?.scrollIntoView({ block: 'start' });
  };

  if (!data.hikes.length) return <p className="muted">Pas encore de balade.</p>;
  return (
    <>
      <div ref={top} className="hike-map-box">
        <Suspense fallback={<div className="hike-map" />}>
          <HikesMap data={data} selected={hike?.id ?? null} onSelect={choose} showPaths={showPaths || free} relief={relief && Boolean(hike)} spot={spotOnMap} position={me.position} follow={me.follow} />
        </Suspense>
      </div>

      {hike && (
        <>
          <div className="map-mode" role="group" aria-label="Couleurs de la carte">
            <button aria-pressed={!relief} onClick={() => setRelief(false)}>Carte simple</button>
            <button aria-pressed={relief} onClick={() => setRelief(true)}>Dénivelé</button>
          </div>
          <HikeProfile hike={hike} spot={spotAt} onSpot={(at) => setSpot({ hike: hike.id, at })} />
        </>
      )}

      <div className="row-buttons">
        <button onClick={me.locate} disabled={me.state === 'searching'}>{me.state === 'searching' ? 'Recherche…' : 'Où suis-je ?'}</button>
        {me.position && <button className="secondary" onClick={me.hide}>Cacher ma position</button>}
      </div>
      <div role="status" className="hike-status">
        {me.state === 'denied' && <p className="error">Votre téléphone ne donne pas votre position. Dans ses réglages, autorisez la localisation pour ce site, puis réessayez.</p>}
        {me.state === 'failed' && <p className="error">Position introuvable pour l’instant. Dehors, à ciel ouvert, cela marche mieux.</p>}
        {me.state === 'on' && me.position && <p className="info">{hike
          ? whereAmI([me.position.lat, me.position.lon], me.position.accuracy, hike)
          : free ? freeWalk([me.position.lat, me.position.lon], me.position.accuracy, data)
          : 'Vous êtes le point bleu.'} <span className="muted small block">Votre position reste sur votre téléphone.</span></p>}
      </div>
      {data.paths.length > 0 && !free && (
        <label className="check"><input type="checkbox" checked={showPaths} onChange={(e) => setShowPaths(e.target.checked)} />
          <span>Montrer tous les chemins connus <span className="muted small block">En pointillés bruns : ceux que la famille a déjà pris plusieurs fois.</span></span></label>
      )}

      {hike ? (
        <section className="card hike-sheet">
          <h2><Swatch color={hikeColor(data.hikes.indexOf(hike))} />{hike.name}</h2>
          <dl className="hike-facts">
            <div><dt>Distance</dt><dd>{formatDistance(hike.distance_m)}</dd></div>
            <div><dt>À pied</dt><dd>{formatDuration(hike.duration_min)}</dd></div>
            <div><dt>En trail</dt><dd>{formatDuration(trailMinutes(hike))}</dd></div>
            <div><dt>Montée</dt><dd>{hike.climb_m} m</dd></div>
            <div><dt>Chemins</dt><dd>{hike.path_percent} %</dd></div>
          </dl>
          <p className="hint">En trail : temps estimé pour un coureur entraîné, sans les pauses.</p>
          {hike.warning && <p className="hike-warning"><strong>⚠️ Attention.</strong> {hike.warning}</p>}
          {hike.description && <p>{hike.description}</p>}
          <div className="actions">
            <button className="big" onClick={() => download(hike)}>Télécharger le tracé</button>
            <p className="hint">Pour une montre ou une application de randonnée (fichier GPX).</p>
            <button className="big secondary" onClick={() => choose(null)}>Voir toutes les balades</button>
          </div>
        </section>
      ) : free ? (
        <section className="card stack">
          <h2>Balade libre</h2>
          <p>Partez où vous voulez : les traits de couleur sont les balades, les pointillés bruns les autres chemins connus de la famille.</p>
          <p>La carte vous suit. Si vous la déplacez, touchez « Où suis-je ? » pour y revenir.</p>
          <p className="hint">Gardez cette page ouverte, et prévoyez du réseau pour voir la carte.</p>
          <button className="big secondary" onClick={() => choose(null)}>Voir toutes les balades</button>
        </section>
      ) : (
        <ul className="plain hike-list">
          <li>
            <button className="card hike-card free-walk" onClick={() => choose(FREE)}>
              <strong>Balade libre</strong>
              <span>Votre position et tous les chemins connus, sans suivre une boucle</span>
            </button>
          </li>
          {data.hikes.map((h, i) => (
            <li key={h.id}>
              <button className="card hike-card" onClick={() => choose(h.id)}>
                <strong><Swatch color={hikeColor(i)} />{h.name}</strong>
                <span>{formatDistance(h.distance_m)} · {formatDuration(h.duration_min)} à pied, {formatDuration(trailMinutes(h))} en trail · montée {h.climb_m} m</span>
                {h.warning && <span className="small">⚠️ À lire avant de partir</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {hike && photos?.(hike.id)}
    </>
  );
}

const Swatch = ({ color }: { color: string }) => <span className="hike-swatch" style={{ background: color }} aria-hidden />;

/** Loading and failure, shared by the members' and the guests' pages. */
function HikesContent({ data, ...rest }: { data: HikeMap | null | undefined; photos?: (hikeId: string) => ReactNode } & Choice): ReactNode {
  if (data === undefined) return <p>Chargement…</p>;
  if (data === null) return <p>Les balades n’ont pas pu être chargées. Vérifiez la connexion et réessayez.</p>;
  return <>{!rest.selected && <p className="hint">Toutes partent du Bousquet et y reviennent. Touchez une balade pour la voir seule.</p>}<HikesView data={data} {...rest} /></>;
}

/** For guests: no address of its own, no photos. */
export function GuestHikes({ data }: { data: HikeMap | null | undefined }) {
  const [selected, setSelected] = useState<string | null>(null);
  return <HikesContent data={data} selected={selected} onSelect={setSelected} />;
}

/** Members' page: each hike has its address, so that one comes back to it from a photo. */
export function HikesPage() {
  const h = useHouse();
  const nav = useNavigate();
  const { id } = useParams();
  const data = useHikes(h.store);
  return (
    <div className="page">
      <h1>Balades</h1>
      <HikesContent data={data} selected={id ?? null} onSelect={(x) => nav(x ? `/balades/${x}` : '/balades')}
        photos={(hikeId) => <HikePhotos hikeId={hikeId} />} />
    </div>
  );
}
