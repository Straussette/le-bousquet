import { useState, type FormEvent } from 'react';
import type { Member, Role, SplitKey } from '../domain/types';
import { useHouse } from '../house';
import { Dot, Field } from './bits';
import { Charges } from './Charges';
import { Invitations } from './Invitations';
import { ask } from './dialog';

const COLORS = ['#b5651d', '#5b7f4b', '#4a6b8a', '#a8517a', '#8a7a2e', '#6d5a99', '#c0504d', '#2f8a86', '#7a6a5a'];

export function Settings() {
  const h = useHouse();
  const [editMember, setEditMember] = useState<Member | 'new' | null>(null);
  const [editKey, setEditKey] = useState<SplitKey | 'new' | null>(null);

  if (!h.isManager) return <div className="page"><h1>Réglages</h1><p>Réservé aux gestionnaires.</p></div>;

  return (
    <div className="page">
      <h1>Réglages</h1>

      <Invitations />

      <section className="card">
        <h2>Membres</h2>
        <ul className="plain rows">
          {h.members.map((m) => (
            <li key={m.id}>
              <button className="row-link spread" onClick={() => setEditMember(m)}>
                <span><Dot color={m.color} /> {m.display_name}
                  <span className="muted small block">{m.role === 'gestionnaire' ? 'Gestionnaire' : 'Utilisateur'}
                    {m.email ? ` · ${m.email}` : ' · sans compte'}{m.email && !m.user_id && !h.store.demo ? ' (pas encore connecté)' : ''}</span></span>
                <span className="muted">Modifier</span>
              </button>
            </li>
          ))}
        </ul>
        {editMember ? <MemberForm member={editMember === 'new' ? null : editMember} onDone={() => setEditMember(null)} />
          : <button className="secondary" onClick={() => setEditMember('new')}>Ajouter un membre</button>}
      </section>

      <section className="card">
        <h2>Clés de répartition</h2>
        <p className="hint">Chaque dépense choisit une clé : qui la paie, et dans quelles proportions.</p>
        <ul className="plain rows">
          {h.keys.map((k) => (
            <li key={k.id}>
              <button className="row-link spread" onClick={() => setEditKey(k)}>
                <span>{k.name}{k.archived && <span className="muted"> (archivée)</span>}
                  <span className="muted small block">{k.kind === 'presence'
                    ? `Selon la présence${k.weight_by_people ? ', en comptant les personnes' : ''}`
                    : k.shares.map((s) => `${h.memberName(s.member_id)} ${s.weight}`).join(' · ')}</span></span>
                <span className="muted">Modifier</span>
              </button>
            </li>
          ))}
        </ul>
        {editKey ? <KeyForm k={editKey === 'new' ? null : editKey} onDone={() => setEditKey(null)} />
          : <button className="secondary" onClick={() => setEditKey('new')}>Ajouter une clé</button>}
      </section>

      <Charges />
    </div>
  );
}

function MemberForm({ member, onDone }: { member: Member | null; onDone: () => void }) {
  const h = useHouse();
  const [name, setName] = useState(member?.display_name ?? '');
  const [email, setEmail] = useState(member?.email ?? '');
  const [role, setRole] = useState<Role>(member?.role ?? 'utilisateur');
  const [color, setColor] = useState(member?.color ?? COLORS[h.members.length % COLORS.length]);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!name.trim()) return;
    if (member?.id === h.me.id && role !== 'gestionnaire' && !await ask('Vous ne serez plus gestionnaire. Continuer ?')) return;
    const ok = await h.act(() => h.store.saveMember({
      id: member?.id, display_name: name.trim(), email: email.trim().toLowerCase() || null, role, color, user_id: member?.user_id ?? null,
    }));
    if (ok) onDone();
  };

  return (
    <form className="sub" onSubmit={submit}>
      <h3>{member ? `Modifier ${member.display_name}` : 'Nouveau membre'}</h3>
      <Field label="Prénom"><input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="E-mail" hint="Pour qu’il ou elle puisse se connecter. Laisser vide pour un membre sans compte.">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Rôle">
        <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="gestionnaire">Gestionnaire (copropriétaire)</option>
          <option value="utilisateur">Utilisateur</option>
        </select>
      </Field>
      <div className="field">
        <span className="label">Couleur</span>
        <div className="colors">
          {COLORS.map((c) => <button key={c} type="button" className={`swatch ${c === color ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Couleur ${c}`} />)}
        </div>
      </div>
      <div className="row-buttons">
        <button type="submit">Enregistrer</button>
        <button type="button" className="secondary" onClick={onDone}>Annuler</button>
      </div>
    </form>
  );
}

function KeyForm({ k, onDone }: { k: SplitKey | null; onDone: () => void }) {
  const h = useHouse();
  const [name, setName] = useState(k?.name ?? '');
  const [kind, setKind] = useState<SplitKey['kind']>(k?.kind ?? 'parts');
  const [byPeople, setByPeople] = useState(k?.weight_by_people ?? true);
  const [archived, setArchived] = useState(k?.archived ?? false);
  const partKeys = h.keys.filter((x) => x.kind === 'parts' && x.id !== k?.id && (!x.archived || x.id === k?.fallback_key_id));
  const [fallback, setFallback] = useState(k?.fallback_key_id ?? (k ? '' : partKeys[0]?.id ?? ''));
  const [weights, setWeights] = useState<Record<string, number>>(() =>
    Object.fromEntries((k?.shares ?? h.members.filter((m) => m.role === 'gestionnaire').map((m) => ({ member_id: m.id, weight: 1 })))
      .map((s) => [s.member_id, s.weight])));

  const shares = Object.entries(weights).filter(([, w]) => w > 0).map(([member_id, weight]) => ({ member_id, weight }));
  const total = shares.reduce((s, x) => s + x.weight, 0);
  const valid = name.trim() && (kind === 'presence' || shares.length > 0);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid) return;
    const ok = await h.act(() => h.store.saveKey({
      id: k?.id, name: name.trim(), kind, weight_by_people: byPeople, archived, shares: kind === 'parts' ? shares : [],
      fallback_key_id: kind === 'presence' ? fallback || null : null,
    }));
    if (ok) onDone();
  };

  return (
    <form className="sub" onSubmit={submit}>
      <h3>{k ? `Modifier « ${k.name} »` : 'Nouvelle clé'}</h3>
      {k && <p className="info small">Modifier une clé change aussi les dépenses passées qui l’utilisent. Pour changer seulement à l’avenir, créez une nouvelle clé et archivez celle-ci.</p>}
      <Field label="Nom"><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Les trois propriétaires, Internet…" /></Field>
      <div className="segmented">
        <button type="button" className={kind === 'parts' ? 'on' : ''} onClick={() => setKind('parts')}>Parts fixes</button>
        <button type="button" className={kind === 'presence' ? 'on' : ''} onClick={() => setKind('presence')}>Selon la présence</button>
      </div>
      {kind === 'parts' ? (
        <ul className="plain">
          {h.members.map((m) => {
            const w = weights[m.id] ?? 0;
            return (
              <li key={m.id} className="member-line">
                <span>{m.display_name}</span>
                <span className="parts">
                  <input type="number" min={0} step={0.5} value={w} aria-label={`Parts de ${m.display_name}`}
                    onChange={(e) => setWeights((x) => ({ ...x, [m.id]: Math.max(0, Number(e.target.value)) }))} /> part(s)
                  {w > 0 && total > 0 && <span className="muted small"> · {Math.round((w / total) * 1000) / 10} %</span>}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          <p className="hint">Chacun paie selon les nuits passées sur place pendant la période de la dépense (par défaut, son mois). Tout le monde est concerné, utilisateurs compris.</p>
          <label className="check"><input type="checkbox" checked={byPeople} onChange={(e) => setByPeople(e.target.checked)} />
            Compter les personnes (une venue à 4 pendant 2 nuits compte 8)</label>
          <Field label="Si personne n’est venu pendant la période" hint="Les abonnements se paient même quand la maison est vide.">
            <select value={fallback} onChange={(e) => setFallback(e.target.value)}>
              <option value="">Ne pas répartir (à corriger à la main)</option>
              {partKeys.map((x) => <option key={x.id} value={x.id}>Répartir selon « {x.name} »</option>)}
            </select>
          </Field>
        </>
      )}
      {k && <label className="check"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
        Archiver (n’est plus proposée pour les nouvelles dépenses)</label>}
      <div className="row-buttons">
        <button type="submit" disabled={!valid}>Enregistrer</button>
        <button type="button" className="secondary" onClick={onDone}>Annuler</button>
      </div>
    </form>
  );
}
