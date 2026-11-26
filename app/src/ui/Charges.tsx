import { useState, type FormEvent } from 'react';
import { formatEuros, parseEuros } from '../domain/money';
import { FREQUENCY_LABELS } from '../domain/recurring';
import type { Frequency, RecurringCharge } from '../domain/types';
import { monthOf, todayISO } from '../domain/dates';
import { useHouse } from '../house';
import { Field } from './bits';
import { CATEGORIES, fmtMonth } from './format';

/** Recurring charges: EDF, water, internet, insurance… Each bill is then entered with its real amount. */
export function Charges() {
  const h = useHouse();
  const [edit, setEdit] = useState<RecurringCharge | 'new' | null>(null);
  return (
    <section className="card">
      <h2>Charges récurrentes</h2>
      <p className="hint">EDF, eau, internet, assurance… Le montant change à chaque facture : l’app rappelle simplement de la saisir, avec la bonne clé et la bonne période.</p>
      <ul className="plain rows">
        {h.charges.map((c) => (
          <li key={c.id}>
            <button className="row-link spread" onClick={() => setEdit(c)}>
              <span>{c.label}{!c.active && <span className="muted"> (arrêtée)</span>}
                <span className="muted small block">{FREQUENCY_LABELS[c.frequency]} · {h.keys.find((k) => k.id === c.key_id)?.name ?? '?'}
                  {c.usual_amount_cents ? ` · environ ${formatEuros(c.usual_amount_cents)}` : ''}</span></span>
              <span className="muted">Modifier</span>
            </button>
          </li>
        ))}
      </ul>
      {edit ? <ChargeForm charge={edit === 'new' ? null : edit} onDone={() => setEdit(null)} />
        : <button className="secondary" onClick={() => setEdit('new')} disabled={h.keys.length === 0}>Ajouter une charge</button>}
    </section>
  );
}

function ChargeForm({ charge, onDone }: { charge: RecurringCharge | null; onDone: () => void }) {
  const h = useHouse();
  const keys = h.keys.filter((k) => !k.archived || k.id === charge?.key_id);
  const [label, setLabel] = useState(charge?.label ?? '');
  const [category, setCategory] = useState(charge?.category ?? 'energie');
  const [frequency, setFrequency] = useState<Frequency>(charge?.frequency ?? 'mensuel');
  const [firstMonth, setFirstMonth] = useState((charge?.first_period ?? monthOf(todayISO()).start).slice(0, 7));
  const [keyId, setKeyId] = useState(charge?.key_id ?? keys[0]?.id ?? '');
  const [payer, setPayer] = useState(charge?.usual_payer ?? h.me.id);
  const [amount, setAmount] = useState(charge?.usual_amount_cents ? (charge.usual_amount_cents / 100).toFixed(2).replace('.', ',') : '');
  const [active, setActive] = useState(charge?.active ?? true);

  const cents = amount.trim() ? parseEuros(amount) : null;
  const valid = label.trim() && keyId && /^\d{4}-\d{2}$/.test(firstMonth) && (!amount.trim() || cents);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid) return;
    const ok = await h.act(() => h.store.saveCharge({
      id: charge?.id, label: label.trim(), category, frequency, first_period: `${firstMonth}-01`, key_id: keyId,
      usual_payer: payer || null, usual_amount_cents: cents, active,
    }));
    if (ok) onDone();
  };

  return (
    <form className="sub" onSubmit={submit}>
      <h3>{charge ? `Modifier « ${charge.label} »` : 'Nouvelle charge'}</h3>
      <Field label="Nom"><input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="EDF, eau, box internet…" /></Field>
      <div className="two">
        <Field label="Revient">
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
            {Object.entries(FREQUENCY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="À partir de" hint={/^\d{4}-\d{2}$/.test(firstMonth) ? fmtMonth(`${firstMonth}-01`) : undefined}>
          <input type="month" required value={firstMonth} onChange={(e) => setFirstMonth(e.target.value)} />
        </Field>
      </div>
      <Field label="Clé de répartition" hint="Pour l’électricité et l’eau, une clé « selon la présence » : chaque facture est partagée selon les venues de sa période.">
        <select value={keyId} onChange={(e) => setKeyId(e.target.value)}>
          {keys.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
      </Field>
      <div className="two">
        <Field label="Payée d’habitude par">
          <select value={payer} onChange={(e) => setPayer(e.target.value)}>
            {h.members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
          </select>
        </Field>
        <Field label="Montant habituel (€)" hint="Facultatif, pour mémoire.">
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="environ…" />
        </Field>
      </div>
      <Field label="Catégorie">
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      {charge && <label className="check"><input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} />
        Arrêtée (plus de factures à saisir)</label>}
      <div className="row-buttons">
        <button type="submit" disabled={!valid}>Enregistrer</button>
        <button type="button" className="secondary" onClick={onDone}>Annuler</button>
      </div>
    </form>
  );
}
