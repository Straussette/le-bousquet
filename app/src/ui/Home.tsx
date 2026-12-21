import { Link } from 'react-router-dom';
import { computeBalances } from '../domain/balances';
import { nights, todayISO } from '../domain/dates';
import { formatEuros } from '../domain/money';
import { useHouse } from '../house';
import { fmtShort, plural } from './format';
import { Dot, stayColor, stayWho } from './bits';

export function Home() {
  const h = useHouse();
  const today = todayISO();
  const here = h.stays.filter((s) => s.arrival <= today && today < s.departure);
  const next = h.stays.filter((s) => s.arrival > today).sort((a, b) => a.arrival.localeCompare(b.arrival)).slice(0, 4);
  const { balance } = computeBalances(h.members, h.expenses, h.settlements, h.keys, h.stays);
  const mine = balance.get(h.me.id) ?? 0;

  return (
    <div className="page">
      <h1>Bonjour {h.me.display_name}</h1>

      <div className="actions">
        <Link className="button big" to="/sejour/nouveau">Je viens au Bousquet</Link>
        <Link className="button big secondary" to="/depense/nouvelle">J’ajoute une dépense</Link>
      </div>

      <Link className="card house-card" to="/maison">
        <strong>La maison</strong>
        <span className="muted">Infos pratiques, codes, bons plans du coin</span>
      </Link>

      <section className="card">
        <h2>Au Bousquet en ce moment</h2>
        {here.length === 0 ? <p className="muted">Personne en ce moment.</p> : (
          <ul className="plain">
            {here.map((s) => (
              <li key={s.id}><Dot color={stayColor(h, s)} /> <strong>{stayWho(h, s)}</strong>
                {s.kind === 'location' ? ` (${plural(s.people, 'personne', 'personnes')})` : s.people > 1 && ` et ${plural(s.people - 1, 'autre personne', 'autres personnes')}`}, jusqu’au {fmtShort(s.departure)}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Prochaines venues</h2>
        {next.length === 0 ? <p className="muted">Aucune venue prévue.</p> : (
          <ul className="plain">
            {next.map((s) => (
              <li key={s.id}><Dot color={stayColor(h, s)} /> <strong>{stayWho(h, s)}</strong> : {fmtShort(s.arrival)} → {fmtShort(s.departure)}
                <span className="muted"> ({plural(nights(s.arrival, s.departure), 'nuit', 'nuits')})</span></li>
            ))}
          </ul>
        )}
        <Link to="/calendrier">Voir le calendrier</Link>
      </section>

      <section className="card">
        <h2>Mes comptes</h2>
        <p className={`amount ${mine > 0 ? 'pos' : mine < 0 ? 'neg' : ''}`}>
          {mine === 0 ? 'Vous êtes à jour.' : mine > 0 ? `On vous doit ${formatEuros(mine)}` : `Vous devez ${formatEuros(-mine)}`}
        </p>
        <Link to="/comptes">Voir qui doit quoi</Link>
      </section>

      <section className="card">
        <h2>Pour les invités</h2>
        <p className="muted small">Le plan, les infos pratiques et vos bonnes adresses, sur une page à envoyer aux amis.</p>
        <Link to="/livret">Livret d’accueil</Link>
      </section>

      {h.isManager && (
        <section className="card">
          <h2>Gestion</h2>
          <ul className="plain">
            <li><Link to="/papiers">Papiers de la maison</Link> <span className="muted small">({h.documents.length})</span></li>
            <li><Link to="/reglages">Réglages : membres et clés de répartition</Link></li>
          </ul>
        </section>
      )}
      {!h.isManager && h.documents.length > 0 && (
        <section className="card">
          <h2>Papiers de la maison</h2>
          <p className="muted small">Les papiers que les gestionnaires ont partagés avec la famille.</p>
          <Link to="/papiers">Voir les papiers</Link> <span className="muted small">({h.documents.length})</span>
        </section>
      )}
    </div>
  );
}
