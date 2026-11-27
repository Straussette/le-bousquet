import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { addDays, nights, todayISO } from '../domain/dates';
import { canEditStay, useHouse } from '../house';
import { BackTitle, Field, stayWho } from './bits';
import { fmtShort, plural } from './format';
import { ask } from './dialog';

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
  const partKeys = h.keys.filter((k) => k.kind === 'parts' && (!k.archived || k.id === existing?.rental_key_id));
  const [rental, setRental] = useState(existing ? existing.kind === 'location' : params.get('location') === '1');
  const [guest, setGuest] = useState(existing?.guest_name ?? '');
  const [rentalKey, setRentalKey] = useState(existing?.rental_key_id ?? partKeys[0]?.id ?? '');

  if (id && !existing) return <div className="page"><BackTitle>Venue introuvable</BackTitle></div>;
  if (existing && !canEditStay(h.me, existing)) {
    return existing.kind === 'location'
      ? <div className="page"><BackTitle>{stayWho(h, existing)}</BackTitle><p>Location suivie par {h.memberName(existing.member_id)}. Seuls les gestionnaires peuvent la modifier.</p></div>
      : <div className="page"><BackTitle>Venue de {h.memberName(existing.member_id)}</BackTitle><p>Seul {h.memberName(existing.member_id)} ou un gestionnaire peut la modifier.</p></div>;
  }

  const isRental = h.isManager && rental;
  const valid = departure > arrival && people >= 1 && (!isRental || rentalKey !== '');
  const others = h.stays.filter((s) => s.id !== id && s.arrival < departure && arrival < s.departure);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid) return;
    const ok = await h.act(() => h.store.saveStay({
      id: existing?.id, member_id: memberId, arrival, departure, people, note: note.trim(),
      created_by: existing?.created_by ?? h.me.id,
      kind: isRental ? 'location' : 'famille', guest_name: isRental ? guest.trim() : '', rental_key_id: isRental ? rentalKey : null,
    }));
    if (ok) nav('/calendrier');
  };

  const remove = async () => {
    if (existing && await ask('Supprimer cette venue ?') && await h.act(() => h.store.deleteStay(existing.id))) nav('/calendrier');
  };

  return (
    <form className="page" onSubmit={submit}>
      <BackTitle>{existing ? (isRental ? 'Modifier la location' : 'Modifier la venue') : isRental ? 'Nouvelle location' : 'Je viens au Bousquet'}</BackTitle>

      {h.isManager && (
        <div className="segmented">
          <button type="button" className={!rental ? 'on' : ''} onClick={() => setRental(false)}>Famille</button>
          <button type="button" className={rental ? 'on' : ''} onClick={() => setRental(true)}>Location</button>
        </div>
      )}
      {isRental ? (
        <>
          <Field label="Locataires"><input value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Nom des locataires" /></Field>
          <Field label="Qui s’en occupe ?">
            <select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              {h.members.filter((m) => m.role === 'gestionnaire').map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
            </select>
          </Field>
          <Field label="Pour le compte de" hint="Le loyer leur revient, et l’électricité et l’eau consommées par les locataires sont à leur charge.">
            <select value={rentalKey} onChange={(e) => setRentalKey(e.target.value)}>
              {partKeys.length === 0 && <option value="">Créez d’abord une clé à parts fixes dans les réglages</option>}
              {partKeys.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
          </Field>
        </>
      ) : h.isManager && (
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

      <Field label="Combien de personnes en tout ?" hint={isRental ? 'Sert à partager l’électricité et l’eau.' : 'Vous compris. Sert à partager l’électricité et l’eau.'}>
        <div className="stepper">
          <button type="button" onClick={() => setPeople(Math.max(1, people - 1))} aria-label="Moins">−</button>
          <span>{people}</span>
          <button type="button" onClick={() => setPeople(people + 1)} aria-label="Plus">+</button>
        </div>
      </Field>
      <Field label="Un mot (facultatif)">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={isRental ? "Via une plateforme, caution reçue…" : "Avec les enfants, on ouvre la maison…"} />
      </Field>

      {others.length > 0 && (
        <div className="info">
          {isRental ? 'Attention, en même temps' : 'Aussi sur place'} : {others.map((s) => `${stayWho(h, s)} (${fmtShort(s.arrival)} → ${fmtShort(s.departure)})`).join(', ')}.
        </div>
      )}

      <button className="big" type="submit" disabled={!valid}>Enregistrer</button>
      {existing?.kind === 'location' && h.isManager && (
        <Link className="button secondary" to={`/depense/nouvelle?location=${existing.id}`}>Enregistrer le loyer reçu</Link>
      )}
      {existing && <button type="button" className="danger" onClick={remove}>{existing.kind === 'location' ? 'Supprimer cette location' : 'Supprimer cette venue'}</button>}
    </form>
  );
}
