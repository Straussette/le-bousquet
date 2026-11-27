import { useState } from 'react';
import type { Role } from '../domain/types';
import { useHouse } from '../house';
import { ask, tell } from './dialog';

export function inviteUrl(token: string): string {
  return `${window.location.origin}${window.location.pathname}#/rejoindre/${token}`;
}

const ROLES: { role: Role; title: string; text: string }[] = [
  { role: 'gestionnaire', title: 'Lien gestionnaire', text: 'Pour les copropriétaires : tout voir, tout gérer, accès aux papiers.' },
  { role: 'utilisateur', title: 'Lien utilisateur', text: 'Pour la famille : venues, dépenses, comptes, papiers partagés.' },
];

/** One link per role: whoever opens it and signs in joins with that role. */
export function Invitations() {
  const h = useHouse();
  const [copied, setCopied] = useState<Role | null>(null);

  const share = async (role: Role, url: string) => {
    const text = `Rejoins l’app du Bousquet : ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Le Bousquet', text, url });
        return;
      } catch {
        // Cancelled: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(role);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      void tell(`Copiez ce lien :\n${url}`);
    }
  };

  return (
    <section className="card">
      <h2>Inviter la famille</h2>
      <p className="hint">Envoyez le bon lien à chacun. En l’ouvrant, la personne donne son prénom et son e-mail, puis arrive dans l’app avec ce rôle. Vous pourrez changer son rôle plus tard dans Membres.</p>
      {ROLES.map(({ role, title, text }) => {
        const invite = h.invites.find((i) => i.role === role && !i.revoked);
        const url = invite && inviteUrl(invite.token);
        return (
          <div key={role} className="sub">
            <h3>{title}</h3>
            <p className="hint">{text}</p>
            {url ? (
              <>
                <input readOnly value={url} aria-label={title} onFocus={(e) => e.target.select()} />
                <div className="row-buttons">
                  <button type="button" onClick={() => void share(role, url)}>{copied === role ? 'Lien copié' : 'Envoyer le lien'}</button>
                  <button type="button" className="secondary" onClick={async () => {
                    if (await ask('L’ancien lien ne marchera plus (les personnes déjà inscrites gardent leur accès). Continuer ?')) void h.act(() => h.store.rotateInvite(role));
                  }}>Nouveau lien</button>
                </div>
              </>
            ) : (
              <button type="button" onClick={() => void h.act(() => h.store.rotateInvite(role))}>Créer le lien</button>
            )}
          </div>
        );
      })}
    </section>
  );
}
