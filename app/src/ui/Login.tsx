import { useState, type FormEvent } from 'react';
import { supabase } from '../data/supabase';
import { Field } from './bits';

/** Sign-in by e-mail: a link, or the 6-digit code from the same e-mail (needed in the installed app). */
export function Login({ invited }: { invited: boolean }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'checking'>('idle');
  const [error, setError] = useState('');
  const mail = email.trim().toLowerCase();

  const send = async (ev: FormEvent) => {
    ev.preventDefault();
    setState('sending');
    setError('');
    const { error: err } = await supabase!.auth.signInWithOtp({
      email: mail,
      options: { emailRedirectTo: window.location.origin + window.location.pathname, shouldCreateUser: true },
    });
    if (err) {
      setError(err.message);
      setState('idle');
    } else setState('sent');
  };

  const verify = async (ev: FormEvent) => {
    ev.preventDefault();
    setState('checking');
    setError('');
    const { error: err } = await supabase!.auth.verifyOtp({ email: mail, token: code.trim(), type: 'email' });
    if (err) {
      setError('Code incorrect ou expiré.');
      setState('sent');
    }
  };

  return (
    <div className="center-page">
      <img src="maison.svg" alt="" className="logo" />
      <h1>Le Bousquet</h1>
      {invited && state === 'idle' && <p>Vous êtes invité à rejoindre l’app de la maison. Commencez par votre adresse e-mail.</p>}
      {state === 'idle' || state === 'sending' ? (
        <form onSubmit={send}>
          <Field label="Votre adresse e-mail">
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <button className="big" type="submit" disabled={state === 'sending'}>Recevoir mon code</button>
          <p className="hint">Pas de mot de passe : on vous envoie un code par e-mail.</p>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p>Un e-mail vient de partir vers <strong>{mail}</strong>. Tapez le code qu’il contient, ou touchez son lien.</p>
          <Field label="Code reçu">
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10} required
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="code-input" />
          </Field>
          <button className="big" type="submit" disabled={state === 'checking' || code.length < 6}>Entrer</button>
          <button type="button" className="link" onClick={() => { setCode(''); setState('idle'); }}>Changer d’adresse ou renvoyer</button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
