import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addDays, fromDay, monthOf, nights, overlapNights, toDay, todayISO } from '../domain/dates';
import { canEditStay, useHouse } from '../house';
import { Dot, stayColor, stayWho } from './bits';
import { fmtMonth, fmtShort, plural } from './format';

const WEEKDAYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];

export function Calendar() {
  const h = useHouse();
  const nav = useNavigate();
  const today = todayISO();
  const [month, setMonth] = useState(monthOf(today).start);
  const { end } = monthOf(month);

  const first = toDay(month);
  const lead = (new Date(first * 86_400_000).getUTCDay() + 6) % 7; // Monday first
  const days = toDay(end) - first;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => fromDay(first + i))];
  while (cells.length % 7) cells.push(null);

  const inMonth = h.stays
    .filter((s) => overlapNights(s.arrival, s.departure, month, end) > 0 || (s.departure >= month && s.departure < end))
    .sort((a, b) => a.arrival.localeCompare(b.arrival));

  return (
    <div className="page">
      <div className="month-nav">
        <button className="link" onClick={() => setMonth(monthOf(addDays(month, -1)).start)} aria-label="Mois précédent">‹</button>
        <h1>{fmtMonth(month)}</h1>
        <button className="link" onClick={() => setMonth(end)} aria-label="Mois suivant">›</button>
      </div>

      <div className="calendar" role="grid">
        {WEEKDAYS.map((d) => <div key={d} className="weekday">{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={i} className="day empty" />;
          const present = h.stays.filter((s) => s.arrival <= d && d < s.departure);
          return (
            <button key={d} className={`day ${d === today ? 'today' : ''}`}
              onClick={() => nav(`/sejour/nouveau?arrivee=${d}`)} aria-label={`${fmtShort(d)}, ${present.length} présent(s)`}>
              <span className="num">{Number(d.slice(8))}</span>
              <span className="who">
                {present.map((s) => (
                  <span key={s.id} className="chip" style={{ background: stayColor(h, s) }} title={stayWho(h, s)}>
                    {s.kind === 'location' ? '⌂' : h.memberName(s.member_id).charAt(0)}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="hint">Touchez un jour pour indiquer une venue.</p>

      <section className="card">
        <h2>Venues ce mois-ci</h2>
        {inMonth.length === 0 ? <p className="muted">Personne n’est prévu.</p> : (
          <ul className="plain rows">
            {inMonth.map((s) => {
              const body = (
                <>
                  <Dot color={stayColor(h, s)} /> <strong>{stayWho(h, s)}</strong>{' '}
                  {fmtShort(s.arrival)} → {fmtShort(s.departure)}
                  <div className="muted small">{plural(nights(s.arrival, s.departure), 'nuit', 'nuits')}, {plural(s.people, 'personne', 'personnes')}{s.note && ` · ${s.note}`}</div>
                </>
              );
              return <li key={s.id}>{canEditStay(h.me, s) ? <Link className="row-link" to={`/sejour/${s.id}`}>{body}</Link> : body}</li>;
            })}
          </ul>
        )}
      </section>
      <Link className="button big" to="/sejour/nouveau">Je viens au Bousquet</Link>
      {h.isManager && <Link className="button secondary" to="/sejour/nouveau?location=1">Ajouter une location</Link>}
      <p className="hint"><span className="chip inline" style={{ background: '#3a4250' }}>⌂</span> = location</p>
    </div>
  );
}
