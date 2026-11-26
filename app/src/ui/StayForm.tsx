import { useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { addDays, nights, todayISO } from '../domain/dates';
import { canEditStay, useHouse } from '../house';
import { BackTitle, Field } from './bits';
import { fmtShort, plural } from './format';

export function StayForm() {
  const h = useHouse();
  const nav = useNavigate();
  const { id } = useParams();
  const [params] = useSearchParams();
  const existing = h.stays.find((s) => s.id === id);
  const start = params.get('arrivee') ?? todayISO();

  const [memberId, setMemberId] = useState(existing?.member_id ?? h.me.id);
  const [arrival, setArrival] = useState(existing?.arrival ?? start);
  const [departure, setDeparture] = useState(existing?.departure ?? addDays(start, 7));
  const [people, setPeople] = useState(existing?.people ?? 1);
  const [note, setNote] = useState(existing?.note ?? '');

  if (id && !existing) return <div className="page"><BackTitle>Venue introuvable</BackTitle></div>;
  if (existing && !canEditStay(h.me, existing)) return <div className="page"><BackTitle>Venue de {h.memberName(existing.member_id)}</BackTitle><p>Seul {h.memberName(existing.member_id)} ou un gestionnaire peut la modifier.</p></div>;

  const valid = departure > arrival && people >= 1;
  const others = h.stays.filter((s) => s.id !== id && s.arrival < departure && arrival < s.departure);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid) return;
    const ok = await h.act(() => h.store.saveStay({
      id: existing?.id, member_id: memberId, arrival, departure, people, note: note.trim(),
      created_by: existing?.created_by ?? h.me.id,
    }));
    if (ok) nav('/calendrier');
  };

  const remove = async () => {
    if (existing && window.confirm('Supprimer cette venue ?') && await h.act(() => h.store.deleteStay(existing.id))) nav('/calendrier');
  };

  return (
    <form className="page" onSubmit={submit}>
      <BackTitle>{existing ? 'Modifier la venue' : 'Je viens au Bousquet'}</BackTitle>

      {h.isManager && (
        <Field label="Qui vient ?">
          <select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            {h.members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
          </select>
        </Field>
      )}
      <div className="two">
        <Field label="Arrivée">
          <input type="date" required value={arrival} onChange={(e) => {
            const v = e.target.value;
            if (v && departure <= v) setDeparture(addDays(v, 1));
            setArrival(v);
          }} />
        </Field>
        <Field label="Départ">
          <input type="date" required min={addDays(arrival, 1)} value={departure} onChange={(e) => setDeparture(e.target.value)} />
        </Field>
      </div>
      {valid ? <p className="muted">{plural(nights(arrival, departure), 'nuit', 'nuits')} sur place.</p> : <p className="error">Le départ doit être après l’arrivée.</p>}

      <Field label="Combien de personnes en tout ?" hint="Vous compris. Sert à partager l’électricité et l’eau.">
        <div className="stepper">
          <button type="button" onClick={() => setPeople(Math.max(1, people - 1))} aria-label="Moins">−</button>
          <span>{people}</span>
          <button type="button" onClick={() => setPeople(people + 1)} aria-label="Plus">+</button>
        </div>
      </Field>
      <Field label="Un mot (facultatif)">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Avec les enfants, on ouvre la maison…" />
      </Field>

      {others.length > 0 && (
        <div className="info">
          Aussi sur place : {others.map((s) => `${h.memberName(s.member_id)} (${fmtShort(s.arrival)} → ${fmtShort(s.departure)})`).join(', ')}.
        </div>
      )}

      <button className="big" type="submit" disabled={!valid}>Enregistrer</button>
      {existing && <button type="button" className="danger" onClick={remove}>Supprimer cette venue</button>}
    </form>
  );
}
