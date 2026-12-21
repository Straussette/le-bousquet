import { Link } from 'react-router-dom';
import { monthOf } from '../domain/dates';
import { formatEuros } from '../domain/money';
import { dueBills } from '../domain/recurring';
import { splitExpense } from '../domain/split';
import type { Expense } from '../domain/types';
import { useHouse } from '../house';
import { CATEGORIES, fmtMonth, fmtShort, periodLabel } from './format';

export function splitLabel(e: Expense, h: ReturnType<typeof useHouse>): string {
  if (e.split_mode === 'key') return h.keys.find((k) => k.id === e.key_id)?.name ?? 'Clé supprimée';
  const names = e.participants.map((p) => h.memberName(p.member_id)).join(', ');
  return e.split_mode === 'equal' ? `Parts égales : ${names}` : `À la carte : ${names}`;
}

export function Expenses() {
  const h = useHouse();
  const sorted = [...h.expenses].sort((a, b) => b.spent_on.localeCompare(a.spent_on));
  const groups = new Map<string, Expense[]>();
  for (const e of sorted) {
    const m = monthOf(e.spent_on).start;
    groups.set(m, [...(groups.get(m) ?? []), e]);
  }

  return (
    <div className="page">
      <h1>Dépenses</h1>
      <Link className="button big" to="/depense/nouvelle">J’ajoute une dépense</Link>
      <DueBills />
      {sorted.length === 0 && <p className="muted">Aucune dépense pour l’instant.</p>}
      {[...groups].map(([month, list]) => (
        <section key={month} className="card">
          <h2>{fmtMonth(month)} <span className="muted small">{formatEuros(list.filter((e) => !e.is_income).reduce((s, e) => s + e.amount_cents, 0))}</span></h2>
          <ul className="plain rows">
            {list.map((e) => {
              const r = splitExpense(e, h.keys, h.stays);
              return (
                <li key={e.id}>
                  <Link className="row-link spread" to={`/depense/${e.id}`}>
                    <span>
                      <strong>{e.label}</strong>
                      <span className="muted small block">{fmtShort(e.spent_on)} · {e.is_income ? 'encaissé' : 'payé'} par {h.memberName(e.paid_by)} · {CATEGORIES[e.category] ?? e.category}</span>
                      <span className="muted small block">{splitLabel(e, h)}
                        {h.files.some((f) => f.expense_id === e.id) && ` · 📎 ${h.files.filter((f) => f.expense_id === e.id).length}`}</span>
                      {!r.ok && <span className="error small block">{r.reason}</span>}
                    </span>
                    <span className={`amount ${e.is_income ? 'pos' : ''}`}>{e.is_income ? '+' : ''}{formatEuros(e.amount_cents)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Bills of recurring charges not entered yet. */
function DueBills() {
  const h = useHouse();
  const due = dueBills(h.charges, h.expenses);
  if (due.length === 0) return null;
  return (
    <section className="card warn">
      <h2>Factures à saisir</h2>
      <p className="hint">Les charges qui reviennent : il ne reste qu’à taper le montant de la facture.</p>
      <ul className="plain rows">
        {due.map(({ charge, period }) => (
          <li key={`${charge.id}-${period.start}`}>
            <Link className="row-link spread" to={`/depense/nouvelle?charge=${charge.id}&periode=${period.start}`}>
              <span><strong>{charge.label}</strong> <span className="muted">{periodLabel(period.start, period.end)}</span>
                {charge.usual_amount_cents && <span className="muted small block">environ {formatEuros(charge.usual_amount_cents)}</span>}</span>
              <span className="muted">Saisir ›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
