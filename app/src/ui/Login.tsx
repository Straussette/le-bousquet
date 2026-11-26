import { useState, type FormEvent } from 'react';
import { supabase } from '../data/supabase';
import { Field } from './bits';

export function Login() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setState('sending');
    const { error: err } = await supabase!.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin + window.location.pathname, shouldCreateUser: true },
    });
    if (err) {
      setError(err.message);
      setState('error');
    } else setState('sent');
  };

  return (
    <div className="center-page">
      <img src="maison.svg" alt="" className="logo" />
      <h1>Le Bousquet</h1>
      {state === 'sent' ? (
        <p>Un e-mail vient de partir vers <strong>{email}</strong>. Ouvrez-le et touchez le lien pour entrer.</p>
      ) : (
        <form onSubmit={submit}>
          <Field label="Votre adresse e-mail">
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <button className="big" type="submit" disabled={state === 'sending'}>Recevoir le lien pour entrer</button>
          {state === 'error' && <p className="error">{error}</p>}
          <p className="hint">Pas de mot de passe : on vous envoie un lien par e-mail.</p>
        </form>
      )}
    </div>
  );
}
