import { useState, type FormEvent } from 'react';
import { computeBalances, suggestTransfers } from '../domain/balances';
import { todayISO } from '../domain/dates';
import { formatEuros, parseEuros } from '../domain/money';
import { canRecordSettlement, useHouse } from '../house';
import { Dot, Field } from './bits';
import { fmtShort } from './format';
import { ask } from './dialog';

export function Accounts() {
  const h = useHouse();
  const b = computeBalances(h.members, h.expenses, h.settlements, h.keys, h.stays);
  const transfers = suggestTransfers(b.balance);
  const rows = h.members.map((m) => ({ m, v: b.balance.get(m.id) ?? 0 })).sort((x, y) => y.v - x.v);

  const record = (from: string, to: string, amount_cents: number) =>
    h.act(() => h.store.saveSettlement({ from_member: from, to_member: to, amount_cents, paid_on: todayISO(), created_by: h.me.id }));

  return (
    <div className="page">
      <h1>Qui doit quoi</h1>

      <section className="card">
        <h2>Soldes</h2>
        <ul className="plain rows">
          {rows.map(({ m, v }) => (
            <li key={m.id} className="spread">
              <span><Dot color={m.color} /> {m.display_name}
                <span className="muted small block">a payé {formatEuros(b.paid.get(m.id) ?? 0)}, sa part : {formatEuros(b.owed.get(m.id) ?? 0)}</span>
                {((b.received.get(m.id) ?? 0) > 0 || (b.credited.get(m.id) ?? 0) > 0) && (
                  <span className="muted small block">loyers : a encaissé {formatEuros(b.received.get(m.id) ?? 0)}, sa part : {formatEuros(b.credited.get(m.id) ?? 0)}</span>
                )}</span>
              <span className={`amount ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}`}>
                {v === 0 ? 'à jour' : v > 0 ? `+${formatEuros(v)}` : `−${formatEuros(-v)}`}
              </span>
            </li>
          ))}
        </ul>
        <p className="hint">« + » : on lui doit de l’argent. « − » : il en doit.</p>
      </section>

      {b.unsplit.length > 0 && (
        <section className="card warn">
          <h2>Dépenses pas encore réparties</h2>
          <ul className="plain">
            {b.unsplit.map(({ expense, reason }) => <li key={expense.id}><strong>{expense.label}</strong> ({formatEuros(expense.amount_cents)}) : {reason}</li>)}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>Pour tout équilibrer</h2>
        {transfers.length === 0 ? <p className="muted">Tout le monde est à jour.</p> : (
          <ul className="plain rows">
            {transfers.map((t) => (
              <li key={`${t.from}-${t.to}`} className="spread">
                <span><strong>{h.memberName(t.from)}</strong> verse <strong>{formatEuros(t.amount_cents)}</strong> à <strong>{h.memberName(t.to)}</strong></span>
                {canRecordSettlement(h.me, { from_member: t.from }) && (
                  <button className="small-button" onClick={async () => {
                    if (await ask(`${h.memberName(t.from)} a bien versé ${formatEuros(t.amount_cents)} à ${h.memberName(t.to)} ?`)) void record(t.from, t.to, t.amount_cents);
                  }}>C’est fait</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ManualSettlement onSave={record} />

      {h.settlements.length > 0 && (
        <section className="card">
          <h2>Remboursements faits</h2>
          <ul className="plain rows">
            {[...h.settlements].sort((a, b2) => b2.paid_on.localeCompare(a.paid_on)).map((s) => (
              <li key={s.id} className="spread">
                <span>{fmtShort(s.paid_on)} : {h.memberName(s.from_member)} → {h.memberName(s.to_member)}</span>
                <span>
                  {formatEuros(s.amount_cents)}
                  {(h.isManager || s.created_by === h.me.id) && (
                    <button className="link" aria-label="Annuler ce remboursement" onClick={async () => {
                      if (await ask('Annuler ce remboursement ?')) void h.act(() => h.store.deleteSettlement(s.id));
                    }}> ✕</button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ManualSettlement({ onSave }: { onSave: (from: string, to: string, cents: number) => Promise<boolean> }) {
  const h = useHouse();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(h.me.id);
  const [to, setTo] = useState(h.members.find((m) => m.id !== h.me.id)?.id ?? '');
  const [amount, setAmount] = useState('');
  const cents = parseEuros(amount);

  if (!open) return <button className="secondary" onClick={() => setOpen(true)}>Noter un autre remboursement</button>;
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (cents && from !== to && await onSave(from, to, cents)) {
      setAmount('');
      setOpen(false);
    }
  };
  return (
    <form className="card" onSubmit={submit}>
      <h2>Noter un remboursement</h2>
      <div className="two">
        <Field label="De">
          <select value={from} onChange={(e) => setFrom(e.target.value)} disabled={!h.isManager}>
            {h.members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
          </select>
        </Field>
        <Field label="À">
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            {h.members.filter((m) => m.id !== from).map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Montant (€)"><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      <button type="submit" disabled={!cents || from === to}>Enregistrer</button>
    </form>
  );
}
