import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { addDays, monthOf, todayISO } from '../domain/dates';
import { formatEuros, parseEuros } from '../domain/money';
import { splitExpense } from '../domain/split';
import type { Expense, SplitMode } from '../domain/types';
import { canEditExpense, useHouse } from '../house';
import { BackTitle, Field } from './bits';
import { CATEGORIES, fmtShort } from './format';
import { splitLabel } from './Expenses';
import { LinkedDocuments } from './Documents';
import { ExpenseFiles } from './files';
import { addMonths, FREQUENCY_MONTHS } from '../domain/recurring';
import { periodLabel } from './format';
import { ask } from './dialog';

const centsToInput = (c: number) => (c / 100).toFixed(2).replace('.', ',');

export function ExpenseForm() {
  const h = useHouse();
  const nav = useNavigate();
  const { id } = useParams();
  const [params] = useSearchParams();
  const existing = h.expenses.find((e) => e.id === id);
  // A bill of a recurring charge: from the "À saisir" list, or an existing one.
  const charge = h.charges.find((c) => c.id === (existing ? existing.recurring_id : params.get('charge')));
  const billPeriod = existing?.recurring_period ?? (charge ? params.get('periode') : null);
  const billEnd = charge && billPeriod ? addMonths(billPeriod, FREQUENCY_MONTHS[charge.frequency]) : null;
  const fromCharge = !existing && charge && billPeriod ? charge : null;
  const activeKeys = h.keys.filter((k) => !k.archived || k.id === existing?.key_id);
  // Rent of a rental: from the rental's screen.
  const fromRental = !existing ? h.stays.find((s) => s.id === params.get('location') && s.kind === 'location') : undefined;
  const rentals = h.stays.filter((s) => s.kind === 'location').sort((a, b) => b.arrival.localeCompare(a.arrival)).slice(0, 30);

  const [income, setIncome] = useState(existing?.is_income ?? Boolean(fromRental));
  const [stayId, setStayId] = useState(existing?.stay_id ?? fromRental?.id ?? '');
  const [label, setLabel] = useState(existing?.label ?? fromCharge?.label ?? (fromRental ? `Loyer${fromRental.guest_name ? ` ${fromRental.guest_name}` : ''}` : ''));
  const [amount, setAmount] = useState(existing ? centsToInput(existing.amount_cents) : '');
  const [spentOn, setSpentOn] = useState(existing?.spent_on ?? todayISO());
  const [category, setCategory] = useState(existing?.category ?? fromCharge?.category ?? (fromRental ? 'location' : 'courses'));
  const [paidBy, setPaidBy] = useState(existing?.paid_by ?? fromRental?.member_id ?? (h.isManager ? fromCharge?.usual_payer : null) ?? h.me.id);
  const [mode, setMode] = useState<SplitMode>(existing?.split_mode ?? (fromCharge || activeKeys.length ? 'key' : 'equal'));
  const [keyId, setKeyId] = useState(existing?.key_id ?? fromCharge?.key_id ?? fromRental?.rental_key_id ?? activeKeys[0]?.id ?? '');
  const [customPeriod, setCustomPeriod] = useState(Boolean(existing?.period_start ?? fromCharge));
  const [periodStart, setPeriodStart] = useState(existing?.period_start ?? (fromCharge ? billPeriod! : monthOf(spentOn).start));
  // Shown inclusive ("jusqu'au"), stored exclusive.
  const [periodLast, setPeriodLast] = useState(addDays(existing?.period_end ?? (fromCharge ? billEnd! : monthOf(spentOn).end), -1));
  const [pending, setPending] = useState<File[]>([]);
  const [weights, setWeights] = useState<Record<string, number>>(() =>
    Object.fromEntries(existing && existing.split_mode !== 'key' ? existing.participants.map((p) => [p.member_id, p.weight]) : [[h.me.id, 1]]));

  const key = h.keys.find((k) => k.id === keyId);
  const isPresence = mode === 'key' && key?.kind === 'presence';
  const cents = parseEuros(amount);

  const draft: Expense = {
    id: existing?.id ?? 'draft', label: label.trim(), amount_cents: cents ?? 0, spent_on: spentOn, category, paid_by: paidBy,
    split_mode: mode, key_id: mode === 'key' ? keyId || null : null,
    period_start: isPresence && customPeriod ? periodStart : null,
    period_end: isPresence && customPeriod ? addDays(periodLast, 1) : null,
    participants: mode === 'key' ? [] : Object.entries(weights).filter(([, w]) => w > 0)
      .map(([member_id, w]) => ({ member_id, weight: mode === 'equal' ? 1 : w })),
    created_by: existing?.created_by ?? h.me.id,
    recurring_id: existing ? existing.recurring_id : fromCharge?.id ?? null,
    recurring_period: existing ? existing.recurring_period : fromCharge ? billPeriod : null,
    is_income: h.isManager && income,
    stay_id: h.isManager && income ? stayId || null : null,
  };
  const preview = useMemo(() => cents ? splitExpense(draft, h.keys, h.stays) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(draft), h.keys, h.stays]);

  if (id && !existing) return <div className="page"><BackTitle>Dépense introuvable</BackTitle></div>;

  if (existing && !canEditExpense(h.me, existing)) {
    const r = splitExpense(existing, h.keys, h.stays);
    return (
      <div className="page">
        <BackTitle>{existing.label}</BackTitle>
        <p className="amount">{formatEuros(existing.amount_cents)}, {existing.is_income ? 'encaissé' : 'payé'} par {h.memberName(existing.paid_by)}</p>
        <p className="muted">{splitLabel(existing, h)}</p>
        {r.ok ? <><SharesList shares={r.shares} />{r.note && <p className="hint">{r.note}</p>}</> : <p className="error">{r.reason}</p>}
        <ExpenseFiles expenseId={existing.id} editable={false} />
        <LinkedDocuments expenseId={existing.id} />
        <p className="hint">Seul son auteur ou un gestionnaire peut la modifier.</p>
      </div>
    );
  }

  const periodOk = !isPresence || !customPeriod || periodLast >= periodStart;
  const valid = draft.label && cents && preview?.ok && periodOk;

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid) return;
    const { id: _draftId, ...row } = draft;
    const ok = await h.act(async () => {
      const saved = await h.store.saveExpense({ ...row, id: existing?.id });
      for (const f of pending) await h.store.addExpenseFile(saved, f);
    });
    if (ok) nav('/depenses');
  };
  const remove = async () => {
    if (existing && await ask('Supprimer cette dépense ?') && await h.act(() => h.store.deleteExpense(existing.id))) nav('/depenses');
  };
  const toggle = (mid: string, on: boolean) => setWeights((w) => ({ ...w, [mid]: on ? (w[mid] || 1) : 0 }));

  return (
    <form className="page" onSubmit={submit}>
      <BackTitle>{existing ? (income ? 'Modifier la recette' : 'Modifier la dépense') : fromCharge ? `Facture ${fromCharge.label}` : income ? 'Nouvelle recette' : 'Nouvelle dépense'}</BackTitle>
      {h.isManager && !fromCharge && (
        <div className="segmented">
          <button type="button" className={!income ? 'on' : ''} onClick={() => setIncome(false)}>Dépense</button>
          <button type="button" className={income ? 'on' : ''} onClick={() => { setIncome(true); setCategory('location'); }}>Recette (loyer…)</button>
        </div>
      )}
      {income && <p className="hint">Une recette est partagée comme une dépense, mais à l’envers : chacun reçoit sa part, et celui qui a encaissé la doit aux autres.</p>}
      {charge && billPeriod && (
        <p className="info">Facture « {charge.label} » pour {periodLabel(billPeriod, billEnd!)}.
          {fromCharge?.usual_amount_cents ? ` D’habitude, environ ${formatEuros(fromCharge.usual_amount_cents)}.` : ''}</p>
      )}

      <Field label="Quoi ?"><input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder={income ? 'Loyer, caution…' : 'Facture EDF, courses, plombier…'} /></Field>
      {income && rentals.length > 0 && (
        <Field label="Location (facultatif)">
          <select value={stayId} onChange={(e) => {
            setStayId(e.target.value);
            const r = rentals.find((x) => x.id === e.target.value);
            if (r?.rental_key_id) { setMode('key'); setKeyId(r.rental_key_id); }
          }}>
            <option value="">Aucune</option>
            {rentals.map((r) => <option key={r.id} value={r.id}>{fmtShort(r.arrival)} · {r.guest_name || 'Location'}</option>)}
          </select>
        </Field>
      )}
      <div className="two">
        <Field label="Montant (€)">
          <input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
        </Field>
        <Field label="Date"><input type="date" required value={spentOn} onChange={(e) => setSpentOn(e.target.value)} /></Field>
      </div>
      {amount && !cents && <p className="error">Montant non reconnu (exemple : 45,90).</p>}
      <Field label="Catégorie">
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label={income ? 'Qui a encaissé ?' : 'Qui a payé ?'}>
        {h.isManager ? (
          <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {h.members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
          </select>
        ) : <input disabled value={h.me.display_name} />}
      </Field>

      <fieldset className="field">
        <legend className="label">{income ? 'À qui elle revient ?' : 'Qui la paie ?'}</legend>
        <div className="segmented">
          {activeKeys.length > 0 && <button type="button" className={mode === 'key' ? 'on' : ''} onClick={() => setMode('key')}>Une clé</button>}
          <button type="button" className={mode === 'equal' ? 'on' : ''} onClick={() => setMode('equal')}>Parts égales</button>
          <button type="button" className={mode === 'custom' ? 'on' : ''} onClick={() => setMode('custom')}>À la carte</button>
        </div>

        {mode === 'key' && (
          <>
            <select value={keyId} onChange={(e) => setKeyId(e.target.value)}>
              {activeKeys.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
            {isPresence && (
              <div className="sub">
                <label className="check">
                  <input type="checkbox" checked={!customPeriod} onChange={(e) => setCustomPeriod(!e.target.checked)} />
                  Selon les venues du mois de la dépense
                </label>
                {customPeriod && (
                  <div className="two">
                    <Field label="Du"><input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} /></Field>
                    <Field label="Au (inclus)"><input type="date" value={periodLast} onChange={(e) => setPeriodLast(e.target.value)} /></Field>
                  </div>
                )}
                {!periodOk && <p className="error">La fin de la période doit être après son début.</p>}
              </div>
            )}
          </>
        )}

        {mode !== 'key' && (
          <ul className="plain">
            {h.members.map((m) => (
              <li key={m.id} className="member-line">
                <label className="check">
                  <input type="checkbox" checked={(weights[m.id] ?? 0) > 0} onChange={(e) => toggle(m.id, e.target.checked)} />
                  {m.display_name}
                </label>
                {mode === 'custom' && (weights[m.id] ?? 0) > 0 && (
                  <span className="parts">
                    <input type="number" min={0.5} step={0.5} value={weights[m.id]} aria-label={`Parts de ${m.display_name}`}
                      onChange={(e) => setWeights((w) => ({ ...w, [m.id]: Math.max(0, Number(e.target.value)) }))} /> part(s)
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      {preview && (preview.ok ? <div className="info"><strong>{income ? 'Chacun reçoit :' : 'Chacun paie :'}</strong><SharesList shares={preview.shares} />
        {preview.note && <p className="hint">{preview.note}</p>}</div>
        : <p className="error">{preview.reason}</p>)}

      <ExpenseFiles expenseId={existing?.id} editable pending={pending} setPending={setPending} />
      {existing && <LinkedDocuments expenseId={existing.id} />}
      <button className="big" type="submit" disabled={!valid}>Enregistrer</button>
      {existing && <button type="button" className="danger" onClick={remove}>Supprimer cette dépense</button>}
    </form>
  );
}

function SharesList({ shares }: { shares: Map<string, number> }) {
  const h = useHouse();
  return (
    <ul className="plain shares">
      {[...shares].map(([mid, c]) => <li key={mid}><span>{h.memberName(mid)}</span><span>{formatEuros(c)}</span></li>)}
    </ul>
  );
}
