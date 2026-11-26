import { useState, type FormEvent } from 'react';
import { Field } from './bits';

/** Last step of an invitation: the person's first name. */
export function Join({ email, onJoin, onCancel }: { email: string; onJoin: (name: string) => Promise<string | null>; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    const err = await onJoin(name.trim());
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div className="center-page">
      <img src="maison.svg" alt="" className="logo" />
      <h1>Bienvenue au Bousquet</h1>
      <form onSubmit={submit}>
        <p>Connecté avec <strong>{email}</strong>. Dernière étape :</p>
        <Field label="Votre prénom" hint="C’est ainsi que la famille vous verra dans le calendrier et les comptes.">
          <input required autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <button className="big" type="submit" disabled={busy || !name.trim()}>Rejoindre</button>
        {error && <p className="error">{error}</p>}
        <button type="button" className="link" onClick={onCancel}>Ce n’est pas moi</button>
      </form>
    </div>
  );
}
