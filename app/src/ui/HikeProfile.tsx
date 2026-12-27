import { useMemo } from 'react';
import { formatDistance } from '../domain/hikes';
import { pointAt, profileOf, SLOPE_NAMES, stretches, type Slope } from '../domain/profile';
import type { Hike } from '../domain/types';

/** Cold going down, warm going up, grey on the flat: told apart by colour-blind eyes too. */
export const SLOPE_COLORS: Record<Slope, string> = { [-2]: '#1c5cab', [-1]: '#5598e7', 0: '#7d7b74', 1: '#ec835a', 2: '#b02a2a' };

const W = 340;
const H = 160;
const LEFT = 44;
const RIGHT = 10;
const TOP = 12;
const BOTTOM = 24;
/** At least this much height on the chart, so that a gentle hike does not look like a mountain. */
const MIN_RANGE_M = 150;

function SlopeLegend() {
  return (
    <ul className="plain slope-legend" aria-label="Couleurs du dénivelé">
      {([2, 1, 0, -1, -2] as Slope[]).map((s) => <li key={s}><span style={{ background: SLOPE_COLORS[s] }} aria-hidden />{SLOPE_NAMES[s]}</li>)}
    </ul>
  );
}

/** Elevation along the hike. Sliding a finger on it moves a mark on the map. */
export function HikeProfile({ hike, spot, onSpot }: { hike: Hike; spot: number | null; onSpot: (at: number) => void }) {
  const profile = useMemo(() => profileOf(hike), [hike]);
  const parts = useMemo(() => stretches(profile), [profile]);
  const eles = profile.map((p) => p.ele);
  const [low, high] = [Math.min(...eles), Math.max(...eles)];
  const pad = Math.max(0, MIN_RANGE_M - (high - low)) / 2;
  const [bottom, top] = [low - pad - 10, high + pad];
  const x = (at: number) => LEFT + (at / hike.distance_m) * (W - LEFT - RIGHT);
  const y = (ele: number) => H - BOTTOM - ((ele - bottom) / (top - bottom)) * (H - TOP - BOTTOM);
  const step = [1, 2, 5, 10].find((s) => hike.distance_m / 1000 / s <= 5) ?? 20;
  const kms = Array.from({ length: Math.floor(hike.distance_m / 1000 / step) + 1 }, (_, i) => i * step);
  const line = (points: typeof profile) => points.map((p) => `${x(p.at).toFixed(1)},${y(p.ele).toFixed(1)}`).join(' ');
  const slopeHere = (at: number) => (parts.find((s) => at <= s.points[s.points.length - 1].at) ?? parts[parts.length - 1]).slope;
  const here = spot === null ? null : pointAt(profile, spot);
  const text = here ? `À ${here.at < 10 ? '0 m' : formatDistance(here.at)} du départ : ${Math.round(here.ele)} m d’altitude, ${SLOPE_NAMES[slopeHere(here.at)]}` : null;

  return (
    <section className="card hike-profile">
      <h2>Montées et descentes</h2>
      <div className="profile-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Altitude de ${low} à ${high} m`}>
          {[low, high].map((e) => (
            <g key={e}>
              <line x1={LEFT} x2={W - RIGHT} y1={y(e)} y2={y(e)} className="grid" />
              <text x={LEFT - 5} y={y(e) + 4} textAnchor="end">{e} m</text>
            </g>
          ))}
          {parts.map(({ slope, points }, i) => (
            <polygon key={i} fill={SLOPE_COLORS[slope]} stroke={SLOPE_COLORS[slope]} strokeWidth="0.4"
              points={`${x(points[0].at).toFixed(1)},${H - BOTTOM} ${line(points)} ${x(points[points.length - 1].at).toFixed(1)},${H - BOTTOM}`} />
          ))}
          <polyline points={line(profile)} className="crest" />
          {kms.map((k) => <text key={k} x={x(k * 1000)} y={H - 7} textAnchor="middle">{k ? `${k} km` : '0'}</text>)}
          {here && (
            <g>
              <line x1={x(here.at)} x2={x(here.at)} y1={TOP - 6} y2={H - BOTTOM} className="cursor" />
              <circle cx={x(here.at)} cy={y(here.ele)} r="6" className="cursor-dot" />
            </g>
          )}
        </svg>
        <input type="range" min={0} max={hike.distance_m} step={10} value={spot ?? 0} aria-label="Se déplacer le long de la balade" aria-valuetext={text ?? 'Au départ'}
          style={{ left: `${(LEFT / W) * 100}%`, right: `${(RIGHT / W) * 100}%` }}
          onChange={(e) => onSpot(Number(e.target.value))} onPointerDown={(e) => onSpot(Number(e.currentTarget.value))} />
      </div>
      <p className="profile-text">{text ?? 'Glissez le doigt sur le dessin : le point noir montre l’endroit sur la carte.'}</p>
      <SlopeLegend />
    </section>
  );
}
