import { useEffect, useMemo, useState } from 'react';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { DemoStore } from './data/demo';
import { supabase, SupabaseStore } from './data/supabase';
import { HouseProvider, useHouse } from './house';
import { Accounts } from './ui/Accounts';
import { Calendar } from './ui/Calendar';
import { DocumentForm, Documents } from './ui/Documents';
import { ExpenseForm } from './ui/ExpenseForm';
import { Expenses } from './ui/Expenses';
import { Home } from './ui/Home';
import { Login } from './ui/Login';
import { Settings } from './ui/Settings';
import { StayForm } from './ui/StayForm';

export function App() {
  return supabase ? <WithSupabase /> : <Demo />;
}

function Shell() {
  const h = useHouse();
  return (
    <HashRouter>
      {h.store.demo && <DemoBar />}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/calendrier" element={<Calendar />} />
          <Route path="/sejour/nouveau" element={<StayForm key="new" />} />
          <Route path="/sejour/:id" element={<StayForm />} />
          <Route path="/depenses" element={<Expenses />} />
          <Route path="/depense/nouvelle" element={<ExpenseForm key="new" />} />
          <Route path="/depense/:id" element={<ExpenseForm />} />
          <Route path="/comptes" element={<Accounts />} />
          <Route path="/papiers" element={<Documents />} />
          <Route path="/papier/nouveau" element={<DocumentForm key="new" />} />
          <Route path="/papier/:id" element={<DocumentForm />} />
          <Route path="/reglages" element={<Settings />} />
          <Route path="*" element={<Home />} />
        </Routes>
        {!h.store.demo && <p className="footer-links"><button className="link" onClick={() => supabase?.auth.signOut()}>Se déconnecter</button></p>}
      </main>
      <nav className="tabs">
        <NavLink to="/" end>Accueil</NavLink>
        <NavLink to="/calendrier">Calendrier</NavLink>
        <NavLink to="/depenses">Dépenses</NavLink>
        <NavLink to="/comptes">Comptes</NavLink>
        {(h.isManager || h.documents.length > 0) && <NavLink to="/papiers">Papiers</NavLink>}
      </nav>
    </HashRouter>
  );
}

const DEMO_ME = 'le-bousquet-demo-me';
const readMe = () => {
  try {
    return localStorage.getItem(DEMO_ME) ?? 'anne';
  } catch {
    return 'anne';
  }
};
let setDemoMe: (id: string) => void = () => {};

function Demo() {
  const store = useMemo(() => new DemoStore(), []);
  const [me, setMe] = useState(readMe);
  setDemoMe = (id) => {
    try {
      localStorage.setItem(DEMO_ME, id);
    } catch {
      // ignore
    }
    setMe(id);
  };
  return <HouseProvider store={store} meId={me}><Shell /></HouseProvider>;
}

function DemoBar() {
  const h = useHouse();
  return (
    <div className="demo-bar">
      <span>Démo. Je suis :</span>
      <select value={h.me.id} onChange={(e) => setDemoMe(e.target.value)}>
        {h.members.map((m) => <option key={m.id} value={m.id}>{m.display_name} ({m.role})</option>)}
      </select>
      <button className="link" onClick={async () => {
        if (!window.confirm('Remettre les données d’exemple ?')) return;
        (h.store as DemoStore).reset();
        await h.reload();
      }}>Réinitialiser</button>
    </div>
  );
}

function WithSupabase() {
  const db = supabase!;
  const store = useMemo(() => new SupabaseStore(db), [db]);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [memberId, setMemberId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    void db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [db]);

  useEffect(() => {
    if (!session) {
      setMemberId(undefined);
      return;
    }
    void db.rpc('claim_member').then(({ data, error }) => setMemberId(error ? null : (data as string | null)));
  }, [db, session]);

  if (session === undefined) return <div className="center-page"><p>Chargement…</p></div>;
  if (!session) return <Login />;
  if (memberId === undefined) return <div className="center-page"><p>Chargement…</p></div>;
  if (!memberId) {
    return (
      <div className="center-page">
        <h1>Pas encore invité</h1>
        <p>L’adresse {session.user.email} n’est pas encore enregistrée. Demandez à un gestionnaire de vous ajouter dans les réglages, avec cette adresse.</p>
        <button className="secondary" onClick={() => db.auth.signOut()}>Changer d’adresse</button>
      </div>
    );
  }
  return <HouseProvider store={store} meId={memberId}><Shell /></HouseProvider>;
}
